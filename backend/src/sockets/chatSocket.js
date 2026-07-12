const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');
const Message = require('../models/Message');

// In-memory mapping of username -> Set of socket IDs
const activeUsers = new Map();

const initChatSocket = (io) => {
  // Middleware to authenticate socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
      const usernameParam = socket.handshake.auth?.username || socket.handshake.query?.username;

      let username;

      if (token) {
        const decoded = verifyToken(token);
        if (decoded) {
          username = decoded.username;
        }
      }

      // Fallback to query/auth username if token is not available (useful for debugging/testing)
      if (!username && usernameParam) {
        username = usernameParam.trim();
      }

      if (!username) {
        return next(new Error('Authentication failed: username or valid token required'));
      }

      socket.username = username;
      next();
    } catch (err) {
      next(new Error('Authentication middleware internal error'));
    }
  });

  io.on('connection', async (socket) => {
    const username = socket.username;
    console.log(`🔌 Socket connected: ${username} (Socket ID: ${socket.id})`);

    // Helper to send error response to client safely
    const sendSocketError = (errMessage) => {
      socket.emit('error', { message: errMessage });
    };

    try {
      // 1. Add user to active connections map
      if (!activeUsers.has(username)) {
        activeUsers.set(username, new Set());
      }
      const userSockets = activeUsers.get(username);
      userSockets.add(socket.id);

      // 2. If it's the user's first active connection, broadcast online status
      if (userSockets.size === 1) {
        await User.findOneAndUpdate(
          { username },
          { status: 'online', lastActive: new Date() },
          { upsert: true }
        );
        socket.broadcast.emit('user:online', { username });
        console.log(`🟢 User online: ${username}`);
      }

      // 3. Emit current online users list to the newly connected client
      const onlineUsernames = Array.from(activeUsers.keys());
      socket.emit('user:list', { onlineUsers: onlineUsernames });

      // 4. Handle typing indicators
      socket.on('typing:start', () => {
        try {
          socket.broadcast.emit('typing:start', { username });
        } catch (err) {
          sendSocketError('Failed to broadcast typing state');
        }
      });

      socket.on('typing:stop', () => {
        try {
          socket.broadcast.emit('typing:stop', { username });
        } catch (err) {
          sendSocketError('Failed to broadcast typing state');
        }
      });

      // 5. Socket-based message sending (optional fallback to REST API)
      socket.on('message:send', async (data) => {
        try {
          const { content } = data;
          if (!content || !content.trim()) {
            return sendSocketError('Message content cannot be empty');
          }

          const message = await Message.create({
            sender: username,
            content: content.trim(),
            status: 'sent',
            timestamp: new Date()
          });

          // Broadcast to everyone (including sender)
          io.emit('message:new', message);
        } catch (err) {
          sendSocketError('Failed to save and broadcast message');
        }
      });

      // 6. Handle Message Delivered Ack
      socket.on('message:delivered', async (data) => {
        try {
          const { messageId } = data;
          if (!messageId) return;

          const msg = await Message.findByIdAndUpdate(
            messageId,
            { status: 'delivered' },
            { new: true }
          );

          if (msg) {
            io.emit('message:status_update', {
              messageId: msg._id || msg.id,
              status: 'delivered'
            });
          }
        } catch (err) {
          console.error(`Error handling message:delivered for ${data.messageId}:`, err.message);
        }
      });

      // 7. Handle Message Read Ack
      socket.on('message:read', async (data) => {
        try {
          const { messageId } = data;
          if (!messageId) return;

          const msg = await Message.findByIdAndUpdate(
            messageId,
            { status: 'read' },
            { new: true }
          );

          if (msg) {
            io.emit('message:status_update', {
              messageId: msg._id || msg.id,
              status: 'read'
            });
          }
        } catch (err) {
          console.error(`Error handling message:read for ${data.messageId}:`, err.message);
        }
      });

      // 8. Handle Disconnect
      socket.on('disconnect', async () => {
        console.log(`🔌 Socket disconnected: ${username} (Socket ID: ${socket.id})`);
        try {
          const sockets = activeUsers.get(username);
          if (sockets) {
            sockets.delete(socket.id);
            if (sockets.size === 0) {
              activeUsers.delete(username);
              // Update user to offline
              await User.findOneAndUpdate(
                { username },
                { status: 'offline', lastActive: new Date() }
              );
              // Broadcast user offline
              socket.broadcast.emit('user:offline', { username });
              console.log(`🔴 User offline: ${username}`);
            }
          }
        } catch (err) {
          console.error('Error during socket disconnect cleanup:', err.message);
        }
      });

    } catch (connectionErr) {
      console.error('Error inside socket connection main block:', connectionErr.message);
      sendSocketError('Connection setup failed');
      socket.disconnect(true);
    }
  });
};

module.exports = {
  initChatSocket,
  activeUsers
};
