const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();

const { connectDB } = require('./config/db');
const requestLogger = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const messageRoutes = require('./routes/messageRoutes');
const { initChatSocket } = require('./sockets/chatSocket');

const app = express();
const server = http.createServer(app);

// CORS configuration for Express & Socket.io
const corsOptions = {
  origin: '*', // Allow all origins for dev flexibility, especially Expo Go network configurations
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(requestLogger);

const PORT = process.env.PORT || 5000;

async function startServer() {
  // Connect to Database (falls back to memory DB internally on failure)
  await connectDB();

  // Create Socket.io server
  const io = new Server(server, {
    cors: corsOptions
  });

  // Bind Socket.io instance to app configuration
  app.set('io', io);

  // Initialize Socket handlers
  initChatSocket(io);

  // Register REST routes
  app.use('/api/auth', authRoutes);
  app.use('/api/messages', messageRoutes);

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', time: new Date() });
  });

  // Centralized Error-handling middleware
  app.use(errorHandler);

  server.listen(PORT, () => {
    console.log(`🚀 Chat server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
