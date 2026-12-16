const crypto = require('crypto');

const COOKIE_NAME = 'kyc_officer';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
let sessionSecret = process.env.OFFICER_SESSION_SECRET || null;

function initializeOfficerSessionSecret() {
  if (!sessionSecret) {
    sessionSecret = crypto.randomBytes(32).toString('hex');
    console.warn('OFFICER_SESSION_SECRET is unset. Officer sign-in sessions will reset when the server restarts.');
  }
}

function safeEqual(receivedValue, configuredValue) {
  const received = Buffer.from(receivedValue);
  const configured = Buffer.from(configuredValue);
  const length = Math.max(received.length, configured.length, 1);
  const receivedPadded = Buffer.alloc(length);
  const configuredPadded = Buffer.alloc(length);
  received.copy(receivedPadded);
  configured.copy(configuredPadded);
  return crypto.timingSafeEqual(receivedPadded, configuredPadded) && received.length === configured.length;
}

function hasOfficerCredentials() {
  return Boolean(process.env.DASHBOARD_USER && process.env.DASHBOARD_PASS);
}

function credentialsMatch(username, password) {
  if (!hasOfficerCredentials() || typeof username !== 'string' || typeof password !== 'string') return false;
  const usernameMatches = safeEqual(username, process.env.DASHBOARD_USER);
  const passwordMatches = safeEqual(password, process.env.DASHBOARD_PASS);
  return usernameMatches && passwordMatches;
}

function signOfficerSession(username) {
  initializeOfficerSessionSecret();
  const payload = Buffer.from(JSON.stringify({
    username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    nonce: crypto.randomBytes(16).toString('hex')
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyOfficerSession(token) {
  try {
    if (!token || typeof token !== 'string' || token.length > 2048) return false;
    const parts = token.split('.');
    if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return false;
    initializeOfficerSessionSecret();
    const expected = crypto.createHmac('sha256', sessionSecret).update(parts[0]).digest();
    const received = Buffer.from(parts[1], 'base64url');
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return false;
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    return hasOfficerCredentials() && payload.username === process.env.DASHBOARD_USER &&
      Number.isFinite(payload.exp) && payload.exp > Math.floor(Date.now() / 1000) &&
      typeof payload.nonce === 'string' && /^[a-f0-9]{32}$/.test(payload.nonce);
  } catch (_error) {
    return false;
  }
}

function readOfficerCookie(cookieHeader) {
  try {
    if (typeof cookieHeader !== 'string') return '';
    const item = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
    return item ? decodeURIComponent(item.slice(COOKIE_NAME.length + 1)) : '';
  } catch (_error) {
    return '';
  }
}

function isSecureCookie() {
  try {
    return new URL(process.env.PUBLIC_BASE_URL || 'http://localhost').protocol === 'https:';
  } catch (_error) {
    return false;
  }
}

function officerCookieOptions(clear = false) {
  const options = { httpOnly: true, sameSite: 'strict', secure: isSecureCookie(), path: '/' };
  if (!clear) options.maxAge = SESSION_TTL_SECONDS * 1000;
  return options;
}

module.exports = {
  COOKIE_NAME,
  SESSION_TTL_SECONDS,
  initializeOfficerSessionSecret,
  credentialsMatch,
  signOfficerSession,
  verifyOfficerSession,
  readOfficerCookie,
  officerCookieOptions
};
