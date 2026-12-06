require('dotenv').config({ quiet: true });
const express = require('express');
const mongoose = require('mongoose');
const path = require('node:path');
const connectDB = require('./config/database');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// BODY PARSER MIDDLEWARE
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

// API HEALTH ROUTE
app.get('/api', (req, res) => {
  res.json({ message: 'Student Management API is running' });
});

// AUTH ROUTES
app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);

// STUDENT ROUTES
app.use('/api/students', studentRoutes);
app.use('/students', studentRoutes);

// TEACHER ROUTES (Teacher role only)
app.use('/api/teachers', teacherRoutes);
app.use('/teachers', teacherRoutes);

// FRONTEND STATIC ASSETS
app.use(express.static(path.join(__dirname, 'public')));

// INVALID ROUTE HANDLER (404)
app.use((req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

// CENTRALIZED ERROR HANDLER
app.use(errorHandler);

// START SERVER AFTER DATABASE CONNECTION
const startServer = async () => {
  try {
    await connectDB();
    const PORT = process.env.PORT || 3000;
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}. Open http://localhost:${PORT}`);
    });

    server.on('error', async error => {
      console.error('Unable to start server:', error.message);
      await mongoose.disconnect();
      process.exitCode = 1;
    });

    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      }));
    }
  } catch (error) {
    console.error('Unable to start application:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
};

if (require.main === module) startServer();

module.exports = app;
