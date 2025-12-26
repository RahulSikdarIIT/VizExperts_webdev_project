// client/src/api/api.js
import axios from 'axios';

// Create an axios instance with a base URL
// The proxy in vite.config.js forwards '/upload' to 'http://localhost:3000/upload'
const api = axios.create({
    baseURL: '/upload',
    headers: {
        'Content-Type': 'application/json',
    },
});

export const initUpload = (filename, totalSize, totalChunks) => {
    return api.post('/init', { filename, totalSize, totalChunks });
};

export const uploadChunk = (formData, onProgress) => {
    return api.post('/chunk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: onProgress // Allows us to track progress of individual chunks
    });
};

export const finalizeUpload = (uploadId) => {
    return api.post('/finalize', { uploadId });
};