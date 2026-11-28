const jwt = require('jsonwebtoken');
const config = require('../config');

const signAccess = (user) =>
  jwt.sign({ id: user.id, role: user.role }, config.jwtAccessSecret, { expiresIn: config.accessTtl });

const signRefresh = (user) =>
  jwt.sign({ id: user.id }, config.jwtRefreshSecret, { expiresIn: config.refreshTtl });

const verifyAccess = (token) => jwt.verify(token, config.jwtAccessSecret);
const verifyRefresh = (token) => jwt.verify(token, config.jwtRefreshSecret);

module.exports = { signAccess, signRefresh, verifyAccess, verifyRefresh };
