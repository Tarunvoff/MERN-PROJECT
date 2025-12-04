const ChatMessage = require('../models/chatMessage');
const {
  listRoomsForStudent,
  listRoomsForTrainer,
  getRoomForProgram,
  ensureUserAccessToProgram,
  createChatMessage,
} = require('../services/chatService');

const MAX_MESSAGES = 100;

const mapRoomResponse = ({ room, program }) => ({
  roomId: room._id,
  programId: program._id,
  programNumericId: program.programId,
  programName: program.name,
  trainerName: program.trainerAssigned?.name,
  lastMessage: room.lastMessage || null,
  lastMessageAt: room.lastMessageAt,
});

const mapMessage = (doc) => ({
  id: doc._id,
  roomId: doc.room,
  programId: doc.program,
  senderId: doc.sender,
  senderName: doc.senderName,
  senderRole: doc.senderRole,
  message: doc.deletedAt ? null : doc.message,
  attachments: doc.attachments,
  deletedAt: doc.deletedAt,
  editedAt: doc.editedAt,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const handleError = (res, error) => {
  console.error('chatController error:', error);
  const status = error.status || 500;
  const message = error.message || 'Unexpected error';
  return res.status(status).json({ success: false, message });
};

exports.listRooms = async (req, res) => {
  try {
    const { user } = req;

    if (!user?.role) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    let payload;
    if (user.role === 'student') {
      payload = await listRoomsForStudent(user.id);
    } else if (user.role === 'trainer') {
      payload = await listRoomsForTrainer(user.id);
    } else {
      return res.status(403).json({ success: false, message: 'Access restricted to students and trainers' });
    }

    const rooms = payload.rooms.map(mapRoomResponse);

    return res.status(200).json({
      success: true,
      rooms,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

exports.getRoomMessages = async (req, res) => {
  try {
    const { programId } = req.params;
    const { after, limit } = req.query;

    const { program, room } = await getRoomForProgram(programId);
    await ensureUserAccessToProgram(req.user, program);

    const afterDate = parseDate(after);
    const requestedLimit = Math.min(Number(limit) || 50, MAX_MESSAGES);

    const query = { room: room._id };
    if (afterDate) {
      query.createdAt = { $gt: afterDate };
    }

    const messages = await ChatMessage.find(query)
      .sort({ createdAt: 1 })
      .limit(requestedLimit)
      .lean();

    return res.status(200).json({
      success: true,
      room: mapRoomResponse({ room, program }),
      messages: messages.map(mapMessage),
    });
  } catch (error) {
    return handleError(res, error);
  }
};

exports.postRoomMessage = async (req, res) => {
  try {
    const { programId } = req.params;
    const { message, attachments } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required' });
    }

    if (message.length > 4000) {
      return res.status(400).json({ success: false, message: 'Message exceeds 4000 characters' });
    }

    const { program, room } = await getRoomForProgram(programId);
    const { senderDoc, senderRole } = await ensureUserAccessToProgram(req.user, program);

    const messageDoc = await createChatMessage({
      room,
      program,
      senderDoc,
      senderRole,
      message: message.trim(),
      attachments,
    });

    return res.status(201).json({ success: true, message: mapMessage(messageDoc) });
  } catch (error) {
    return handleError(res, error);
  }
};
