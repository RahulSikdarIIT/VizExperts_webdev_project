// client/src/hooks/useFileUpload.js
import { useState, useRef, useEffect } from 'react';
import { initUpload, uploadChunk, finalizeUpload } from '../api/api';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_CONCURRENT_UPLOADS = 3;   

export const useFileUpload = () => {
    const [file, setFile] = useState(null);
    const [status, setStatus] = useState('IDLE'); 
    const [progress, setProgress] = useState(0);  
    const [chunkMap, setChunkMap] = useState([]); 
    
    // METRICS STATE
    const [metrics, setMetrics] = useState({ speed: 0, eta: 0 }); 
    
    const [finalData, setFinalData] = useState(null); 
    const abortController = useRef(null);

    // REFS FOR INSTANT SPEED CALCULATION
    const lastProgressRef = useRef({ time: 0, bytes: 0 });

    const handleFileSelect = (selectedFile) => {
        setFile(selectedFile);
        setStatus('IDLE');
        setProgress(0);
        setMetrics({ speed: 0, eta: 0 }); 
        setFinalData(null);
        const totalChunks = Math.ceil(selectedFile.size / CHUNK_SIZE);
        setChunkMap(new Array(totalChunks).fill('PENDING'));
    };

    const startUpload = async () => {
        if (!file) return;
        setStatus('UPLOADING');
        abortController.current = new AbortController();

        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        let uploadedBytes = 0; // Tracks TOTAL progress (including old chunks)

        try {
            // A. HANDSHAKE
            const { data: initData } = await initUpload(file.name, file.size, totalChunks);
            const { uploadId, uploadedChunks } = initData;

            // Mark existing chunks
            setChunkMap(prev => prev.map((status, index) => 
                uploadedChunks.includes(index) ? 'UPLOADED' : status
            ));
            
            // Set initial bytes (BUT DON'T count these for speed)
            uploadedBytes = uploadedChunks.length * CHUNK_SIZE;
            
            // Initialize the "Last Check" for speed math
            lastProgressRef.current = { time: Date.now(), bytes: uploadedBytes };

            const queue = [];
            for (let i = 0; i < totalChunks; i++) {
                if (!uploadedChunks.includes(i)) queue.push(i);
            }

            // --- NEW: SPEED INTERVAL TIMER ---
            // This runs every 1 second to calculate "Instant Speed"
            const speedInterval = setInterval(() => {
                if (status === 'COMPLETED' || status === 'FAILED') return;

                const now = Date.now();
                const timeDiff = (now - lastProgressRef.current.time) / 1000; // Seconds
                const bytesDiff = uploadedBytes - lastProgressRef.current.bytes; // New bytes only

                if (timeDiff >= 1) { // Update every 1 second
                    const speedBps = bytesDiff / timeDiff; 
                    const speedMbps = (speedBps / (1024 * 1024)).toFixed(2);
                    
                    const remainingBytes = file.size - uploadedBytes;
                    const etaSeconds = speedBps > 0 ? Math.ceil(remainingBytes / speedBps) : 0;

                    setMetrics({ 
                        speed: speedMbps, 
                        eta: etaSeconds 
                    });

                    // Reset reference for next second
                    lastProgressRef.current = { time: now, bytes: uploadedBytes };
                }
            }, 1000);
            // ---------------------------------

            // B. WORKER POOL
            const uploadWorker = async () => {
                while (queue.length > 0 && !abortController.current.signal.aborted) {
                    const chunkIndex = queue.shift();
                    let attempts = 0;
                    let success = false;

                    while (!success && attempts < 3 && !abortController.current.signal.aborted) {
                        try {
                            attempts++;
                            
                            // UI: UPLOADING
                            setChunkMap(prev => {
                                const newMap = [...prev];
                                newMap[chunkIndex] = 'UPLOADING';
                                return newMap;
                            });

                            const start = chunkIndex * CHUNK_SIZE;
                            const end = Math.min(start + CHUNK_SIZE, file.size);
                            const chunkBlob = file.slice(start, end);

                            const formData = new FormData();
                            formData.append('uploadId', uploadId);
                            formData.append('chunkIndex', chunkIndex);
                            formData.append('chunk', chunkBlob);

                            await uploadChunk(formData);
                            success = true;

                            // UI: UPLOADED
                            setChunkMap(prev => {
                                const newMap = [...prev];
                                newMap[chunkIndex] = 'UPLOADED';
                                return newMap;
                            });

                            // UPDATE BYTES (The interval will pick this up for speed)
                            uploadedBytes += chunkBlob.size;
                            const percent = Math.round((uploadedBytes / file.size) * 100);
                            setProgress(percent);

                        } catch (err) {
                            console.error(`Chunk ${chunkIndex} failed (Attempt ${attempts})`);
                            if (attempts >= 3) {
                                setChunkMap(prev => {
                                    const newMap = [...prev];
                                    newMap[chunkIndex] = 'ERROR';
                                    return newMap;
                                });
                                throw err; 
                            }
                            const delay = Math.pow(2, attempts) * 1000;
                            await new Promise(r => setTimeout(r, delay));
                        }
                    }
                }
            };

            const workers = [];
            for (let i = 0; i < MAX_CONCURRENT_UPLOADS; i++) {
                workers.push(uploadWorker());
            }

            await Promise.all(workers);
            clearInterval(speedInterval); // Stop the timer

            // D. FINALIZE
            if (!abortController.current.signal.aborted) {
                setStatus('PROCESSING'); 
                const { data: result } = await finalizeUpload(uploadId);
                setFinalData(result);
                setStatus('COMPLETED');
                // Force Final 100% metrics
                setMetrics({ speed: 0, eta: 0 });
            }

        } catch (error) {
            console.error("Upload failed:", error);
            setStatus('FAILED');
        }
    };

    return {
        file, status, progress, chunkMap, metrics, finalData, handleFileSelect, startUpload
    };
};