// In-memory Database Fallback Client
const uuid = () => Math.random().toString(36).substring(2, 9);

const memoryDb = {
  users: [],    // Array of { _id, username, status, lastActive }
  messages: [] // Array of { _id, sender, content, timestamp, status }
};

class MockQuery {
  constructor(data) {
    this.data = data;
  }

  sort(sortObj) {
    const key = Object.keys(sortObj)[0];
    const order = sortObj[key];
    this.data.sort((a, b) => {
      const valA = a[key] instanceof Date ? a[key].getTime() : a[key];
      const valB = b[key] instanceof Date ? b[key].getTime() : b[key];
      if (valA < valB) return order === -1 ? 1 : -1;
      if (valA > valB) return order === -1 ? -1 : 1;
      return 0;
    });
    return this;
  }

  limit(lim) {
    this.data = this.data.slice(0, lim);
    return this;
  }

  then(onfulfilled, onrejected) {
    return Promise.resolve(this.data).then(onfulfilled, onrejected);
  }
}

class MockUser {
  static async findOne(query) {
    return memoryDb.users.find(u => u.username === query.username) || null;
  }

  static async find(query = {}) {
    let result = [...memoryDb.users];
    if (query.status) {
      result = result.filter(u => u.status === query.status);
    }
    return result;
  }

  static async findOneAndUpdate(query, update, options = {}) {
    let user = memoryDb.users.find(u => u.username === query.username);
    const updateData = update.$set || update;
    
    if (!user) {
      if (options.upsert) {
        user = {
          _id: uuid(),
          username: query.username,
          status: 'offline',
          lastActive: new Date(),
          ...updateData
        };
        memoryDb.users.push(user);
      } else {
        return null;
      }
    } else {
      Object.assign(user, updateData);
    }
    return user;
  }
}

class MockMessage {
  constructor(data) {
    Object.assign(this, {
      _id: uuid(),
      timestamp: new Date(),
      status: 'sent',
      ...data
    });
  }

  async save() {
    const index = memoryDb.messages.findIndex(m => m._id === this._id);
    if (index >= 0) {
      memoryDb.messages[index] = this;
    } else {
      memoryDb.messages.push(this);
    }
    return this;
  }

  static async create(data) {
    const msg = new MockMessage(data);
    await msg.save();
    return msg;
  }

  static find(query = {}) {
    let result = [...memoryDb.messages];
    if (query.timestamp && query.timestamp.$lt) {
      const ltDate = new Date(query.timestamp.$lt);
      result = result.filter(m => new Date(m.timestamp) < ltDate);
    }
    return new MockQuery(result);
  }

  static async findByIdAndUpdate(id, update, options = {}) {
    const msg = memoryDb.messages.find(m => m._id === id);
    if (!msg) return null;
    const updateData = update.$set || update;
    Object.assign(msg, updateData);
    return msg;
  }

  static async updateMany(query, update) {
    let count = 0;
    const updateData = update.$set || update;
    memoryDb.messages.forEach(m => {
      let matches = true;
      for (let k in query) {
        if (m[k] !== query[k]) matches = false;
      }
      if (matches) {
        Object.assign(m, updateData);
        count++;
      }
    });
    return { modifiedCount: count };
  }
}

module.exports = {
  MockUser,
  MockMessage,
  memoryDb // Exposed for test scripts if needed
};
