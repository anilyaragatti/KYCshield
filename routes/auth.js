const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { requireOfficer } = require('../middleware');
const authController = require('../controllers/auth');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.'
});

router.route('/login')
  .get(authController.loginPage)
  .post(loginLimiter, authController.login);
router.route('/logout')
  .post(requireOfficer, authController.logout);

module.exports = router;
