const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4002;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Health check endpoints
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', service: 'user-service' });
});

app.get('/ready', (req, res) => {
  res.status(200).json({ status: 'ready', service: 'user-service' });
});

// User routes
app.get('/api/users/profile', (req, res) => {
  res.status(200).json({
    id: '123',
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    avatar: 'https://via.placeholder.com/150',
    bio: 'Software developer passionate about cloud technologies'
  });
});

app.put('/api/users/profile', (req, res) => {
  const { firstName, lastName, bio } = req.body;
  
  res.status(200).json({
    message: 'Profile updated successfully',
    profile: { firstName, lastName, bio }
  });
});

app.get('/api/users/preferences', (req, res) => {
  res.status(200).json({
    theme: 'light',
    notifications: true,
    language: 'en',
    timezone: 'UTC'
  });
});

app.put('/api/users/preferences', (req, res) => {
  const preferences = req.body;
  
  res.status(200).json({
    message: 'Preferences updated successfully',
    preferences
  });
});

app.listen(PORT, () => {
  console.log(`👤 User service running on port ${PORT}`);
});
