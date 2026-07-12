const Message = require('../models/Message');

const sendMessage = async (req, res, next) => {
  try {
    const { content } = req.body;
    const sender = req.user.username;

    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({
        success: false,
        error: { message: 'Message content is required and cannot be empty', status: 400 }
      });
    }

    const message = await Message.create({
      sender,
      content: content.trim(),
      status: 'sent',
      timestamp: new Date()
    });

    // Broadcast new message via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.emit('message:new', message);
    }

    res.status(201).json({
      success: true,
      message
    });
  } catch (error) {
    next(error);
  }
};

const getMessages = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const before = req.query.before;

    const query = {};
    if (before) {
      query.timestamp = { $lt: new Date(before) };
    }

    // Fetch messages sorted newest first, then reverse for chronological display
    const messages = await Message.find(query)
      .sort({ timestamp: -1 })
      .limit(limit);

    messages.reverse();

    res.status(200).json({
      success: true,
      messages
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendMessage,
  getMessages
};
