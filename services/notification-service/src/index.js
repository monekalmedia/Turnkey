const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4003;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Health check endpoints
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', service: 'notification-service' });
});

app.get('/ready', (req, res) => {
  res.status(200).json({ status: 'ready', service: 'notification-service' });
});

// Notification routes
app.post('/api/notifications/email', (req, res) => {
  const { to, subject, body } = req.body;
  
  console.log(`📧 Sending email to ${to}: ${subject}`);
  
  res.status(200).json({
    message: 'Email sent successfully',
    notificationId: 'email-123',
    status: 'sent'
  });
});

app.post('/api/notifications/sms', (req, res) => {
  const { to, message } = req.body;
  
  console.log(`📱 Sending SMS to ${to}: ${message}`);
  
  res.status(200).json({
    message: 'SMS sent successfully',
    notificationId: 'sms-123',
    status: 'sent'
  });
});

app.get('/api/notifications/history', (req, res) => {
  res.status(200).json({
    notifications: [
      {
        id: 'email-123',
        type: 'email',
        to: 'user@example.com',
        subject: 'Welcome to Turnkey Platform',
        status: 'sent',
        sentAt: new Date().toISOString()
      },
      {
        id: 'sms-123',
        type: 'sms',
        to: '+1234567890',
        message: 'Your verification code is 123456',
        status: 'sent',
        sentAt: new Date().toISOString()
      }
    ]
  });
});

app.listen(PORT, () => {
  console.log(`📧 Notification service running on port ${PORT}`);
});
