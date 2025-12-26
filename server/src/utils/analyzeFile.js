// server/src/utils/analyzeFile.js
const fs = require('fs');
const crypto = require('crypto');
const yauzl = require('yauzl');

// 1. Calculate SHA-256 Hash of the file
function calculateHash(filePath) {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);
        
        stream.on('data', (data) => hash.update(data));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', (err) => reject(err));
    });
}

// 2. Peek inside ZIP to list filenames (Header-only read)
function peekZipContent(filePath) {
    return new Promise((resolve, reject) => {
        const filenames = [];
        
        yauzl.open(filePath, { lazyEntries: true }, (err, zipfile) => {
            if (err) return reject(err); // Not a valid zip or read error
            
            zipfile.readEntry();
            
            zipfile.on('entry', (entry) => {
                // Store filename (handling directory paths if needed)
                filenames.push(entry.fileName);
                
                // Continue reading next entry
                zipfile.readEntry();
            });
            
            zipfile.on('end', () => resolve(filenames.slice(0, 10))); // Return top 10 files only
            zipfile.on('error', (err) => reject(err));
        });
    });
}

module.exports = { calculateHash, peekZipContent };