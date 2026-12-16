const {
  COOKIE_NAME,
  credentialsMatch,
  signOfficerSession,
  verifyOfficerSession,
  readOfficerCookie,
  officerCookieOptions
} = require('../utils/officerSession');

function safeNextPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  return value;
}

function renderLogin(res, { statusCode = 200, nextPath = '/', error = '', loggedOut = false } = {}) {
  return res.status(statusCode).render('login', {
    title: 'Officer sign in', nextPath, error,
    setupRequired: !process.env.DASHBOARD_USER || !process.env.DASHBOARD_PASS,
    loggedOut
  });
}

function loginPage(req, res) {
  res.set('Cache-Control', 'no-store');
  if (verifyOfficerSession(readOfficerCookie(req.headers.cookie))) return res.redirect(safeNextPath(req.query.next));
  return renderLogin(res, { nextPath: safeNextPath(req.query.next), loggedOut: req.query.loggedOut === '1' });
}

function login(req, res) {
  const nextPath = safeNextPath(req.body?.next);
  if (!process.env.DASHBOARD_USER || !process.env.DASHBOARD_PASS) {
    return renderLogin(res, { statusCode: 503, nextPath, error: 'Officer access is not configured. Add DASHBOARD_USER and DASHBOARD_PASS to the root .env file, then restart KYCShield.' });
  }
  const username = typeof req.body?.username === 'string' ? req.body.username.slice(0, 256) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 1024) : '';
  if (!credentialsMatch(username, password)) {
    return renderLogin(res, { statusCode: 401, nextPath, error: 'The username or password is incorrect.' });
  }
  try {
    res.cookie(COOKIE_NAME, signOfficerSession(username), officerCookieOptions());
    return res.redirect(nextPath);
  } catch (_error) {
    return renderLogin(res, { statusCode: 500, nextPath, error: 'Could not start your officer session. Please try again.' });
  }
}

function logout(_req, res) {
  res.clearCookie(COOKIE_NAME, officerCookieOptions(true));
  return res.redirect('/login?loggedOut=1');
}

module.exports = { loginPage, login, logout, safeNextPath, renderLogin };
