const express = require('express');
const { requireOfficer, validateRoomId } = require('../middleware');
const wrapAsync = require('../utils/wrapAsync');
const dashboardController = require('../controllers/dashboard');

const router = express.Router();

router.route('/dashboard')
  .get(requireOfficer, wrapAsync(dashboardController.dashboardPage));
router.route('/dashboard/sessions/:roomId')
  .get(requireOfficer, validateRoomId, wrapAsync(dashboardController.sessionPage));
router.route('/api/dashboard/stats')
  .get(requireOfficer, wrapAsync(dashboardController.stats));
router.route('/api/dashboard/sessions')
  .get(requireOfficer, wrapAsync(dashboardController.sessions));
router.route('/api/dashboard/sessions/:roomId')
  .get(requireOfficer, validateRoomId, wrapAsync(dashboardController.sessionDetail));
router.route('/api/dashboard/feedback.csv')
  .get(requireOfficer, wrapAsync(dashboardController.feedbackCsv));

module.exports = router;
