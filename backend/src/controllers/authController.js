const User = require('../models/User');
const { generateToken } = require('../utils/jwt');

const login = async (req, res, next) => {
  try {
    const { username } = req.body;

    if (!username || typeof username !== 'string' || !username.trim()) {
      return res.status(400).json({
        success: false,
        error: { message: 'Username is required and must be a valid string', status: 400 }
      });
    }

    const trimmedUsername = username.trim();

    // Upsert user status to online
    const user = await User.findOneAndUpdate(
      { username: trimmedUsername },
      { status: 'online', lastActive: new Date() },
      { upsert: true, new: true }
    );

    const token = generateToken({ username: user.username });

    res.status(200).json({
      success: true,
      token,
      user: {
        username: user.username,
        status: user.status
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login
};
