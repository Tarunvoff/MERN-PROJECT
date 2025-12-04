const mongoose = require('mongoose');

const chatRoomSchema = new mongoose.Schema(
  {
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: true,
      index: true,
      unique: true,
    },
    programId: {
      type: Number,
      index: true,
    },
    title: {
      type: String,
      trim: true,
    },
    lastMessageAt: {
      type: Date,
    },
    lastMessage: {
      text: {
        type: String,
        trim: true,
      },
      senderName: {
        type: String,
        trim: true,
      },
      senderRole: {
        type: String,
        enum: ['student', 'trainer', 'system'],
      },
      at: {
        type: Date,
      },
    },
  },
  {
    timestamps: true,
  }
);

chatRoomSchema.methods.touch = function touchRoom(lastMessageSnapshot = null) {
  const now = new Date();
  this.lastMessageAt = now;
  if (lastMessageSnapshot) {
    this.lastMessage = lastMessageSnapshot;
    this.lastMessage.at = lastMessageSnapshot.at || now;
  }
  return this.save();
};

module.exports = mongoose.model('ChatRoom', chatRoomSchema);
