const mongoose = require('mongoose');
const { MockMessage } = require('./dbClient');

const messageSchema = new mongoose.Schema({
  sender: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'read'],
    default: 'sent'
  }
}, {
  timestamps: true
});

const MongooseMessage = mongoose.models.Message || mongoose.model('Message', messageSchema);

// Dynamic proxy to switch between Mongoose model and Mock model at runtime
const MessageProxy = new Proxy({}, {
  get(target, prop) {
    const activeModel = process.env.USE_MEMORY_DB === 'true' ? MockMessage : MongooseMessage;
    const val = activeModel[prop];
    if (typeof val === 'function') {
      return val.bind(activeModel);
    }
    return val;
  },
  construct(target, args) {
    const activeModel = process.env.USE_MEMORY_DB === 'true' ? MockMessage : MongooseMessage;
    return new activeModel(...args);
  }
});

module.exports = MessageProxy;
