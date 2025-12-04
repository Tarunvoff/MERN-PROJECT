'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Student = require('../models/studentSchema');
const AITask = require('../models/AITask');
const Program = require('../models/programSchema');

const DEFAULT_STUDENT_EMAIL = process.env.DEFAULT_STUDENT_EMAIL || 'student@trackwise.ai';
const DEFAULT_STUDENT_PASSWORD = process.env.DEFAULT_STUDENT_PASSWORD || 'Student@123';
const DEFAULT_STUDENT_ID = Number(process.env.DEFAULT_STUDENT_ID) || 5001;

const toPlainObject = (doc) => (doc?.toObject ? doc.toObject() : doc);

const mapTrainerSummary = (trainerDoc) => {
  if (!trainerDoc) return null;
  const trainer = toPlainObject(trainerDoc);
  return {
    id: trainer._id,
    name: trainer.name,
    email: trainer.email,
    specialization: trainer.specialization,
  };
};

const mapProgramSummary = (programDoc, { isEnrolled = false } = {}) => {
  if (!programDoc) return null;
  const program = toPlainObject(programDoc);
  return {
    id: program._id,
    programId: program.programId,
    name: program.name,
    description: program.description,
    startDate: program.startDate,
    endDate: program.endDate,
    location: program.location,
    venue: program.venue,
    status: program.programStatus,
    trainer: mapTrainerSummary(program.trainerAssigned),
    isEnrolled,
  };
};

const getNextStudentId = async () => {
  const latest = await Student.findOne().sort({ studentId: -1 }).select('studentId');
  if (latest?.studentId) {
    return latest.studentId + 1;
  }
  return DEFAULT_STUDENT_ID;
};

const ensureDefaultStudent = async () => {
  let student = await Student.findOne({ email: DEFAULT_STUDENT_EMAIL });

  if (!student) {
    student = new Student({
      studentId: await getNextStudentId(),
      name: 'Default Student',
      email: DEFAULT_STUDENT_EMAIL,
      password: DEFAULT_STUDENT_PASSWORD,
    });

    await student.save();
  }

  return student;
};

const resolveStudentByIdentifier = async (identifier) => {
  if (!identifier) return null;

  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await Student.findById(identifier);
    if (byId) return byId;
  }

  const numericId = Number(identifier);
  if (!Number.isNaN(numericId)) {
    const byStudentId = await Student.findOne({ studentId: numericId });
    if (byStudentId) return byStudentId;
  }

  return Student.findOne({ email: identifier.toString().toLowerCase() });
};

const studentLogin = async (req, res) => {
  try {
    await ensureDefaultStudent();

    const { email, password } = req.body.formData || req.body || {};

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const student = await Student.findOne({ email: email.toLowerCase() });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const passwordValid = await bcrypt.compare(password, student.password);

    if (!passwordValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      {
        role: 'student',
        studentId: student._id,
        numericId: student.studentId,
        email: student.email,
      },
      process.env.JWT_SECRET_KEY,
      { expiresIn: '3h' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      student: {
        id: student._id,
        studentId: student.studentId,
        name: student.name,
        email: student.email,
      },
    });
  } catch (error) {
    console.error('studentLogin error:', error);
    return res.status(500).json({ success: false, message: 'Unable to login student' });
  }
};

const studentSignup = async (req, res) => {
  try {
    const { name, email, password, enrolledPrograms = [] } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    const normalizedEmail = email.toLowerCase();

    const existingStudent = await Student.findOne({ email: normalizedEmail });
    if (existingStudent) {
      return res.status(409).json({ success: false, message: 'A student with this email already exists' });
    }

    const studentId = await getNextStudentId();

    const student = await Student.create({
      studentId,
      name,
      email: normalizedEmail,
      password,
      enrolledPrograms,
    });

    const token = jwt.sign(
      {
        role: 'student',
        studentId: student._id,
        numericId: student.studentId,
        email: student.email,
      },
      process.env.JWT_SECRET_KEY,
      { expiresIn: '3h' }
    );

    return res.status(201).json({
      success: true,
      message: 'Student account created successfully',
      token,
      student: {
        id: student._id,
        studentId: student.studentId,
        name: student.name,
        email: student.email,
      },
    });
  } catch (error) {
    console.error('studentSignup error:', error);
    return res.status(500).json({ success: false, message: 'Unable to create student account' });
  }
};

const buildAssignmentsResponse = (tasks) =>
  tasks.map((task) => ({
    id: task._id,
    taskId: task.taskId,
    title: task.title,
    topic: task.topic,
    difficulty: task.difficulty,
    type: task.type,
    questionCount: task.questionCount,
    createdAt: task.createdAt,
  }));

const getStudentProfile = async (req, res) => {
  try {
    const studentIdentifier = req.context?.studentId || req.user?.studentId || req.user?.id;

    const student = await resolveStudentByIdentifier(studentIdentifier);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    await student.populate({
      path: 'enrolledPrograms',
      populate: { path: 'trainerAssigned', select: 'name email specialization' },
    });

    const assignments = await AITask.find({ assignedTo: student._id.toString() })
      .sort({ createdAt: -1 })
      .lean();

    const enrolledPrograms = Array.isArray(student.enrolledPrograms)
      ? student.enrolledPrograms.map((program) => mapProgramSummary(program, { isEnrolled: true }))
      : [];

    return res.status(200).json({
      success: true,
      student: {
        id: student._id,
        studentId: student.studentId,
        name: student.name,
        email: student.email,
        enrolledPrograms,
        progress: student.progress,
        pendingAssignments: buildAssignmentsResponse(assignments),
      },
    });
  } catch (error) {
    console.error('getStudentProfile error:', error);
    return res.status(500).json({ success: false, message: 'Unable to fetch student profile' });
  }
};

const getStudentAssignments = async (req, res) => {
  try {
    const studentIdentifier = req.context?.studentId || req.user?.studentId || req.user?.id;

    const student = await resolveStudentByIdentifier(studentIdentifier);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const assignments = await AITask.find({ assignedTo: student._id.toString() })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      assignments: buildAssignmentsResponse(assignments),
    });
  } catch (error) {
    console.error('getStudentAssignments error:', error);
    return res.status(500).json({ success: false, message: 'Unable to fetch assignments' });
  }
};

const listAvailablePrograms = async (req, res) => {
  try {
    const studentIdentifier = req.context?.studentId || req.user?.studentId || req.user?.id;
    const student = await resolveStudentByIdentifier(studentIdentifier);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const enrolledIds = new Set(
      Array.isArray(student.enrolledPrograms)
        ? student.enrolledPrograms.map((program) => program.toString())
        : []
    );

    const programs = await Program.find({
      programStatus: { $in: ['Scheduled', 'Ongoing'] },
    })
      .populate('trainerAssigned', 'name email specialization')
      .sort({ startDate: 1 })
      .lean();

    const formatted = programs.map((program) =>
      mapProgramSummary(program, { isEnrolled: enrolledIds.has(program._id.toString()) })
    );

    return res.status(200).json({
      success: true,
      programs: formatted,
    });
  } catch (error) {
    console.error('listAvailablePrograms error:', error);
    return res.status(500).json({ success: false, message: 'Unable to fetch programs' });
  }
};

const enrollInProgram = async (req, res) => {
  try {
    const { programId } = req.body || {};

    if (!programId) {
      return res.status(400).json({ success: false, message: 'programId is required' });
    }

    const studentIdentifier = req.context?.studentId || req.user?.studentId || req.user?.id;
    const student = await resolveStudentByIdentifier(studentIdentifier);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    let program;
    if (mongoose.Types.ObjectId.isValid(programId)) {
      program = await Program.findById(programId).populate('trainerAssigned', 'name email specialization');
    } else {
      const numericProgramId = Number(programId);
      if (Number.isNaN(numericProgramId)) {
        return res.status(400).json({ success: false, message: 'Invalid programId' });
      }
      program = await Program.findOne({ programId: numericProgramId }).populate(
        'trainerAssigned',
        'name email specialization'
      );
    }

    if (!program) {
      return res.status(404).json({ success: false, message: 'Program not found' });
    }

    const alreadyEnrolled = Array.isArray(student.enrolledPrograms)
      ? student.enrolledPrograms.some((entry) => entry.toString() === program._id.toString())
      : false;

    if (alreadyEnrolled) {
      return res.status(409).json({ success: false, message: 'You are already enrolled in this program' });
    }

    student.enrolledPrograms = Array.isArray(student.enrolledPrograms)
      ? [...student.enrolledPrograms, program._id]
      : [program._id];

    await student.save();

    await student.populate({
      path: 'enrolledPrograms',
      populate: { path: 'trainerAssigned', select: 'name email specialization' },
    });

    const enrolledPrograms = student.enrolledPrograms.map((entry) =>
      mapProgramSummary(entry, { isEnrolled: true })
    );

    return res.status(200).json({
      success: true,
      message: 'Enrolled successfully',
      enrollment: mapProgramSummary(program, { isEnrolled: true }),
      enrolledPrograms,
    });
  } catch (error) {
    console.error('enrollInProgram error:', error);
    return res.status(500).json({ success: false, message: 'Unable to enrol in program' });
  }
};

module.exports = {
  studentLogin,
  getStudentProfile,
  getStudentAssignments,
  ensureDefaultStudent,
  resolveStudentByIdentifier,
  listAvailablePrograms,
  enrollInProgram,
  studentSignup,
};
