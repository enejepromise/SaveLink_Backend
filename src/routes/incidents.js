const express = require('express');
const router = express.Router();
const incidentController = require('../controllers/incidentController');
const { verifyToken, requireSecurity } = require('../middleware/auth');

// Public routes - no authentication required
router.get('/', incidentController.getIncidents);
router.get('/nearby', incidentController.getNearbyIncidents);
router.get('/:id', incidentController.getIncidentById);

// Protected routes - require authentication
router.use(verifyToken);

// Routes for all authenticated users
router.post('/', incidentController.reportIncident);
router.get('/user/me', incidentController.getUserIncidents);

// Routes that require security personnel role
router.put('/:id/status', requireSecurity, incidentController.updateIncidentStatus);

module.exports = router;