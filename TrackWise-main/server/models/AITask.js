const mongoose = require('mongoose');

const aiTaskQuestionSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: true,
      trim: true,
    },
    sampleAnswer: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const aiTaskSchema = new mongoose.Schema(
  {
    taskId: {
      type: String,
      required: true,
      unique: true,
      default: () => new mongoose.Types.ObjectId().toString(),
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
      required: true,
    },
    topic: {
      type: String,
      required: true,
      trim: true,
    },
    difficulty: {
      type: String,
      required: true,
      enum: ['Easy', 'Medium', 'Hard'],
    },
    type: {
      type: String,
      required: true,
      enum: ['Coding', 'Quiz', 'Assignment', 'Interview'],
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    questions: {
      type: [aiTaskQuestionSchema],
      default: [],
    },
    questionCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    assignedTo: {
      type: [String],
      default: [],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: 'ai_tasks',
  }
);

aiTaskSchema.pre('save', function persistQuestionCount(next) {
  this.questionCount = this.questions?.length || 0;
  next();
});

module.exports = mongoose.model('AITask', aiTaskSchema);
