// server/src/config/db.js
require('dotenv').config();
const mysql = require('mysql2/promise');

// Create the connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_user, // Note: mysql2 might expect 'user' not 'DB_USER' depending on strictness, usually handled by variable
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Helper function to test connection
async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('✅ Database connected successfully to port ' + process.env.DB_PORT);
        connection.release();
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        // If DB fails, the server is useless, so we exit
        process.exit(1); 
    }
}

module.exports = { pool, testConnection };