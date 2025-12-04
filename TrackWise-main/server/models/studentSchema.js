const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/.+@.+\..+/, 'Please provide a valid email address.'],
    },
    password: {
      type: String,
      required: true,
      trim: true,
    },
    enrolledPrograms: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Program',
      },
    ],
    progress: {
      completedTasks: {
        type: Number,
        default: 0,
      },
      pendingTasks: {
        type: Number,
        default: 0,
      },
      averageScore: {
        type: Number,
        default: null,
      },
    },
    assignments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AITask',
      },
    ],
  },
  {
    timestamps: true,
  }
);

studentSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();

  try {
    this.password = await bcrypt.hash(this.password, 10);
    return next();
  } catch (error) {
    return next(error);
  }
});

studentSchema.methods.comparePassword = async function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('Student', studentSchema);
