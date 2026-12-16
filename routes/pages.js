const express = require('express');
const { requireOfficer, validateRoomId } = require('../middleware');
const pageController = require('../controllers/pages');

const router = express.Router();

router.route('/')
  .get(requireOfficer, pageController.verifier);
router.route('/join/:token')
  .get(pageController.join);
router.route('/room/:roomId')
  .get(requireOfficer, validateRoomId, pageController.room);

module.exports = router;
