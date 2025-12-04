const Trainer = require('../models/trainerSchema');
const AITutorContext = require('../models/AITutorContext');

const requireTrainer = async (req, res, next) => {
  try {
    const { user } = req;

    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const trainerId = user?.role === 'trainer' ? user?.id : user?.trainerId;

    if (!trainerId) {
      return res.status(403).json({ success: false, message: 'Trainer access required' });
    }

    const trainer = await Trainer.findById(trainerId).select('_id name email trainerId');

    if (!trainer) {
      return res.status(404).json({ success: false, message: 'Trainer profile not found' });
    }

    req.context = { ...(req.context || {}), trainer };

    return next();
  } catch (error) {
    console.error('requireTrainer error:', error);
    return res.status(500).json({ success: false, message: 'Unable to verify trainer access' });
  }
};

const requireStudent = async (req, res, next) => {
  try {
    const { user } = req;

    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const studentId = user?.role === 'student' ? user?.id : user?.studentId;

    if (!studentId) {
      return res.status(403).json({ success: false, message: 'Student access required' });
    }

    const contextDoc = await AITutorContext.findOne({ studentId }).select('_id studentId');

    req.context = {
      ...(req.context || {}),
      studentId,
      contextDoc,
    };

    return next();
  } catch (error) {
    console.error('requireStudent error:', error);
    return res.status(500).json({ success: false, message: 'Unable to verify student access' });
  }
};

module.exports = { requireTrainer, requireStudent };
