const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { sendMessage, getMessages } = require('../controllers/messageController');

// All message routes require JWT authorization
router.use(protect);

router.post('/', sendMessage);
router.get('/', getMessages);

module.exports = router;
