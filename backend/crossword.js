const express = require("express");
const router = express.Router();
const multer = require("multer");
const csv = require("csv-parser");
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

// Database pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "root",
  database: process.env.DB_NAME || "wisdomwarfare",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Multer setup for CSV uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.join(__dirname, "../uploads/crossword");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed"));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Generate unique game code
function generateGameCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Simple crossword grid generator
function createCrossword(words, gridSize = 15) {
  const grid = Array(gridSize).fill().map(() => 
    Array(gridSize).fill({ hasLetter: false, letter: '', wordId: null })
  );
  
  const placedWords = [];
  
  words.forEach((wordObj, index) => {
    const word = wordObj.word.toUpperCase().replace(/[^A-Z]/g, '');
    if (word.length === 0) return;
    
    const wordId = index + 1;
    const direction = Math.random() > 0.5 ? 'horizontal' : 'vertical';
    
    // Try to find a placement
    let placed = false;
    let attempts = 0;
    
    while (!placed && attempts < 50) {
      let startRow, startCol;
      
      if (direction === 'horizontal') {
        startRow = Math.floor(Math.random() * gridSize);
        startCol = Math.floor(Math.random() * Math.max(1, gridSize - word.length));
      } else {
        startRow = Math.floor(Math.random() * Math.max(1, gridSize - word.length));
        startCol = Math.floor(Math.random() * gridSize);
      }
      
      // Check if placement is valid
      let valid = true;
      for (let i = 0; i < word.length; i++) {
        let row, col;
        if (direction === 'horizontal') {
          row = startRow;
          col = startCol + i;
        } else {
          row = startRow + i;
          col = startCol;
        }
        
        if (row >= gridSize || col >= gridSize) {
          valid = false;
          break;
        }
        
        const cell = grid[row][col];
        if (cell.hasLetter && cell.letter !== word[i]) {
          valid = false;
          break;
        }
      }
      
      if (valid) {
        // Place the word
        for (let i = 0; i < word.length; i++) {
          let row, col;
          if (direction === 'horizontal') {
            row = startRow;
            col = startCol + i;
          } else {
            row = startRow + i;
            col = startCol;
          }
          
          grid[row][col] = {
            hasLetter: true,
            letter: word[i],
            wordId: wordId
          };
        }
        
        placedWords.push({
          id: wordId,
          word: word,
          clue: wordObj.clue,
          direction: direction,
          startRow: startRow,
          startCol: startCol,
          length: word.length
        });
        
        placed = true;
      }
      
      attempts++;
    }
  });
  
  return { grid, placedWords };
}

// POST /api/crossword/create - Create new crossword
router.post("/create", upload.single("csvFile"), async (req, res) => {
  console.log("📝 Received crossword creation request");
  
  const { topic, gameName, gridSize, teacherId } = req.body;
  
  if (!topic || !gameName || !req.file) {
    return res.status(400).json({ 
      error: "Missing required fields", 
      details: "Topic, game name, and CSV file are required" 
    });
  }
  
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    // 1. Parse CSV
    const words = [];
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => {
          if (row.word && row.clue) {
            words.push({
              word: row.word.trim(),
              clue: row.clue.trim()
            });
          } else if (row.Word && row.Clue) {
            words.push({
              word: row.Word.trim(),
              clue: row.Clue.trim()
            });
          }
        })
        .on('end', () => {
          console.log(`📊 Parsed ${words.length} words from CSV`);
          resolve();
        })
        .on('error', reject);
    });
    
    if (words.length === 0) {
      throw new Error("No valid words found in CSV. Format should be: word,clue");
    }
    
    // 2. Generate game code
    let gameCode;
    let unique = false;
    let attempts = 0;
    
    while (!unique && attempts < 10) {
      gameCode = generateGameCode();
      const [existing] = await connection.query(
        "SELECT id FROM crossword_games WHERE game_code = ?",
        [gameCode]
      );
      if (existing.length === 0) unique = true;
      attempts++;
    }
    
    if (!unique) {
      throw new Error("Could not generate unique game code");
    }
    
    // 3. Create crossword
    const crossword = createCrossword(words, parseInt(gridSize) || 15);
    
    // 4. Save to database
    const [result] = await connection.query(
      `INSERT INTO crossword_games 
       (game_code, topic, game_name, grid_size, teacher_id, crossword_data, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [
        gameCode,
        topic,
        gameName,
        parseInt(gridSize) || 15,
        teacherId || 'default',
        JSON.stringify(crossword)
      ]
    );
    
    await connection.commit();
    
    // Clean up file
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.log(`✅ Crossword created: ${gameCode} with ${words.length} words`);
    
    res.json({
      success: true,
      gameCode: gameCode,
      gameId: result.insertId,
      crossword: {
        topic: topic,
        gameName: gameName,
        gridSize: parseInt(gridSize) || 15,
        totalWords: words.length,
        placedWords: crossword.placedWords.length
      }
    });
    
  } catch (error) {
    await connection.rollback();
    console.error("❌ Crossword creation error:", error);
    
    // Clean up file on error
    if (req.file && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (e) {
        console.warn("Could not delete file:", e.message);
      }
    }
    
    res.status(500).json({
      error: error.message || "Failed to create crossword",
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  } finally {
    connection.release();
  }
});

// GET /api/crossword/:gameCode - Get crossword by code
router.get("/:gameCode", async (req, res) => {
  const { gameCode } = req.params;
  
  try {
    const [rows] = await pool.query(
      "SELECT * FROM crossword_games WHERE game_code = ?",
      [gameCode]
    );
    
    if (rows.length === 0) {
      return res.status(404).json({ 
        error: "Crossword game not found",
        details: `No crossword found with code: ${gameCode}`
      });
    }
    
    const game = rows[0];
    const crossword = JSON.parse(game.crossword_data);
    
    res.json({
      gameCode: game.game_code,
      topic: game.topic,
      gameName: game.game_name,
      gridSize: game.grid_size,
      totalWords: crossword.placedWords.length,
      grid: crossword.grid,
      placedWords: crossword.placedWords
    });
    
  } catch (error) {
    console.error("❌ Error fetching crossword:", error);
    res.status(500).json({ 
      error: "Failed to fetch crossword",
      details: error.message 
    });
  }
});

// POST /api/crossword/:gameCode/submit - Submit answers
router.post("/:gameCode/submit", async (req, res) => {
  const { gameCode } = req.params;
  const { answers, userId, displayName } = req.body;
  
  if (!answers || !userId) {
    return res.status(400).json({ 
      error: "Missing required fields",
      details: "answers and userId are required" 
    });
  }
  
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    // Get the crossword
    const [gameRows] = await pool.query(
      "SELECT * FROM crossword_games WHERE game_code = ?",
      [gameCode]
    );
    
    if (gameRows.length === 0) {
      throw new Error("Crossword game not found");
    }
    
    const game = gameRows[0];
    const crossword = JSON.parse(game.crossword_data);
    const placedWords = crossword.placedWords || [];
    
    // Calculate score
    let score = 0;
    let correctCount = 0;
    
    placedWords.forEach(word => {
      const userAnswer = answers.find(a => String(a.wordId) === String(word.id));
      if (userAnswer && userAnswer.answer.toUpperCase() === word.word.toUpperCase()) {
        score += 10;
        correctCount++;
      }
    });
    
    // Save submission
    const [result] = await connection.query(
      `INSERT INTO crossword_submissions 
       (game_code, user_id, display_name, answers, score, correct_count, total_words, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        gameCode,
        userId,
        displayName || 'Anonymous',
        JSON.stringify(answers),
        score,
        correctCount,
        placedWords.length
      ]
    );
    
    // Update performance (if table exists)
    try {
      await connection.query(
        `INSERT INTO performance (user_id, score, attempts, correct_answers, accuracy)
         VALUES (?, ?, 1, ?, ?)
         ON DUPLICATE KEY UPDATE
           score = score + VALUES(score),
           attempts = attempts + 1,
           correct_answers = correct_answers + VALUES(correct_answers),
           accuracy = CASE 
             WHEN (attempts + 1) > 0 THEN ((correct_answers + VALUES(correct_answers)) * 100.0 / (attempts + 1))
             ELSE 0 
           END`,
        [
          userId,
          score,
          correctCount,
          placedWords.length > 0 ? (correctCount * 100.0 / placedWords.length) : 0
        ]
      );
    } catch (perfError) {
      console.warn("⚠️ Could not update performance:", perfError.message);
    }
    
    await connection.commit();
    
    res.json({
      success: true,
      submissionId: result.insertId,
      score: score,
      correctCount: correctCount,
      totalPossible: placedWords.length * 10,
      totalWords: placedWords.length
    });
    
  } catch (error) {
    await connection.rollback();
    console.error("❌ Submission error:", error);
    res.status(500).json({ 
      error: error.message || "Failed to submit answers" 
    });
  } finally {
    connection.release();
  }
});

// GET /api/crossword/teacher/:teacherId - Get teacher's games
router.get("/teacher/:teacherId", async (req, res) => {
  const { teacherId } = req.params;
  
  try {
    const [rows] = await pool.query(
      `SELECT * FROM crossword_games 
       WHERE teacher_id = ? 
       ORDER BY created_at DESC`,
      [teacherId]
    );
    
    res.json({
      success: true,
      games: rows.map(game => {
        const crossword = JSON.parse(game.crossword_data);
        return {
          id: game.id,
          gameCode: game.game_code,
          topic: game.topic,
          gameName: game.game_name,
          gridSize: game.grid_size,
          createdAt: game.created_at,
          wordCount: crossword.placedWords.length
        };
      })
    });
    
  } catch (error) {
    console.error("❌ Error fetching teacher games:", error);
    res.status(500).json({ error: "Failed to fetch games" });
  }
});

// GET /api/crossword/test - Test endpoint
router.get("/test", (req, res) => {
  res.json({
    message: "Crossword API is working!",
    timestamp: new Date().toISOString()
  });
});

module.exports = router;