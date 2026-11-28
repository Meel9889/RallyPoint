const jwt = require('jsonwebtoken');
const config = require('./config');

let io = null;

function initSocket(serverIo) {
  io = serverIo;

  // Authenticate socket connections with the same JWT access token.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('unauthorized'));
      socket.user = jwt.verify(token, config.jwtAccessSecret);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    // Global discovery feed room - used to invalidate cached match lists.
    socket.join('feed');

    // Per-match rooms - the client watches a match detail page.
    socket.on('match:watch', (matchId) => socket.join(`match:${matchId}`));
    socket.on('match:unwatch', (matchId) => socket.leave(`match:${matchId}`));
  });
}

// Push a match change to everyone watching the match or browsing the feed.
function emitMatchUpdate(matchId, payload) {
  if (!io) return;
  io.to(`match:${matchId}`).to('feed').emit('match:updated', { matchId, ...payload });
}

module.exports = { initSocket, emitMatchUpdate };
