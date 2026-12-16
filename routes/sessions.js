const express = require('express');
const { requireOfficer, validateDecision, validateFeedback, validateRoomId } = require('../middleware');
const wrapAsync = require('../utils/wrapAsync');
const sessionController = require('../controllers/sessions');

const router = express.Router();

router.route('/')
  .get(requireOfficer, wrapAsync(sessionController.index));
router.route('/:roomId/decision')
  .post(requireOfficer, validateRoomId, validateDecision, wrapAsync(sessionController.updateDecision));
router.route('/:roomId/feedback')
  .post(requireOfficer, validateRoomId, validateFeedback, wrapAsync(sessionController.saveFeedback));
router.route('/:roomId/report.pdf')
  .get(requireOfficer, validateRoomId, wrapAsync(sessionController.reportPdf));

module.exports = router;
