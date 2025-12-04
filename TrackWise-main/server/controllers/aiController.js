'use strict';

const mongoose = require('mongoose');
const AITask = require('../models/AITask');
const Student = require('../models/studentSchema');
const { generateTaskWithAI } = require('../aiServices/taskGenerationService');
const { generateTutorResponse } = require('../aiServices/tutorService');

const normalizeNumber = (value, fallback = 1) => {
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return parsed;
};

const resolveStudentIdentifier = async (identifier) => {
  if (!identifier) return { student: null, normalized: null };

  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byObjectId = await Student.findById(identifier);
    if (byObjectId) {
      return { student: byObjectId, normalized: byObjectId._id.toString() };
    }
  }

  const numericId = Number(identifier);
  if (!Number.isNaN(numericId)) {
    const byNumericId = await Student.findOne({ studentId: numericId });
    if (byNumericId) {
      return { student: byNumericId, normalized: byNumericId._id.toString() };
    }
  }

  const byEmail = await Student.findOne({ email: identifier.toString().toLowerCase() });
  if (byEmail) {
    return { student: byEmail, normalized: byEmail._id.toString() };
  }

  return { student: null, normalized: identifier.toString() };
};

const generateTask = async (req, res) => {
  try {
    const trainer = req.context?.trainer;
    const trainerId = trainer?._id || req.user?.trainerId || req.user?.id;

    if (!trainerId) {
      return res.status(403).json({ success: false, message: 'Trainer context missing' });
    }

    const {
      topic,
      difficulty,
      questionCount,
      taskType,
      studentId,
      saveTask = false,
      taskPayload,
    } = req.body || {};

    if (!topic || !difficulty || !taskType) {
      return res.status(400).json({
        success: false,
        message: 'topic, difficulty, and taskType are required',
      });
    }

    const normalizedCount = normalizeNumber(questionCount, 5);

    let aiPayload = taskPayload;
    if (!aiPayload || !saveTask) {
      aiPayload = await generateTaskWithAI({
        trainerId,
        topic,
        difficulty,
        taskType,
        questionCount: normalizedCount,
        studentId,
      });
    }

    let assignedStudent = null;
    let normalizedStudentId = null;

    if (studentId) {
      const resolution = await resolveStudentIdentifier(studentId);
      assignedStudent = resolution.student;
      normalizedStudentId = resolution.normalized;
    }

    if (saveTask) {
      const taskDocument = new AITask({
        createdBy: trainerId,
        topic,
        difficulty: aiPayload.difficulty || difficulty,
        type: aiPayload.taskType || taskType,
        title: aiPayload.title,
        description: aiPayload.description,
        questions: aiPayload.questions,
        questionCount: aiPayload.questions.length,
        assignedTo: normalizedStudentId ? [normalizedStudentId] : [],
        metadata: {
          ...aiPayload.metadata,
          assignedStudent: assignedStudent
            ? {
                id: assignedStudent._id,
                studentId: assignedStudent.studentId,
                name: assignedStudent.name,
                email: assignedStudent.email,
              }
            : undefined,
        },
      });

      const savedTask = await taskDocument.save();

      if (assignedStudent) {
        await Student.findByIdAndUpdate(assignedStudent._id, {
          $addToSet: { assignments: savedTask._id },
          $inc: { 'progress.pendingTasks': 1 },
        });
      }

      return res.status(201).json({
        success: true,
        task: savedTask,
        preview: aiPayload,
      });
    }

    return res.status(200).json({
      success: true,
      preview: aiPayload,
    });
  } catch (error) {
    console.error('generateTask error:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to generate AI task',
      error: error.message,
    });
  }
};

const tutorChat = async (req, res) => {
  try {
    const studentId = req.context?.studentId || req.body?.studentId;
    const { message } = req.body || {};

    if (!studentId) {
      return res.status(403).json({ success: false, message: 'Student context missing' });
    }

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'message is required' });
    }

    const response = await generateTutorResponse({ studentId, message });

    return res.status(200).json({
      success: true,
      reply: response.reply,
      source: response.source,
      contextId: response.contextId,
    });
  } catch (error) {
    console.error('tutorChat error:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to process tutor response',
      error: error.message,
    });
  }
};

const listTrainerTasks = async (req, res) => {
  try {
    const trainer = req.context?.trainer;
    const trainerId = trainer?._id || req.user?.trainerId || req.user?.id;

    if (!trainerId) {
      return res.status(403).json({ success: false, message: 'Trainer context missing' });
    }

    const tasks = await AITask.find({ createdBy: trainerId })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, tasks });
  } catch (error) {
    console.error('listTrainerTasks error:', error);
    return res.status(500).json({ success: false, message: 'Unable to fetch AI tasks' });
  }
};

module.exports = {
  generateTask,
  tutorChat,
  listTrainerTasks,
};
