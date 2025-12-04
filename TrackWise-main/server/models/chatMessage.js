const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChatRoom',
      required: true,
      index: true,
    },
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'senderModel',
      required: true,
      index: true,
    },
    senderModel: {
      type: String,
      required: true,
      enum: ['Student', 'Trainer', 'Admin'],
    },
    senderName: {
      type: String,
      trim: true,
    },
    senderRole: {
      type: String,
      enum: ['student', 'trainer', 'admin'],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    attachments: {
      type: [
        {
          url: {
            type: String,
            required: true,
          },
          name: {
            type: String,
          },
          type: {
            type: String,
          },
          size: {
            type: Number,
          },
        },
      ],
      default: [],
    },
    editedAt: {
      type: Date,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

chatMessageSchema.index({ room: 1, createdAt: -1 });
chatMessageSchema.index({ program: 1, createdAt: -1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
