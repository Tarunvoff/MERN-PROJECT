const express = require('express');
const verifyTokenMiddleware = require('../middleware/verifyTokenMiddleWare');
const { requireTrainer, requireStudent } = require('../middleware/roleMiddleware');
const aiController = require('../controllers/aiController');

const router = express.Router();

router.post('/generate-task', verifyTokenMiddleware, requireTrainer, aiController.generateTask);
router.get('/tasks', verifyTokenMiddleware, requireTrainer, aiController.listTrainerTasks);
router.post('/tutor', verifyTokenMiddleware, requireStudent, aiController.tutorChat);

module.exports = router;
