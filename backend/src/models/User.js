const mongoose = require('mongoose');
const { MockUser } = require('./dbClient');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['online', 'offline'],
    default: 'offline'
  },
  lastActive: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

const MongooseUser = mongoose.models.User || mongoose.model('User', userSchema);

// Dynamic proxy to switch between Mongoose model and Mock model at runtime
const UserProxy = new Proxy({}, {
  get(target, prop) {
    const activeModel = process.env.USE_MEMORY_DB === 'true' ? MockUser : MongooseUser;
    const val = activeModel[prop];
    if (typeof val === 'function') {
      return val.bind(activeModel);
    }
    return val;
  },
  construct(target, args) {
    const activeModel = process.env.USE_MEMORY_DB === 'true' ? MockUser : MongooseUser;
    return new activeModel(...args);
  }
});

module.exports = UserProxy;
