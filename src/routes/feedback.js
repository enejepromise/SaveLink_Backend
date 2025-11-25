const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedbackController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

// All feedback routes require authentication
router.use(verifyToken);

// Submit feedback for an incident
router.post('/', feedbackController.submitFeedback);

// Get feedback for a specific incident
router.get('/incident/:incident_id', feedbackController.getFeedback);

// Admin only - get all feedback with pagination and filtering
router.get('/', requireAdmin, feedbackController.getAllFeedback);

module.exports = router;