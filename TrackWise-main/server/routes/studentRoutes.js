const express = require('express');
const verifyTokenMiddleware = require('../middleware/verifyTokenMiddleWare');
const { requireStudent } = require('../middleware/roleMiddleware');
const studentController = require('../controllers/studentController');

const router = express.Router();

router.post('/signup', studentController.studentSignup);
router.post('/login', studentController.studentLogin);
router.get('/profile', verifyTokenMiddleware, requireStudent, studentController.getStudentProfile);
router.get('/assignments', verifyTokenMiddleware, requireStudent, studentController.getStudentAssignments);
router.get('/programs', verifyTokenMiddleware, requireStudent, studentController.listAvailablePrograms);
router.post('/enroll', verifyTokenMiddleware, requireStudent, studentController.enrollInProgram);

module.exports = router;
