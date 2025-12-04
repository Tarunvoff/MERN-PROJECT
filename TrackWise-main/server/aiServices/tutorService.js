'use strict';

const { callLLM } = require('./llmClient');
const AITutorContext = require('../models/AITutorContext');
const AITask = require('../models/AITask');

const shouldLogLLM = process.env.LOG_LLM_RESPONSES === 'true';

const logLLM = (label, payload) => {
  if (!shouldLogLLM) return;
  try {
    console.log(`[LLM][${label}] text:`, payload?.text?.slice?.(0, 2000) || payload?.text || '');
  } catch (error) {
    console.log(`[LLM][${label}] unable to log response text`, error?.message);
  }
};

const MAX_INTERACTIONS = 10;
const MAX_HISTORY_STORE = 50;
const MAX_TASKS = 10;

const sanitizeArray = (value) => (Array.isArray(value) ? value : []);

const summariseTask = (task) => ({
  taskId: task.taskId || String(task._id),
  title: task.title,
  topic: task.topic,
  difficulty: task.difficulty,
  type: task.type,
  description: task.description,
  questionCount: task.questionCount,
  createdAt: task.createdAt,
});

const buildContextPayload = ({ studentId, contextDoc, assignedTasks }) => {
  const interactions = sanitizeArray(contextDoc?.interactions);
  const performance = contextDoc?.performance || {};
  const taskReferences = sanitizeArray(contextDoc?.taskReferences);

  const recentInteractions = interactions.slice(-MAX_INTERACTIONS).map((item) => ({
    role: item.role,
    message: item.message,
    reply: item.reply,
    sources: item.sources,
    createdAt: item.createdAt,
  }));

  const taskMap = new Map();

  taskReferences.forEach((item) => {
    if (!item || !item.taskId) return;
    taskMap.set(item.taskId, item);
  });

  assignedTasks.forEach((task) => {
    const summary = summariseTask(task);
    taskMap.set(summary.taskId, {
      taskId: summary.taskId,
      title: summary.title,
      topic: summary.topic,
      difficulty: summary.difficulty,
      type: summary.type,
      summary: summary.description,
      lastReviewedAt: task.updatedAt,
    });
  });

  const relatedTasks = Array.from(taskMap.values()).slice(-MAX_TASKS);

  return {
    studentId,
    performance,
    recentInteractions,
    relatedTasks,
  };
};

const buildTutorPrompt = ({ message, contextPayload }) => {
  return `You are TrackWise AI Tutor, a helpful adaptive mentor.
Use the provided JSON context to personalise your guidance.
Respond with clear explanations, actionable hints, and positive encouragement.

Rules:
- Always return valid JSON with keys: reply (string), source (array of task IDs).
- Respond with a single JSON object only. DO NOT add markdown fences, explanations, or additional text.
- If you reference knowledge, include the related task IDs in the source array.
- If no task matches, return an empty array for source.
- Offer follow-up guidance or suggested next steps when useful.

Student message: ${JSON.stringify(message)}
Context JSON: ${JSON.stringify(contextPayload)}`;
};

const generateTutorResponse = async ({ studentId, message }) => {
  let contextDoc = await AITutorContext.findOne({ studentId });

  if (!contextDoc) {
    contextDoc = new AITutorContext({ studentId, interactions: [], taskReferences: [] });
  }

  const assignedTasks = await AITask.find({ assignedTo: studentId })
    .sort({ createdAt: -1 })
    .limit(MAX_TASKS)
    .lean();

  const contextPayload = buildContextPayload({ studentId, contextDoc, assignedTasks });
  const prompt = buildTutorPrompt({ message, contextPayload });

  let response = await callLLM({
    messages: [
      {
        role: 'system',
        content: 'You are a supportive AI tutor that responds in JSON.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    responseFormat: 'json',
    maxTokens: 1200,
  });

  logLLM('tutor_primary', response);

  if (!response?.json) {
    const retryMessages = [
      {
        role: 'system',
        content: 'You are a supportive AI tutor that responds in JSON.',
      },
      {
        role: 'user',
        content: `${prompt}\n\nYour previous response was not valid JSON. Respond again with ONLY the JSON object using the required keys.`,
      },
    ];

    response = await callLLM({
      messages: retryMessages,
      responseFormat: 'json',
      maxTokens: 1200,
    });

    logLLM('tutor_retry', response);
  }

  if (!response?.json) {
    throw new Error('LLM response missing JSON payload');
  }

  const replyText = response.json?.reply || response?.text || '';
  const sources = sanitizeArray(response.json?.source);

  if (!replyText) {
    throw new Error('LLM did not return a reply');
  }

  const interactionEntry = {
    role: 'student',
    message,
    reply: replyText,
    sources,
    createdAt: new Date(),
  };

  const updatedInteractions = [...sanitizeArray(contextDoc.interactions), interactionEntry].slice(-MAX_HISTORY_STORE);

  contextDoc.interactions = updatedInteractions;

  if (sources.length > 0) {
    const taskSummaries = buildContextPayload({ studentId, contextDoc, assignedTasks }).relatedTasks;
    const summaryMap = new Map(taskSummaries.map((item) => [item.taskId, item]));

    const existingReferences = sanitizeArray(contextDoc.taskReferences);
    const referenceMap = new Map(existingReferences.map((item) => [item.taskId, item]));

    sources.forEach((taskId) => {
      if (!taskId) return;
      const summary = summaryMap.get(taskId);
      if (summary) {
        referenceMap.set(taskId, {
          taskId: summary.taskId,
          title: summary.title,
          topic: summary.topic,
          difficulty: summary.difficulty,
          type: summary.type,
          summary: summary.summary,
          lastReviewedAt: new Date(),
        });
      }
    });

    contextDoc.taskReferences = Array.from(referenceMap.values()).slice(-MAX_TASKS);
  }

  await contextDoc.save();

  return {
    reply: replyText,
    source: sources,
    contextId: contextDoc._id,
  };
};

module.exports = {
  generateTutorResponse,
};
