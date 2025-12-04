const mongoose = require('mongoose');
const ChatRoom = require('../models/chatRoom');
const ChatMessage = require('../models/chatMessage');
const Program = require('../models/programSchema');
const Student = require('../models/studentSchema');
const Trainer = require('../models/trainerSchema');

const PROGRAM_POPULATE = {
  path: 'trainerAssigned',
  select: 'name email trainerId',
};

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const normaliseId = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value instanceof mongoose.Types.ObjectId) return value.toString();
  if (typeof value === 'object' && value._id) return value._id.toString();
  return value.toString();
};

async function resolveProgram(programIdentifier) {
  if (!programIdentifier) {
    throw createHttpError(400, 'Program identifier is required');
  }

  let query;
  if (mongoose.Types.ObjectId.isValid(programIdentifier)) {
    query = Program.findById(programIdentifier);
  } else {
    const numericId = Number(programIdentifier);
    if (Number.isNaN(numericId)) {
      throw createHttpError(400, 'Invalid program identifier');
    }
    query = Program.findOne({ programId: numericId });
  }

  const program = await query.populate(PROGRAM_POPULATE).exec();

  if (!program) {
    throw createHttpError(404, 'Program not found');
  }

  return program;
}

async function ensureChatRoomForProgram(programDoc) {
  if (!programDoc) {
    throw createHttpError(404, 'Program not found');
  }

  const basePayload = {
    program: programDoc._id,
    programId: programDoc.programId,
    title: programDoc.name,
  };

  try {
    let room = await ChatRoom.findOne({ program: programDoc._id });

    if (!room) {
      room = await ChatRoom.create(basePayload);
    } else {
      const needsUpdate =
        room.programId !== programDoc.programId || (basePayload.title && room.title !== basePayload.title);
      if (needsUpdate) {
        room.programId = programDoc.programId;
        room.title = basePayload.title;
        await room.save();
      }
    }

    return room;
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await ChatRoom.findOne({ program: programDoc._id });
      if (existing) {
        return existing;
      }
    }
    throw error;
  }
}

async function ensureStudentAccess(studentId, programDoc) {
  const student = await Student.findById(studentId).select('name enrolledPrograms').lean(false);
  if (!student) {
    throw createHttpError(404, 'Student profile not found');
  }

  const programId = normaliseId(programDoc._id);
  const isEnrolled = Array.isArray(student.enrolledPrograms)
    ? student.enrolledPrograms.some((enrolled) => normaliseId(enrolled) === programId)
    : false;

  if (!isEnrolled) {
    throw createHttpError(403, 'You are not enrolled in this program');
  }

  return student;
}

async function ensureTrainerAccess(trainerId, programDoc) {
  const trainer = await Trainer.findById(trainerId).select('name programsAssigned').lean(false);
  if (!trainer) {
    throw createHttpError(404, 'Trainer profile not found');
  }

  const programId = normaliseId(programDoc._id);
  const assignedByProgram = normaliseId(programDoc.trainerAssigned) === normaliseId(trainer._id);
  const assignedViaList = Array.isArray(trainer.programsAssigned)
    ? trainer.programsAssigned.some((assigned) => normaliseId(assigned) === programId)
    : false;

  if (!assignedByProgram && !assignedViaList) {
    throw createHttpError(403, 'You are not assigned to this program');
  }

  return trainer;
}

async function ensureUserAccessToProgram(user, programDoc) {
  if (!user?.role) {
    throw createHttpError(401, 'Authentication required');
  }

  if (user.role === 'student') {
    const student = await ensureStudentAccess(user.id, programDoc);
    return { senderDoc: student, senderRole: 'student', senderModel: 'Student' };
  }

  if (user.role === 'trainer') {
    const trainer = await ensureTrainerAccess(user.id, programDoc);
    return { senderDoc: trainer, senderRole: 'trainer', senderModel: 'Trainer' };
  }

  throw createHttpError(403, 'Only students and trainers can access program chats');
}

async function listRoomsForStudent(studentId) {
  const student = await Student.findById(studentId)
    .select('name enrolledPrograms')
    .populate({ path: 'enrolledPrograms', populate: PROGRAM_POPULATE })
    .lean(false);

  if (!student) {
    throw createHttpError(404, 'Student profile not found');
  }

  const programs = Array.isArray(student.enrolledPrograms) ? student.enrolledPrograms : [];

  const rooms = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const program of programs) {
    // eslint-disable-next-line no-await-in-loop
    const room = await ensureChatRoomForProgram(program);
    rooms.push({ room, program });
  }

  return { actor: student, rooms };
}

async function listRoomsForTrainer(trainerId) {
  const trainer = await Trainer.findById(trainerId)
    .select('name programsAssigned')
    .populate({ path: 'programsAssigned', populate: PROGRAM_POPULATE })
    .lean(false);

  if (!trainer) {
    throw createHttpError(404, 'Trainer profile not found');
  }

  const programs = Array.isArray(trainer.programsAssigned) ? trainer.programsAssigned : [];

  const rooms = [];
  // eslint-disable-next-line no-restricted-syntax
  for (const program of programs) {
    // eslint-disable-next-line no-await-in-loop
    const room = await ensureChatRoomForProgram(program);
    rooms.push({ room, program });
  }

  return { actor: trainer, rooms };
}

async function getRoomForProgram(programIdentifier) {
  const program = await resolveProgram(programIdentifier);
  const room = await ensureChatRoomForProgram(program);
  return { program, room };
}

const sanitiseAttachments = (attachments) => {
  if (!Array.isArray(attachments)) return [];
  return attachments
    .filter((item) => item && item.url)
    .map((item) => ({
      url: item.url,
      name: item.name ? String(item.name).slice(0, 120) : undefined,
      type: item.type ? String(item.type).slice(0, 120) : undefined,
      size: Number.isFinite(Number(item.size)) ? Number(item.size) : undefined,
    }));
};

async function createChatMessage({ room, program, senderDoc, senderRole, message, attachments }) {
  const truncatedPreview = message.length > 280 ? `${message.slice(0, 277)}…` : message;

  const messageDoc = await ChatMessage.create({
    room: room._id,
    program: program._id,
    sender: senderDoc._id,
    senderModel: senderRole === 'trainer' ? 'Trainer' : 'Student',
    senderName: senderDoc.name,
    senderRole,
    message,
    attachments: sanitiseAttachments(attachments),
  });

  await room.touch({
    text: truncatedPreview,
    senderName: senderDoc.name,
    senderRole,
    at: messageDoc.createdAt,
  });

  return messageDoc;
}

module.exports = {
  resolveProgram,
  ensureChatRoomForProgram,
  ensureUserAccessToProgram,
  listRoomsForStudent,
  listRoomsForTrainer,
  getRoomForProgram,
  createChatMessage,
  sanitiseAttachments,
};
