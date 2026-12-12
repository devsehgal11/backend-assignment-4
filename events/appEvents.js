const EventEmitter = require('events');

class AppEventEmitter extends EventEmitter {}

const appEvents = new AppEventEmitter();

appEvents.on('user:registered', ({ id, username, email, role }) => {
  console.log(`[event] user registered: ${username} (${email}) [role=${role}, id=${id}]`);
});

appEvents.on('user:loggedIn', ({ id, username, role }) => {
  console.log(`[event] user logged in: ${username} [role=${role}, id=${id}]`);
});

appEvents.on('note:created', ({ noteId, ownerId, title }) => {
  console.log(`[event] note created: "${title}" (id=${noteId}) by user ${ownerId}`);
});

appEvents.on('note:updated', ({ noteId, ownerId, title }) => {
  console.log(`[event] note updated: "${title}" (id=${noteId}) by user ${ownerId}`);
});

appEvents.on('note:deleted', ({ noteId, ownerId }) => {
  console.log(`[event] note deleted: (id=${noteId}) by user ${ownerId}`);
});

appEvents.on('chat:message', ({ room, sender, message }) => {
  console.log(`[event] chat message in [${room}] by ${sender}: ${message}`);
});

module.exports = appEvents;
