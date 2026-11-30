const http = require('http');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
const config = require('./config');
const routes = require('./routes');
const { errorHandler } = require('./middleware/error');
const { initSocket } = require('./socket');

const app = express();
// Hosts like Render put one proxy in front of the app; trust it so rate
// limiting sees real client IPs.
if (config.isProd) app.set('trust proxy', 1);
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// Rate limiting on auth endpoints (brute-force protection).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/auth', authLimiter);

app.use('/api', routes);
app.use(errorHandler);

// Socket.io attached to the same HTTP server; real-time branch off Express.
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: config.clientOrigin, credentials: true } });
initSocket(io);

server.listen(config.port, () => {
  console.log(`RallyPoint API listening on http://localhost:${config.port}`);
});
