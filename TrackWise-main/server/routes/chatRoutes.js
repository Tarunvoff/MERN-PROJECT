const express = require('express');
const verifyTokenMiddleware = require('../middleware/verifyTokenMiddleWare');
const chatController = require('../controllers/chatController');

const router = express.Router();

router.use(verifyTokenMiddleware);

router.get('/rooms', chatController.listRooms);
router.get('/rooms/:programId/messages', chatController.getRoomMessages);
router.post('/rooms/:programId/messages', chatController.postRoomMessage);

module.exports = router;
