// client/src/App.jsx
import React, { useEffect } from 'react';
import { useFileUpload } from './hooks/useFileUpload';
import ProgressBar from './components/ProgressBar';
import ChunkGrid from './components/ChunkGrid';
import './App.css';

function App() {
  // 1. Destructure 'metrics' specifically
  const { 
    file, 
    status, 
    progress, 
    chunkMap, 
    metrics, // <--- This must match the hook's return
    finalData,
    handleFileSelect, 
    startUpload 
  } = useFileUpload();

  const onFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  // DEBUG: Check console to see if metrics exist
  useEffect(() => {
    if (status === 'UPLOADING') {
      console.log('Current Metrics:', metrics); 
    }
  }, [metrics, status]);

  return (
    <div className="container">
      <h1>VizExperts Large File Uploader</h1>
      
      {/* 1. File Selection */}
      <div className="card">
        <input type="file" onChange={onFileChange} disabled={status === 'UPLOADING'} />
        
        <button 
          onClick={startUpload} 
          disabled={!file || status === 'UPLOADING' || status === 'COMPLETED'}
          className="btn-primary"
        >
          {status === 'UPLOADING' ? 'Uploading...' : status === 'COMPLETED' ? 'Done' : 'Start Upload'}
        </button>
      </div>

      {/* 2. Status & Metrics */}
      {file && (
        <div className="card">
           <h3>Status: <span className={status}>{status}</span></h3>
           {/* Pass metrics prop explicitly */}
           <ProgressBar progress={progress} metrics={metrics} /> 
        </div>
      )}

      {/* 3. Final Results */}
      {finalData && (
        <div className="card success-box">
          <h3>✅ Upload Complete!</h3>
          <p><strong>SHA-256 Hash:</strong> <span className="mono">{finalData.hash}</span></p>
          
          {finalData.filesInside && finalData.filesInside.length > 0 && (
            <div>
              <h4>Files inside ZIP (Peek):</h4>
              <ul>
                {finalData.filesInside.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* 4. Chunk Grid */}
      {chunkMap.length > 0 && (
        <div className="card">
           <ChunkGrid chunkMap={chunkMap} />
        </div>
      )}
    </div>
  );
}

export default App;