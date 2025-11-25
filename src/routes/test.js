const express = require('express');
const router = express.Router();

// Simple test endpoint that doesn't require database access
router.post('/register', (req, res) => {
  try {
    const { email, password, phone_number, full_name, user_role } = req.body;
    
    // Validate required fields
    if (!email || !password || !phone_number || !full_name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Return a success response without actually creating the user
    res.status(200).json({ 
      message: 'Test endpoint successful',
      receivedData: {
        email,
        phone_number,
        full_name,
        user_role
      }
    });
  } catch (error) {
    console.error('Test endpoint error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;