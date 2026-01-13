import React, { useState, useEffect } from 'react';
import './CrosswordGame.css';

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:4001';

function CrosswordGame({ gameCode, user, onFinish }) {
  const [crossword, setCrossword] = useState(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [error, setError] = useState('');
  const [activeCell, setActiveCell] = useState(null);
  const [gameDetails, setGameDetails] = useState(null);

  useEffect(() => {
    if (gameCode) {
      fetchCrossword();
    }
  }, [gameCode]);

  const fetchCrossword = async () => {
    try {
      setLoading(true);
      setError('');
      
      console.log(`🔍 Fetching crossword with code: ${gameCode}`);
      
      const res = await fetch(`${API_BASE}/api/crossword/${gameCode}`);
      
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error(`Crossword game not found. Please check the code: ${gameCode}`);
        }
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${res.status}: Failed to load crossword`);
      }
      
      const data = await res.json();
      console.log('📥 Crossword data received:', data);
      
      setCrossword(data);
      setGameDetails({
        topic: data.topic,
        gameName: data.gameName,
        gridSize: data.gridSize,
        totalWords: data.totalWords
      });
      
      // Initialize answers object
      const initialAnswers = {};
      if (data.placedWords) {
        data.placedWords.forEach(word => {
          initialAnswers[word.id] = '';
        });
      }
      setAnswers(initialAnswers);
      
    } catch (error) {
      console.error('❌ Error fetching crossword:', error);
      setError(error.message || 'Failed to load crossword. Please check the game code.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (wordId, value) => {
    setAnswers(prev => ({
      ...prev,
      [wordId]: value.toUpperCase()
    }));
  };

  const handleSubmit = async () => {
    if (!user || !crossword) {
      alert('Please log in to submit answers');
      return;
    }
    
    if (!crossword.placedWords) {
      alert('No crossword data available');
      return;
    }
    
    // Check if all answers are filled
    const answeredCount = Object.values(answers).filter(a => a.trim() !== '').length;
    if (answeredCount === 0) {
      alert('Please fill in at least one answer before submitting');
      return;
    }
    
    const answerArray = crossword.placedWords.map(word => ({
      wordId: word.id,
      answer: answers[word.id] || ''
    }));
    
    console.log('📤 Submitting answers:', answerArray);
    
    try {
      const res = await fetch(`${API_BASE}/api/crossword/${gameCode}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: answerArray,
          userId: user.user_id || user.uid || 'anonymous',
          displayName: user.display_name || user.email || 'Student'
        })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || `Submission failed: HTTP ${res.status}`);
      }
      
      setScore(data.score);
      setSubmitted(true);
      
      alert(`🎉 You scored ${data.score} points out of ${data.totalPossible}! (${data.correctCount}/${data.totalWords} correct)`);
      
      if (onFinish) {
        onFinish(data.score);
      }
      
    } catch (error) {
      console.error('❌ Submit error:', error);
      alert('Failed to submit answers: ' + error.message);
    }
  };

  const renderGrid = () => {
    if (!crossword || !crossword.grid) return null;
    
    const cellSize = crossword.gridSize <= 15 ? '40px' : '30px';
    
    return (
      <div className="crossword-grid">
        {crossword.grid.map((row, rowIndex) => (
          <div key={`row-${rowIndex}`} className="crossword-grid-row">
            {row.map((cell, colIndex) => {
              const cellKey = `cell-${rowIndex}-${colIndex}`;
              const isActive = activeCell && activeCell.row === rowIndex && activeCell.col === colIndex;
              
              return (
                <div
                  key={cellKey}
                  className={`crossword-cell ${cell.hasLetter ? 'has-letter' : 'empty'} ${isActive ? 'active' : ''}`}
                  style={{ width: cellSize, height: cellSize }}
                  onClick={() => {
                    if (cell.hasLetter) {
                      setActiveCell({ row: rowIndex, col: colIndex });
                    }
                  }}
                >
                  {cell.hasLetter ? (
                    <>
                      <div className="cell-number">
                        {crossword.placedWords?.find(w => w.id === cell.wordId && 
                          ((w.direction === 'horizontal' && w.startRow === rowIndex && w.startCol === colIndex) ||
                           (w.direction === 'vertical' && w.startRow === rowIndex && w.startCol === colIndex))) && 
                          <span className="number">{cell.wordId}</span>
                        }
                      </div>
                      <div className="cell-letter">
                        {cell.letter}
                      </div>
                    </>
                  ) : (
                    <div className="cell-black"></div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  const renderClues = () => {
    if (!crossword || !crossword.placedWords) return null;
    
    const across = crossword.placedWords.filter(w => w.direction === 'horizontal');
    const down = crossword.placedWords.filter(w => w.direction === 'vertical');
    
    return (
      <div className="clues-sections">
        <div className="clue-section">
          <h4 className="section-title">Across</h4>
          <div className="clues-list">
            {across.map((word, index) => (
              <ClueItem 
                key={word.id} 
                word={word} 
                index={index}
                answers={answers}
                onChange={handleAnswerChange}
                submitted={submitted}
              />
            ))}
          </div>
        </div>
        
        <div className="clue-section">
          <h4 className="section-title">Down</h4>
          <div className="clues-list">
            {down.map((word, index) => (
              <ClueItem 
                key={word.id} 
                word={word} 
                index={index}
                answers={answers}
                onChange={handleAnswerChange}
                submitted={submitted}
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="crossword-loading-screen">
        <div className="spinner-container">
          <div className="spinner"></div>
          <p className="loading-text">Loading crossword game...</p>
          <p className="loading-subtext">Game Code: <strong>{gameCode}</strong></p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="crossword-error-screen">
        <div className="error-content">
          <div className="error-icon">❌</div>
          <h2>Error Loading Crossword</h2>
          <p className="error-message">{error}</p>
          <p className="error-subtext">Game Code: <code>{gameCode}</code></p>
          <div className="error-actions">
            <button onClick={fetchCrossword} className="retry-button">
              🔄 Retry
            </button>
            <button onClick={() => window.history.back()} className="back-button">
              ← Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!crossword) {
    return (
      <div className="crossword-error-screen">
        <div className="error-content">
          <h2>Crossword Not Found</h2>
          <p>No crossword data available for code: <strong>{gameCode}</strong></p>
          <button onClick={() => window.history.back()} className="back-button">
            ← Return to Game Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="crossword-game-container">
      <header className="crossword-header">
        <div className="header-content">
          <h1>🧩 {crossword.gameName || 'Crossword Puzzle'}</h1>
          <div className="game-meta">
            <span className="meta-item">📚 {crossword.topic}</span>
            <span className="meta-item">📐 {crossword.gridSize}×{crossword.gridSize}</span>
            <span className="meta-item">📝 {crossword.totalWords} words</span>
          </div>
        </div>
        
        {submitted && (
          <div className="score-badge">
            <span className="score-icon">🏆</span>
            <div className="score-content">
              <div className="score-label">Your Score</div>
              <div className="score-value">{score} points</div>
            </div>
          </div>
        )}
      </header>

      <main className="crossword-main">
        <div className="grid-section">
          <div className="grid-container">
            <div className="grid-header">
              <h3>Crossword Grid</h3>
              <div className="grid-stats">
                <span>Filled: {Object.values(answers).filter(a => a !== '').length}/{crossword.totalWords}</span>
              </div>
            </div>
            <div className="grid-wrapper">
              {renderGrid()}
            </div>
            <div className="grid-help">
              <p>Click on cells to highlight clues</p>
            </div>
          </div>
        </div>

        <div className="clues-section">
          <div className="clues-container">
            <div className="clues-header">
              <h3>Clues</h3>
              <div className="clues-stats">
                <span className="stat-across">Across: {crossword.placedWords?.filter(w => w.direction === 'horizontal').length}</span>
                <span className="stat-down">Down: {crossword.placedWords?.filter(w => w.direction === 'vertical').length}</span>
              </div>
            </div>
            {renderClues()}
          </div>
        </div>
      </main>

      <footer className="crossword-footer">
        <div className="footer-content">
          {!submitted ? (
            <>
              <button 
                onClick={handleSubmit}
                className="submit-button"
                disabled={Object.values(answers).filter(a => a !== '').length === 0}
              >
                ✅ Submit Answers ({Object.values(answers).filter(a => a !== '').length}/{crossword.totalWords})
              </button>
              <button 
                onClick={() => {
                  if (window.confirm('Are you sure you want to exit? Your progress will be lost.')) {
                    window.history.back();
                  }
                }}
                className="exit-button"
              >
                🚪 Exit Game
              </button>
            </>
          ) : (
            <>
              <div className="result-summary">
                <span>✅ Submitted! Final Score: <strong>{score}</strong> points</span>
              </div>
              <button 
                onClick={() => onFinish && onFinish(score)}
                className="finish-button"
              >
                🏁 Finish & Return
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}

// ClueItem component
function ClueItem({ word, index, answers, onChange, submitted }) {
  return (
    <div className="clue-item">
      <div className="clue-header">
        <span className="clue-number">{word.id}.</span>
        <span className="clue-direction-badge">
          {word.direction === 'horizontal' ? '→' : '↓'}
        </span>
        <span className="clue-length">({word.length})</span>
      </div>
      <div className="clue-body">
        <p className="clue-text">{word.clue}</p>
        <div className="answer-input-container">
          <input
            type="text"
            value={answers[word.id] || ''}
            onChange={(e) => onChange(word.id, e.target.value)}
            disabled={submitted}
            placeholder={`Enter ${word.direction} answer (${word.length} letters)`}
            className="answer-input"
            maxLength={word.length}
            style={{ width: `${word.length * 0.9}rem` }}
          />
          <span className="answer-length">
            {answers[word.id]?.length || 0}/{word.length}
          </span>
        </div>
      </div>
    </div>
  );
}

export default CrosswordGame;