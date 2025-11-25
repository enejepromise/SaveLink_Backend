const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { verifyToken } = require('../middleware/auth');

// All message routes require authentication
router.use(verifyToken);

// Send a new message
router.post('/', messageController.sendMessage);

// Get all messages for a specific incident
router.get('/incident/:incident_id', messageController.getIncidentMessages);

module.exports = router;