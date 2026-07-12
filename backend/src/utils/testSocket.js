const io = require('socket.io-client');
const axios = require('axios');

const BACKEND_URL = 'http://localhost:5000';

async function runTest() {
  console.log('🧪 Starting local integration test...');

  try {
    // 1. Test Login REST API for User A
    console.log('Logging in User A (Alice)...');
    const loginARes = await axios.post(`${BACKEND_URL}/api/auth/login`, { username: 'Alice' });
    const tokenA = loginARes.data.token;
    console.log('Alice logged in successfully. Token:', tokenA.substring(0, 15) + '...');

    // 2. Test Login REST API for User B
    console.log('Logging in User B (Bob)...');
    const loginBRes = await axios.post(`${BACKEND_URL}/api/auth/login`, { username: 'Bob' });
    const tokenB = loginBRes.data.token;
    console.log('Bob logged in successfully. Token:', tokenB.substring(0, 15) + '...');

    // 3. Connect Alice via Socket
    console.log('Connecting Alice via Socket...');
    const socketA = io(BACKEND_URL, {
      auth: { token: tokenA }
    });

    // 4. Connect Bob via Socket
    console.log('Connecting Bob via Socket...');
    const socketB = io(BACKEND_URL, {
      auth: { token: tokenB }
    });

    socketA.on('connect', () => {
      console.log('✅ Alice connected to Socket server.');
    });

    socketB.on('connect', () => {
      console.log('✅ Bob connected to Socket server.');
    });

    // Listen for new messages on Bob's side
    socketB.on('message:new', (msg) => {
      console.log(`📩 Bob received message: [${msg.sender}]: ${msg.content} (Status: ${msg.status})`);
      
      // Simulate Bob's client acknowledging receipt of the message
      console.log('Bob sending delivery acknowledgement...');
      socketB.emit('message:delivered', { messageId: msg._id });
    });

    // Listen for message status updates
    socketA.on('message:status_update', (data) => {
      console.log(`🔄 Alice received status update: Message ${data.messageId} is now ${data.status}`);
    });

    socketB.on('message:status_update', (data) => {
      console.log(`🔄 Bob received status update: Message ${data.messageId} is now ${data.status}`);
    });

    // Listen for typing events
    socketB.on('typing:start', (data) => {
      console.log(`✍️ Bob saw typing indicator: ${data.username} is typing...`);
    });

    socketB.on('typing:stop', (data) => {
      console.log(`✍️ Bob saw typing indicator: ${data.username} stopped typing.`);
    });

    // Wait for sockets to connect
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 5. Alice starts typing
    console.log('\n--- Test Typing Indicator ---');
    socketA.emit('typing:start');
    await new Promise(resolve => setTimeout(resolve, 800));

    // 6. Alice sends message via REST API
    console.log('\n--- Test Sending Message via REST ---');
    const sendRes = await axios.post(
      `${BACKEND_URL}/api/messages`,
      { content: 'Hello Bob! How are you?' },
      { headers: { Authorization: `Bearer ${tokenA}` } }
    );
    const msgId = sendRes.data.message._id;
    console.log(`Message saved on database with ID: ${msgId}`);

    // Alice stops typing
    socketA.emit('typing:stop');

    // Wait for Bob to receive message and emit delivered status
    await new Promise(resolve => setTimeout(resolve, 800));

    // 7. Simulate Bob opening the chat screen (reading the message)
    console.log('\n--- Test Message Read status ---');
    console.log('Bob reading message...');
    socketB.emit('message:read', { messageId: msgId });

    // Wait for status update propagation
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Cleanup connections
    socketA.disconnect();
    socketB.disconnect();
    console.log('\n✅ Integration test completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Integration test failed:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
    process.exit(1);
  }
}

runTest();
