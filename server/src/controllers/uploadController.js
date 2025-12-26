// server/src/controllers/uploadController.js
const { v4: uuidv4 } = require('uuid'); // We will need to install this: npm install uuid
const { pool } = require('../config/db');
const { initializeFile } = require('../utils/fileHandler');

exports.initUpload = async (req, res) => {
    // 1. Get metadata from Client
    const { filename, totalSize, totalChunks } = req.body;

    if (!filename || !totalSize || !totalChunks) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        // 2. RESUMABILITY CHECK: Do we already have this file?
        // We check for same filename + size that is NOT completed
        const [existing] = await pool.execute(
            `SELECT id, status FROM uploads 
             WHERE filename = ? AND total_size = ? AND status IN ('UPLOADING', 'PROCESSING')
             ORDER BY created_at DESC LIMIT 1`,
            [filename, totalSize]
        );

        if (existing.length > 0) {
            const uploadId = existing[0].id;
            
            // Fetch list of chunks we already have
            const [chunks] = await pool.execute(
                `SELECT chunk_index FROM chunks WHERE upload_id = ? AND status = 'UPLOADED'`,
                [uploadId]
            );
            
            // Map to a simple array of indices (e.g., [0, 1, 2, 5])
            const uploadedChunks = chunks.map(c => c.chunk_index);

            console.log(`🔄 Resuming upload: ${uploadId} (${uploadedChunks.length} chunks already present)`);
            return res.json({ 
                uploadId, 
                existing: true, 
                uploadedChunks 
            });
        }

        // 3. NEW UPLOAD: Start fresh
        const uploadId = uuidv4();
        console.log(`🆕 Starting new upload: ${uploadId}`);

        // A. Reserve disk space
        await initializeFile(uploadId, totalSize);

        // B. Create DB Entry
        await pool.execute(
            `INSERT INTO uploads (id, filename, total_size, total_chunks) VALUES (?, ?, ?, ?)`,
            [uploadId, filename, totalSize, totalChunks]
        );

        res.json({ 
            uploadId, 
            existing: false, 
            uploadedChunks: [] 
        });

    } catch (error) {
        console.error('Handshake error:', error);
        res.status(500).json({ error: 'Failed to initialize upload' });
    }
};

// Append to server/src/controllers/uploadController.js
const { writeChunk } = require('../utils/fileHandler');
const fs = require('fs'); // Standard fs for streams

exports.uploadChunk = async (req, res) => {
    // We expect headers or query params for metadata since the body is binary/form-data
    const { uploadId, chunkIndex } = req.body; 
    const chunkFile = req.file; // From Multer

    if (!uploadId || chunkIndex === undefined || !chunkFile) {
        return res.status(400).json({ error: 'Missing chunk data' });
    }

    const index = parseInt(chunkIndex);
    // Standard chunk size is 5MB (from assignment), but we calculate offset dynamically
    // The frontend must guarantee consistent chunk sizes (except the last one).
    // For safety, we can ask frontend to send 'offset' explicitly, or calculate:
    const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
    const offset = index * CHUNK_SIZE;

    try {
        // 1. Read the temp file multer created and write to our main file
        // (In a prod env without disk space for temp files, we would use Busboy to stream directly.
        //  For this assignment, Multer is safer/easier to debug).
        const buffer = await fs.promises.readFile(chunkFile.path);
        
        // 2. Write to the specific offset in the Big File
        await writeChunk(uploadId, buffer, offset);

        // 3. Clean up the tiny temp file multer created
        await fs.promises.unlink(chunkFile.path);

        // 4. Update Database (Idempotency Check) [cite: 31]
        // INSERT IGNORE handles "Double-Finalize" or retry duplicates automatically.
        await pool.execute(
            `INSERT IGNORE INTO chunks (upload_id, chunk_index, status) VALUES (?, ?, 'UPLOADED')`,
            [uploadId, index]
        );

        res.json({ message: `Chunk ${index} uploaded` });

    } catch (error) {
        console.error(`Error uploading chunk ${index}:`, error);
        res.status(500).json({ error: 'Chunk upload failed' });
    }
};

// Add to server/src/controllers/uploadController.js
const { calculateHash, peekZipContent } = require('../utils/analyzeFile');
const path = require('path');
const { UPLOADS_DIR } = require('../utils/fileHandler'); // Ensure this is imported

exports.finalizeUpload = async (req, res) => {
    const { uploadId } = req.body;
    
    try {
        // 1. Double-Finalize Check (Bonus Case 1)
        const [upload] = await pool.execute(
            `SELECT * FROM uploads WHERE id = ?`, [uploadId]
        );
        
        if (upload.length === 0) return res.status(404).json({ error: 'Upload not found' });
        if (upload[0].status === 'COMPLETED') {
            return res.json({ message: 'Already completed', hash: upload[0].final_hash });
        }

        // 2. Verify all chunks are present
        const [chunks] = await pool.execute(
            `SELECT COUNT(*) as count FROM chunks WHERE upload_id = ? AND status = 'UPLOADED'`,
            [uploadId]
        );
        
        const expectedChunks = upload[0].total_chunks;
        if (chunks[0].count !== expectedChunks) {
            return res.status(400).json({ 
                error: 'Upload incomplete', 
                received: chunks[0].count, 
                expected: expectedChunks 
            });
        }

        // 3. Mark as PROCESSING to prevent race conditions
        await pool.execute(`UPDATE uploads SET status = 'PROCESSING' WHERE id = ?`, [uploadId]);

        const filePath = path.join(UPLOADS_DIR, uploadId);

        // 4. Heavy Operations (Hash & Peek)
        // Note: For a real 1GB file, this might take 5-10 seconds.
        const fileHash = await calculateHash(filePath);
        
        // Only peek if it is actually a zip extension (or assume it is based on assignment)
        let fileContent = [];
        if (upload[0].filename.endsWith('.zip')) {
            try {
                fileContent = await peekZipContent(filePath);
            } catch (e) {
                console.warn("Could not peek zip (might not be a valid zip yet):", e.message);
            }
        }

        // 5. Update DB
        await pool.execute(
            `UPDATE uploads SET status = 'COMPLETED', final_hash = ? WHERE id = ?`,
            [fileHash, uploadId]
        );

        res.json({ 
            status: 'COMPLETED', 
            hash: fileHash, 
            filesInside: fileContent 
        });

    } catch (error) {
        console.error('Finalize error:', error);
        res.status(500).json({ error: 'Finalization failed' });
    }
};