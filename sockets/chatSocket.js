const jwt = require('jsonwebtoken');
const appEvents = require('../events/appEvents');
const { getCookieValue } = require('../middleware/authMiddleware');

function attachSocketUser(socket, next) {
  const authToken = socket.handshake.auth && socket.handshake.auth.token;
  const cookieToken = getCookieValue(socket.handshake.headers.cookie, 'token');
  const token = authToken || cookieToken;

  if (!token) {
    return next();
  }

  try {
    socket.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return next(new Error('Invalid authentication token'));
  }
}

function initChatSocket(io) {
  io.use(attachSocketUser);

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('joinRoom', (payload = 'general') => {
      const roomName = typeof payload === 'string' ? payload : payload && payload.room;
      const room = (roomName && String(roomName).trim()) || 'general';
      socket.join(room);
      console.log(`${socket.id} joined room ${room}`);

      socket.to(room).emit('systemMessage', {
        room,
        message: `${socket.user ? socket.user.username : socket.id} joined room ${room}`,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('leaveRoom', (payload = 'general') => {
      const roomName = typeof payload === 'string' ? payload : payload && payload.room;
      const room = (roomName && String(roomName).trim()) || 'general';
      socket.leave(room);
      console.log(`${socket.id} left room ${room}`);
    });

    socket.on('chatMessage', (payload = {}) => {
      const rawMessage = typeof payload === 'string' ? payload : payload && payload.message;
      if (
        typeof rawMessage !== 'string' ||
        !rawMessage.trim() ||
        rawMessage.trim().length > 1000
      ) {
        return socket.emit('chatError', {
          message: 'Invalid message'
        });
      }

      const room = (payload && payload.room && String(payload.room).trim()) || 'general';
      const sender =
        (socket.user && socket.user.username) ||
        (payload && (payload.sender || payload.username) && String(payload.sender || payload.username).trim()) ||
        socket.id;
      const message = rawMessage.trim();

      console.log(`[${room}] ${sender}: ${message}`);

      const chatPayload = {
        room,
        sender,
        message,
        timestamp: new Date().toISOString()
      };

      io.to(room).emit('chatMessage', chatPayload);
      appEvents.emit('chat:message', chatPayload);
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
    });
  });
}

module.exports = initChatSocket;
