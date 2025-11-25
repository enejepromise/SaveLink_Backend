const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');

// Register a new user
router.post('/register', authController.register);

// Login user with email and password
router.post('/login', authController.login);

// Phone OTP login - request
router.post('/phone-login', authController.phoneLogin);

// Phone OTP login - verify
router.post('/verify-otp', authController.verifyOtp);

// Get current user (protected route)
router.get('/me', verifyToken, authController.getCurrentUser);

// Logout user
router.post('/logout', authController.logout);

module.exports = router;