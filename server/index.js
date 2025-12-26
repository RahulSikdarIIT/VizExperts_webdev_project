// server/index.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { testConnection } = require('./src/config/db');
const uploadRoutes = require('./src/routes/uploadRoutes'); // Import routes

const app = express();
const PORT = process.env.PORT || 3000;

// ... imports
const { cleanupOrphanedUploads } = require('./src/utils/cleanup'); // <--- Import

// ... inside app.listen
app.listen(PORT, async () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    await testConnection();
    
    // Run cleanup on startup
    await cleanupOrphanedUploads(); // <--- Run
});

// 1. Middleware (MUST come first)
app.use(cors());
app.use(express.json()); // <--- This enables reading JSON bodies

// 2. Health Check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Server is running' });
});

// 3. Mount Routes (MUST come after express.json)
app.use('/upload', uploadRoutes);

// 4. Start Server
app.listen(PORT, async () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    await testConnection();
});