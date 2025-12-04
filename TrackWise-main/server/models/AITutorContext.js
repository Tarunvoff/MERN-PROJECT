const mongoose = require('mongoose');

const tutorInteractionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['student', 'tutor'],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    reply: {
      type: String,
      trim: true,
    },
    sources: {
      type: [String],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { _id: false }
);

const studentContextSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    interactions: {
      type: [tutorInteractionSchema],
      default: [],
    },
    taskReferences: {
      type: [
        {
          taskId: {
            type: String,
            required: true,
          },
          title: String,
          topic: String,
          difficulty: String,
          type: String,
          summary: String,
          lastReviewedAt: {
            type: Date,
            default: Date.now,
          },
        },
      ],
      default: [],
    },
    performance: {
      strengths: {
        type: [String],
        default: [],
      },
      gaps: {
        type: [String],
        default: [],
      },
      difficultyBias: {
        type: String,
        enum: ['Easy', 'Medium', 'Hard', 'Adaptive'],
        default: 'Adaptive',
      },
      scoreTrends: {
        type: [
          {
            topic: String,
            score: Number,
            date: {
              type: Date,
              default: Date.now,
            },
          },
        ],
        default: [],
      },
    },
    embeddings: {
      type: [
        {
          chunkId: {
            type: String,
            required: true,
          },
          text: {
            type: String,
            required: true,
          },
          vector: {
            type: [Number],
            default: [],
          },
          metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
          },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'student_context',
  }
);

module.exports = mongoose.model('AITutorContext', studentContextSchema);
