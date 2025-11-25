const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { verifyToken } = require('../middleware/auth');

// Get nearby security personnel (public route)
router.get('/nearby', profileController.getNearbyPersonnel);

// Get user profile by ID
router.get('/:id', profileController.getProfile);

// Protected routes - require authentication
router.use(verifyToken);

// Update user profile
router.put('/:id', profileController.updateProfile);

// Update security personnel location
router.put('/:id/location', profileController.updateLocation);

module.exports = router;