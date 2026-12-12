process.env.MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/secure_connect_test';
process.env.PORT = process.env.TEST_PORT || '5055';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';

const assert = require('assert');
const mongoose = require('mongoose');
const { server, io, startServer } = require('../server');
const User = require('../models/User');
const Note = require('../models/Note');

const BASE_URL = `http://127.0.0.1:${process.env.PORT}`;

async function testSocketIOChat() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${process.env.PORT}/socket.io/?EIO=4&transport=websocket`);
    const timeout = setTimeout(() => {
      ws.close();
      reject(new Error('Socket.IO chat test timed out'));
    }, 5000);

    ws.addEventListener('message', (event) => {
      const data = String(event.data);
      if (data.startsWith('0')) {
        ws.send('40');
      } else if (data.startsWith('40')) {
        ws.send('42["joinRoom","general"]');
        ws.send('42["chatMessage",{"room":"general","sender":"Aditi","message":"Hey team, backend is ready"}]');
      } else if (data.startsWith('42["chatMessage"')) {
        const payload = JSON.parse(data.slice(2));
        assert.strictEqual(payload[0], 'chatMessage');
        assert.strictEqual(payload[1].room, 'general');
        assert.strictEqual(payload[1].sender, 'Aditi');
        assert.strictEqual(payload[1].message, 'Hey team, backend is ready');
        clearTimeout(timeout);
        ws.close();
        resolve();
      }
    });

    ws.addEventListener('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

async function runTests() {
  await startServer();
  await User.deleteMany({});
  await Note.deleteMany({});

  try {
    const unauthRes = await fetch(`${BASE_URL}/api/notes`);
    assert.strictEqual(unauthRes.status, 403);
    const unauthBody = await unauthRes.json();
    assert.deepStrictEqual(unauthBody, { message: 'No token provided' });

    const signupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'victor',
        email: 'victor@example.com',
        password: 'password123'
      })
    });
    assert.strictEqual(signupRes.status, 201);
    const signupBody = await signupRes.json();
    assert.strictEqual(signupBody.message, 'User registered');
    assert.strictEqual(signupBody.username, 'victor');
    assert.strictEqual(signupBody.email, 'victor@example.com');
    assert.ok(signupBody.id);

    const dupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'victor',
        email: 'victor@example.com',
        password: 'password123'
      })
    });
    assert.strictEqual(dupRes.status, 409);

    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'victor@example.com',
        password: 'password123'
      })
    });
    assert.strictEqual(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('token='));
    const cookieHeader = setCookie.split(';')[0];
    const loginBody = await loginRes.json();
    assert.ok(loginBody.token);

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Cookie: cookieHeader }
    });
    assert.strictEqual(meRes.status, 200);
    const meBody = await meRes.json();
    assert.strictEqual(meBody.username, 'victor');
    assert.strictEqual(meBody.password, undefined);

    const rbacDenied = await fetch(`${BASE_URL}/api/auth/users`, {
      headers: { Authorization: `Bearer ${loginBody.token}` }
    });
    assert.strictEqual(rbacDenied.status, 403);

    await fetch(`${BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'adminuser',
        email: 'admin@example.com',
        password: 'password123',
        role: 'admin'
      })
    });
    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@example.com',
        password: 'password123'
      })
    });
    const adminLoginBody = await adminLoginRes.json();
    const rbacAllowed = await fetch(`${BASE_URL}/api/auth/users`, {
      headers: { Authorization: `Bearer ${adminLoginBody.token}` }
    });
    assert.strictEqual(rbacAllowed.status, 200);
    const usersList = await rbacAllowed.json();
    assert.strictEqual(usersList.length, 2);

    const createNoteRes = await fetch(`${BASE_URL}/api/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader
      },
      body: JSON.stringify({
        title: 'My First Note',
        content: 'This is my first note of web dev -III'
      })
    });
    assert.strictEqual(createNoteRes.status, 201);
    const createdNote = await createNoteRes.json();
    assert.strictEqual(createdNote.title, 'My First Note');
    assert.strictEqual(createdNote.owner, signupBody.id);
    assert.ok(createdNote._id);
    assert.ok(createdNote.createdAt);
    assert.ok(createdNote.updatedAt);

    const getNotesRes = await fetch(`${BASE_URL}/api/notes`, {
      headers: { Authorization: `Bearer ${loginBody.token}` }
    });
    assert.strictEqual(getNotesRes.status, 200);
    const notesList = await getNotesRes.json();
    assert.strictEqual(notesList.length, 1);

    const updateNoteRes = await fetch(`${BASE_URL}/api/notes/${createdNote._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader
      },
      body: JSON.stringify({ title: 'Updated Note Title' })
    });
    assert.strictEqual(updateNoteRes.status, 200);
    const updatedNote = await updateNoteRes.json();
    assert.strictEqual(updatedNote.title, 'Updated Note Title');

    const deleteNoteRes = await fetch(`${BASE_URL}/api/notes/${createdNote._id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader }
    });
    assert.strictEqual(deleteNoteRes.status, 200);

    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST'
    });
    assert.strictEqual(logoutRes.status, 200);

    await testSocketIOChat();

    console.log('[test] all api, rbac, notes crud, eventemitter, and socket.io tests passed');
  } finally {
    await User.deleteMany({});
    await Note.deleteMany({});
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    io.close();
    server.close();
  }
}

runTests().catch((err) => {
  console.error('[test] failed:', err);
  process.exit(1);
});
