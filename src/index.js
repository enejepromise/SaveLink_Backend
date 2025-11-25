const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Import routes
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');
const incidentRoutes = require('./routes/incidents');
const messageRoutes = require('./routes/messages');
const feedbackRoutes = require('./routes/feedback');
const testRoutes = require('./routes/test');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/test', testRoutes);

// Root route - API information
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'SafeLink Nigeria API',
    version: '1.0.0',
    description: 'Backend API for SafeLink Nigeria emergency response platform',
    endpoints: {
      auth: '/api/auth',
      profiles: '/api/profiles',
      incidents: '/api/incidents',
      messages: '/api/messages',
      feedback: '/api/feedback',
      health: '/health'
    },
    documentation: 'See README.md for detailed API documentation'
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Server is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`SafeLink Nigeria API is now running on http://localhost:${PORT}`);
});