// server/src/utils/fileHandler.js
const fs = require('fs/promises');
const path = require('path');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');

async function ensureUploadsDir() {
    try {
        await fs.access(UPLOADS_DIR);
    } catch {
        await fs.mkdir(UPLOADS_DIR, { recursive: true });
    }
}

// Create a file of a specific size (filled with zeros/sparse)
async function initializeFile(fileId, totalSize) {
    await ensureUploadsDir();
    const filePath = path.join(UPLOADS_DIR, fileId);
    
    // Open file for writing (creates it)
    const fileHandle = await fs.open(filePath, 'w');
    
    try {
        // "ftruncate" extends the file to the total size immediately.
        // This effectively reserves the space on disk.
        await fileHandle.truncate(totalSize);
    } finally {
        await fileHandle.close();
    }
    
    return filePath;
}

// Add to server/src/utils/fileHandler.js

async function writeChunk(fileId, buffer, offset) {
    const filePath = path.join(UPLOADS_DIR, fileId);
    
    // r+ means "Open for reading and writing". The file MUST exist (which we did in init).
    const fileHandle = await fs.open(filePath, 'r+');
    
    try {
        // write(buffer, bufferOffset, length, filePosition)
        await fileHandle.write(buffer, 0, buffer.length, offset);
    } finally {
        await fileHandle.close();
    }
}

// Add 'writeChunk' to module.exports
module.exports = { initializeFile, writeChunk, UPLOADS_DIR };