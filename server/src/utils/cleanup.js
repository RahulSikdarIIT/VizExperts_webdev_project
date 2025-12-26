// server/src/utils/cleanup.js
const fs = require('fs/promises');
const path = require('path');
const { pool } = require('../config/db');
const { UPLOADS_DIR } = require('./fileHandler');

const STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 Hours

async function cleanupOrphanedUploads() {
    console.log('🧹 Running cleanup task...');
    
    try {
        // 1. Find uploads in DB that are old and NOT completed
        // (PostgreSQL/MySQL syntax might vary slightly, this is standard SQL)
        const [rows] = await pool.execute(`
            SELECT id, filename FROM uploads 
            WHERE status != 'COMPLETED' 
            AND created_at < NOW() - INTERVAL 1 DAY
        `);

        if (rows.length === 0) {
            console.log('✨ No stale uploads found.');
            return;
        }

        console.log(`Found ${rows.length} stale uploads. Deleting...`);

        for (const row of rows) {
            const filePath = path.join(UPLOADS_DIR, row.id);
            
            // A. Remove File
            try {
                await fs.unlink(filePath);
                console.log(`   - Deleted file: ${row.id}`);
            } catch (err) {
                // Ignore error if file doesn't exist
                if (err.code !== 'ENOENT') console.error(`   - Failed to delete file ${row.id}`, err.message);
            }

            // B. Remove DB Entry (Cascade will handle chunks)
            await pool.execute('DELETE FROM uploads WHERE id = ?', [row.id]);
        }
        
        console.log('🧹 Cleanup finished.');

    } catch (error) {
        console.error('❌ Cleanup failed:', error);
    }
}

module.exports = { cleanupOrphanedUploads };