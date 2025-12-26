// client/src/components/ProgressBar.jsx
import React from 'react';

const ProgressBar = ({ progress, metrics }) => {
    // Default to 0 if metrics is missing
    const safeMetrics = metrics || { speed: 0, eta: 0 };

    const formatTime = (seconds) => {
        if (seconds === undefined || seconds === null || seconds === Infinity) return '...';
        if (seconds < 60) return `${seconds}s`;
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}m ${s}s`;
    };

    return (
        <div style={{ margin: '20px 0' }}>
            <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                marginBottom: '5px', 
                fontSize: '14px',
                color: '#333' // <--- Enforce dark text color
            }}>
                <strong>{progress}% Done</strong>
                <div style={{ textAlign: 'right', fontWeight: 'bold' }}>
                    <span style={{ marginRight: '15px' }}>
                        ⚡ {safeMetrics.speed || 0} MB/s
                    </span>
                    <span>
                        ⏳ ETA: {formatTime(safeMetrics.eta)}
                    </span>
                </div>
            </div>
            
            <div style={{ 
                width: '100%', 
                height: '24px', 
                backgroundColor: '#e0e0e0', 
                borderRadius: '4px',
                overflow: 'hidden'
            }}>
                <div style={{ 
                    width: `${progress}%`, 
                    height: '100%', 
                    backgroundColor: '#4caf50',
                    transition: 'width 0.2s ease-in-out'
                }} />
            </div>
        </div>
    );
};

export default ProgressBar;