const jwt = require('jsonwebtoken');
const config = require('../config');

const signAccess = (user) =>
  jwt.sign({ id: user.id, role: user.role }, config.jwtAccessSecret, { expiresIn: config.accessTtl });

const signRefresh = (user) =>
  jwt.sign({ id: user.id }, config.jwtRefreshSecret, { expiresIn: config.refreshTtl });

const verifyAccess = (token) => jwt.verify(token, config.jwtAccessSecret);
const verifyRefresh = (token) => jwt.verify(token, config.jwtRefreshSecret);

// Proof that an email passed the sign-up code check. Signed with a derived
// secret so it can never be accepted as an access token (or vice versa).
const signupSecret = () => `${config.jwtAccessSecret}:signup`;
const signSignup = (email) =>
  jwt.sign({ email, purpose: 'signup' }, signupSecret(), { expiresIn: config.otp.signupTtl });
const verifySignup = (token) => {
  const payload = jwt.verify(token, signupSecret());
  if (payload.purpose !== 'signup' || typeof payload.email !== 'string') throw new Error('Bad token');
  return payload;
};

module.exports = { signAccess, signRefresh, verifyAccess, verifyRefresh, signSignup, verifySignup };
