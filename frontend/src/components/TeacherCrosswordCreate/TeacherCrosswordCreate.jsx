import React, { useState } from 'react';
import './TeacherCrosswordCreate.css';

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:4001';

function TeacherCrosswordCreate({ teacherId, onClose }) {
  const [formData, setFormData] = useState({
    topic: 'General Knowledge',
    gameName: 'Brainy Crossword',
    gridSize: '15',
    csvFile: null
  });
  const [generating, setGenerating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');
  const [error, setError] = useState('');
  const [csvPreview, setCsvPreview] = useState([]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData(prev => ({ ...prev, csvFile: file }));
      
      // Preview CSV content
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target.result;
        const lines = text.split('\n').slice(0, 6); // Preview first 5 lines
        setCsvPreview(lines);
      };
      reader.readAsText(file);
    }
  };

  const validateCSV = (file) => {
    if (!file) return 'Please select a CSV file';
    
    const validTypes = ['text/csv', 'application/vnd.ms-excel'];
    const fileExtension = file.name.split('.').pop().toLowerCase();
    
    if (!validTypes.includes(file.type) && fileExtension !== 'csv') {
      return 'Please select a valid CSV file (CSV format only)';
    }
    
    if (file.size > 5 * 1024 * 1024) {
      return 'File size should be less than 5MB';
    }
    
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setGeneratedCode('');
    
    // Validate form
    if (!formData.topic.trim()) {
      setError('Please enter a topic');
      return;
    }
    
    if (!formData.gameName.trim()) {
      setError('Please enter a game name');
      return;
    }
    
    const fileError = validateCSV(formData.csvFile);
    if (fileError) {
      setError(fileError);
      return;
    }

    setGenerating(true);
    
    const formDataToSend = new FormData();
    formDataToSend.append('topic', formData.topic.trim());
    formDataToSend.append('gameName', formData.gameName.trim());
    formDataToSend.append('gridSize', formData.gridSize);
    formDataToSend.append('teacherId', teacherId || 'teacher_123');
    formDataToSend.append('csvFile', formData.csvFile);

    try {
      console.log('📤 Sending crossword creation request...', {
        topic: formData.topic,
        gameName: formData.gameName,
        gridSize: formData.gridSize
      });
      
      const res = await fetch(`${API_BASE}/api/crossword/create`, {
        method: 'POST',
        body: formDataToSend
      });

      const data = await res.json();
      console.log('📥 Response:', data);
      
      if (!res.ok) {
        throw new Error(data.error || data.details || `HTTP ${res.status}: Failed to create crossword`);
      }

      if (!data.gameCode) {
        throw new Error('No game code returned from server');
      }
      
      setGeneratedCode(data.gameCode);
      
      // Reset form
      setFormData({
        topic: '',
        gameName: '',
        gridSize: '15',
        csvFile: null
      });
      setCsvPreview([]);
      
    } catch (error) {
      console.error('❌ Creation error:', error);
      setError(error.message || 'Failed to create crossword. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleTestEndpoint = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/crossword/test`);
      const data = await res.json();
      alert(`Crossword API Test: ${data.message}\nTimestamp: ${data.timestamp}`);
    } catch (error) {
      alert(`Test failed: ${error.message}`);
    }
  };

  return (
    <div className="teacher-crossword-create">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-cyan-300">Create Crossword Game</h2>
        <button
          onClick={handleTestEndpoint}
          className="px-4 py-2 text-sm bg-purple-600 hover:bg-purple-500 rounded-lg"
        >
          Test API
        </button>
      </div>
      
      <form onSubmit={handleSubmit} className="crossword-form space-y-6">
        <div className="form-group">
          <label className="block text-cyan-300 mb-2">
            Topic/Subject: <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            name="topic"
            value={formData.topic}
            onChange={handleChange}
            placeholder="e.g., General Knowledge, Science, History"
            className="w-full p-3 bg-gray-800 border-2 border-cyan-600 rounded-lg text-white focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
            required
          />
        </div>

        <div className="form-group">
          <label className="block text-cyan-300 mb-2">
            Game Name: <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            name="gameName"
            value={formData.gameName}
            onChange={handleChange}
            placeholder="e.g., Brainy Crossword, Science Puzzle"
            className="w-full p-3 bg-gray-800 border-2 border-cyan-600 rounded-lg text-white focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
            required
          />
        </div>

        <div className="form-group">
          <label className="block text-cyan-300 mb-2">Grid Size:</label>
          <select
            name="gridSize"
            value={formData.gridSize}
            onChange={handleChange}
            className="w-full p-3 bg-gray-800 border-2 border-cyan-600 rounded-lg text-white focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
          >
            <option value="10">10×10 (Easy)</option>
            <option value="15">15×15 (Medium)</option>
            <option value="20">20×20 (Hard)</option>
          </select>
        </div>

        <div className="form-group">
          <label className="block text-cyan-300 mb-2">
            CSV File: <span className="text-red-400">*</span>
          </label>
          
          <div className="file-upload-area">
            <input
              type="file"
              id="csvFile"
              accept=".csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <label htmlFor="csvFile" className="file-upload-label">
              {formData.csvFile ? (
                <div className="file-selected">
                  <div className="file-header">
                    <span className="file-icon">📄</span>
                    <span className="file-name">{formData.csvFile.name}</span>
                  </div>
                  <div className="file-details">
                    <span className="file-size">Size: {(formData.csvFile.size / 1024).toFixed(1)} KB</span>
                    <button 
                      type="button"
                      onClick={() => {
                        setFormData(prev => ({ ...prev, csvFile: null }));
                        setCsvPreview([]);
                      }}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="file-empty">
                  <div className="file-icon">📁</div>
                  <div className="file-instructions">
                    <div className="text-cyan-300 font-medium">Click to upload CSV file</div>
                    <div className="text-gray-400 text-sm">or drag and drop</div>
                  </div>
                </div>
              )}
            </label>
          </div>
          
          {csvPreview.length > 0 && (
            <div className="csv-preview mt-4 p-3 bg-gray-800 rounded-lg">
              <h4 className="text-cyan-300 text-sm font-medium mb-2">CSV Preview (first 5 lines):</h4>
              <pre className="text-xs text-gray-300 bg-gray-900 p-2 rounded overflow-auto max-h-32">
                {csvPreview.map((line, index) => (
                  <div key={index} className="font-mono">
                    {line || ' '}
                  </div>
                ))}
              </pre>
            </div>
          )}
          
          <div className="file-hint mt-3 p-3 bg-gray-800/50 rounded-lg">
            <p className="text-sm text-cyan-300 mb-1 font-medium">CSV Format Requirements:</p>
            <ul className="text-xs text-gray-400 space-y-1">
              <li>• Each line: <code className="bg-gray-700 px-1 py-0.5 rounded">word,clue</code></li>
              <li>• Example: <code className="bg-gray-700 px-1 py-0.5 rounded">APPLE,A red or green fruit</code></li>
              <li>• Maximum: 50 words per crossword</li>
              <li>• Words should be 2-15 characters long</li>
            </ul>
          </div>
        </div>

        {error && (
          <div className="error-message p-4 bg-red-900/30 border border-red-700 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-red-400">❌</span>
              <strong className="text-red-300">Error:</strong>
            </div>
            <p className="text-red-200 text-sm">{error}</p>
          </div>
        )}

        <div className="flex gap-4 pt-4">
          {onClose && (
            <button 
              type="button"
              onClick={onClose}
              disabled={generating}
              className="px-6 py-3 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-500 text-white font-medium transition-colors flex-1"
            >
              Cancel
            </button>
          )}
          
          <button 
            type="submit" 
            disabled={generating}
            className="px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 disabled:from-cyan-800 disabled:to-cyan-900 text-white font-bold transition-all flex-1 flex items-center justify-center gap-2"
          >
            {generating ? (
              <>
                <span className="animate-spin">⟳</span>
                Creating Crossword...
              </>
            ) : (
              <>
                <span>✨</span>
                Create Crossword Game
              </>
            )}
          </button>
        </div>
      </form>

      {generatedCode && (
        <div className="success-message mt-8 p-6 bg-gradient-to-br from-green-900/30 to-emerald-900/30 border border-green-700 rounded-xl animate-fadeIn">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center">
              <span className="text-xl">✓</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-green-400">Game Created Successfully!</h3>
              <p className="text-gray-300 text-sm">Share this code with your students</p>
            </div>
          </div>
          
          <div className="mb-6">
            <div className="code-display p-4 bg-black/50 border-2 border-green-500 rounded-lg">
              <div className="text-center">
                <div className="text-sm text-green-300 mb-1">Game Code</div>
                <div className="text-4xl font-bold tracking-wider text-green-400 font-mono">
                  {generatedCode}
                </div>
              </div>
            </div>
          </div>
          
          <div className="mb-6">
            <p className="text-cyan-300 font-medium mb-3">How students can join:</p>
            <ol className="space-y-2 text-gray-300">
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 bg-cyan-600 rounded-full flex items-center justify-center text-sm">1</span>
                <span>Go to "Crossword Game" on student page</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 bg-cyan-600 rounded-full flex items-center justify-center text-sm">2</span>
                <span>Click "Enter Crossword Code"</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 bg-cyan-600 rounded-full flex items-center justify-center text-sm">3</span>
                <span>Enter code: <strong className="text-amber-300">{generatedCode}</strong></span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 bg-cyan-600 rounded-full flex items-center justify-center text-sm">4</span>
                <span>Click "Start Game" to play</span>
              </li>
            </ol>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={() => {
                navigator.clipboard.writeText(generatedCode);
                alert('✅ Game code copied to clipboard!');
              }}
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 rounded-lg text-white font-medium flex items-center gap-2 flex-1 justify-center"
            >
              <span>📋</span>
              Copy Code
            </button>
            
            <button
              onClick={() => {
                const link = `${window.location.origin}/crossword/${generatedCode}`;
                navigator.clipboard.writeText(link);
                alert('✅ Game link copied to clipboard!');
              }}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-medium flex items-center gap-2 flex-1 justify-center"
            >
              <span>🔗</span>
              Copy Link
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherCrosswordCreate;