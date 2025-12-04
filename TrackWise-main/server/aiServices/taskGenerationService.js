'use strict';

const { callLLM } = require('./llmClient');
const Trainer = require('../models/trainerSchema');
const AITutorContext = require('../models/AITutorContext');

const shouldLogLLM = process.env.LOG_LLM_RESPONSES === 'true';

const logLLM = (label, payload) => {
  if (!shouldLogLLM) return;
  // Avoid logging extremely large objects
  try {
    console.log(`[LLM][${label}] text:`, payload?.text?.slice?.(0, 5000) || payload?.text || '');
  } catch (error) {
    console.log(`[LLM][${label}] unable to log response text`, error?.message);
  }
};

const BASE_PROMPT = `You are TrackWise AI Task Generator. Produce structured JSON tasks.
Rules:
- ALWAYS return valid JSON matching the schema.
- Use double quotes for all keys and string values so the JSON parses without modification.
- Respond with a single JSON object only. DO NOT add markdown fences, explanations, or additional text.
- Tailor tasks to requested topic, difficulty, and type.
- For coding problems include clear description and sample solution approach.
- For quizzes include concise questions and answers.
- For assignments/interview, focus on scenario-based prompts with evaluation notes.

Return JSON with keys: title (string), description (string), questions (array of objects with question and sampleAnswer).
Example output:
{"title":"Title here","description":"Description here","questions":[{"question":"Question text","sampleAnswer":"Sample answer"}]}`;

const mapTaskType = (taskType) => {
  switch ((taskType || '').toLowerCase()) {
    case 'coding':
      return 'Coding';
    case 'quiz':
      return 'Quiz';
    case 'assignment':
      return 'Assignment';
    case 'interview':
      return 'Interview';
    default:
      return 'Coding';
  }
};

const normalizeDifficulty = (difficulty) => {
  const normalized = (difficulty || '').toLowerCase();
  if (['easy', 'medium', 'hard'].includes(normalized)) {
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }
  return 'Medium';
};

const deriveAdjustedDifficulty = (baseDifficulty, performanceScore) => {
  if (typeof performanceScore !== 'number') {
    return baseDifficulty;
  }

  if (performanceScore >= 80) {
    return 'Hard';
  }
  if (performanceScore >= 55) {
    return baseDifficulty === 'Easy' ? 'Medium' : baseDifficulty;
  }
  if (performanceScore <= 40) {
    return 'Easy';
  }
  return baseDifficulty;
};

const buildPrompt = ({ trainer, topic, difficulty, taskType, questionCount, performanceSummary }) => {
  const lines = [BASE_PROMPT];

  lines.push(`Trainer: ${trainer?.name || 'Unknown Trainer'}`);
  lines.push(`Topic: ${topic}`);
  lines.push(`Task type: ${taskType}`);
  lines.push(`Difficulty: ${difficulty}`);
  lines.push(`Number of questions: ${questionCount}`);

  if (performanceSummary) {
    lines.push('Student performance insights:');
    lines.push(JSON.stringify(performanceSummary));
  }

  lines.push('Ensure the_json_output matches schema exactly. Output ONLY the JSON object.');

  return lines.join('\n');
};

const fetchStudentPerformance = async (studentId) => {
  if (!studentId) return null;

  const context = await AITutorContext.findOne({ studentId })
    .select('performance taskReferences')
    .lean();

  if (!context) {
    return null;
  }

  const performance = context.performance || {};
  const { scoreTrends = [] } = performance;

  const averageScore = scoreTrends.length
    ? scoreTrends.reduce((acc, { score = 0 }) => acc + score, 0) / scoreTrends.length
    : null;

  return {
    ...performance,
    averageScore,
    taskReferences: Array.isArray(context.taskReferences)
      ? context.taskReferences.slice(-10)
      : [],
  };
};

const generateTaskWithAI = async ({ trainerId, topic, difficulty, taskType, questionCount, studentId }) => {
  const adjustedTaskType = mapTaskType(taskType);
  const normalizedDifficulty = normalizeDifficulty(difficulty);
  const normalizedCount = Math.min(Math.max(parseInt(questionCount, 10) || 5, 1), 20);

  const [trainer, performanceSummary] = await Promise.all([
    Trainer.findById(trainerId).select('_id name email specialization').lean(),
    fetchStudentPerformance(studentId),
  ]);

  const effectiveDifficulty = deriveAdjustedDifficulty(
    normalizedDifficulty,
    performanceSummary?.averageScore ? performanceSummary.averageScore : undefined
  );

  const prompt = buildPrompt({
    trainer,
    topic,
    difficulty: effectiveDifficulty,
    taskType: adjustedTaskType,
    questionCount: normalizedCount,
    performanceSummary,
  });

  let response = await callLLM({
    messages: [
      {
        role: 'system',
        content: 'You generate training tasks as JSON.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    responseFormat: 'json',
    maxTokens: 4000,
  });

  logLLM('task_generation_primary', response);

  if (!response?.json) {
    const retryMessages = [
      {
        role: 'system',
        content: 'You generate training tasks as JSON.',
      },
      {
        role: 'user',
        content: `${prompt}\n\nYour previous response was not valid JSON. Respond again with ONLY the JSON object matching the schema.`,
      },
    ];

    response = await callLLM({
      messages: retryMessages,
      responseFormat: 'json',
      maxTokens: 3000,
    });

    logLLM('task_generation_retry', response);
  }

  if (!response?.json) {
    throw new Error('LLM response missing JSON payload');
  }

  const { title, description, questions } = response.json;

  if (!title || !description || !Array.isArray(questions)) {
    throw new Error('LLM response missing required task fields');
  }

  return {
    title,
    description,
    taskType: adjustedTaskType,
    difficulty: effectiveDifficulty,
    questions: questions.slice(0, normalizedCount).map((item, index) => ({
      question: item?.question || `Question ${index + 1}`,
      sampleAnswer: item?.sampleAnswer || item?.answer || '',
    })),
    metadata: {
      effectiveDifficulty,
      baseDifficulty: normalizedDifficulty,
      performanceSummary,
    },
  };
};

module.exports = {
  generateTaskWithAI,
};
