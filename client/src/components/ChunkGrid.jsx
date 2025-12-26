// client/src/components/ChunkGrid.jsx
import React from 'react';
import clsx from 'clsx'; // We installed this in Step 6.2

const ChunkGrid = ({ chunkMap }) => {
    // If too many chunks, we might want to limit rendering or scroll, 
    // but for 1GB (200 chunks), a grid is fine.
    
    return (
        <div style={{ marginTop: '20px' }}>
            <h4>Chunk Status Map ({chunkMap.length} chunks)</h4>
            <div className="chunk-grid">
                {chunkMap.map((status, index) => (
                    <div 
                        key={index} 
                        className={clsx('chunk-box', status.toLowerCase())}
                        title={`Chunk ${index}: ${status}`}
                    />
                ))}
            </div>
        </div>
    );
};

export default ChunkGrid;