// Game configuration
const GAME_CONFIG = {
    beginner: {
        rows: 9,
        cols: 9,
        mines: 10
    },
    intermediate: {
        rows: 16,
        cols: 16,
        mines: 40
    },
    expert: {
        rows: 16,
        cols: 30,
        mines: 99
    }
};

// Game state
let gameBoard = [];
let gameState = {
    difficulty: 'beginner',
    isGameStarted: false,
    isGameOver: false,
    isWin: false,
    flagCount: 0,
    revealedCount: 0,
    timer: 0,
    timerInterval: null
};

// DOM elements
const gameBoardElement = document.getElementById('game-board');
const resetButton = document.getElementById('reset-btn');
const difficultyButtons = document.querySelectorAll('.difficulty-btn');
const minesCountDisplay = document.getElementById('mines-count');
const timerDisplay = document.getElementById('timer');
const gameModal = document.getElementById('game-modal');
const modalTitle = document.getElementById('modal-title');
const modalMessage = document.getElementById('modal-message');
const modalTime = document.getElementById('modal-time');
const modalDifficulty = document.getElementById('modal-difficulty');
const playAgainButton = document.getElementById('play-again-btn');
const instructionsButton = document.getElementById('instructions-btn');
const instructionsElement = document.getElementById('instructions');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initializeGame();

    // Event listeners
    resetButton.addEventListener('click', resetGame);
    playAgainButton.addEventListener('click', closeModalAndReset);
    instructionsButton.addEventListener('click', toggleInstructions);

    difficultyButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            changeDifficulty(e.target.dataset.difficulty);
        });
    });

    // Prevent right-click context menu on game board
    gameBoardElement.addEventListener('contextmenu', (e) => {
        e.preventDefault();
    });
});

// Initialize game
function initializeGame() {
    // Apply current difficulty
    updateDifficultyUI();

    // Reset game state
    gameState.isGameStarted = false;
    gameState.isGameOver = false;
    gameState.isWin = false;
    gameState.flagCount = 0;
    gameState.revealedCount = 0;
    gameState.timer = 0;

    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }

    // Update displays
    updateMinesDisplay();
    updateTimerDisplay();
    resetButton.innerHTML = '<i class="fas fa-smile"></i>';

    // Create board
    createBoard();
}

// Create game board
function createBoard() {
    // Clear game board
    gameBoardElement.innerHTML = '';

    // Get current config
    const config = GAME_CONFIG[gameState.difficulty];

    // Update grid layout based on config
    gameBoardElement.style.gridTemplateColumns = `repeat(${config.cols}, var(--cell-size))`;
    gameBoardElement.style.gridTemplateRows = `repeat(${config.rows}, var(--cell-size))`;

    // Initialize empty board
    gameBoard = [];

    for (let row = 0; row < config.rows; row++) {
        gameBoard[row] = [];

        for (let col = 0; col < config.cols; col++) {
            // Create cell state
            gameBoard[row][col] = {
                row,
                col,
                isMine: false,
                isRevealed: false,
                isFlagged: false,
                neighborMines: 0
            };

            // Create DOM element
            const cellElement = document.createElement('div');
            cellElement.classList.add('cell');
            cellElement.dataset.row = row;
            cellElement.dataset.col = col;

            // Add event listeners
            cellElement.addEventListener('click', () => handleCellClick(row, col));
            cellElement.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                handleCellRightClick(row, col);
            });

            gameBoardElement.appendChild(cellElement);
        }
    }
}

// Place mines on first click
function placeMines(firstRow, firstCol) {
    const config = GAME_CONFIG[gameState.difficulty];
    const totalCells = config.rows * config.cols;
    let minesPlaced = 0;

    // Make sure we don't place mines over the first clicked cell and its neighbors
    const safeZone = [];
    for (let r = Math.max(0, firstRow - 1); r <= Math.min(config.rows - 1, firstRow + 1); r++) {
        for (let c = Math.max(0, firstCol - 1); c <= Math.min(config.cols - 1, firstCol + 1); c++) {
            safeZone.push(`${r},${c}`);
        }
    }

    // Place mines randomly
    while (minesPlaced < config.mines) {
        const randomRow = Math.floor(Math.random() * config.rows);
        const randomCol = Math.floor(Math.random() * config.cols);
        const cell = gameBoard[randomRow][randomCol];

        // Skip if already a mine or in safe zone
        if (cell.isMine || safeZone.includes(`${randomRow},${randomCol}`)) {
            continue;
        }

        // Place mine
        cell.isMine = true;
        minesPlaced++;
    }

    // Calculate neighbor mines
    for (let row = 0; row < config.rows; row++) {
        for (let col = 0; col < config.cols; col++) {
            if (!gameBoard[row][col].isMine) {
                gameBoard[row][col].neighborMines = countNeighborMines(row, col);
            }
        }
    }
}

// Count neighboring mines
function countNeighborMines(row, col) {
    let count = 0;
    const config = GAME_CONFIG[gameState.difficulty];

    for (let r = Math.max(0, row - 1); r <= Math.min(config.rows - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(config.cols - 1, col + 1); c++) {
            if (r === row && c === col) continue;
            if (gameBoard[r][c].isMine) count++;
        }
    }

    return count;
}

// Handle cell click
function handleCellClick(row, col) {
    // Do nothing if game is over or cell is flagged
    if (gameState.isGameOver || gameBoard[row][col].isFlagged) {
        return;
    }

    // Start game on first click
    if (!gameState.isGameStarted) {
        startGame(row, col);
    }

    // Reveal cell
    revealCell(row, col);

    // Check win condition
    checkWinCondition();
}

// Handle right click (flag)
function handleCellRightClick(row, col) {
    // Do nothing if game is over or cell is revealed
    if (gameState.isGameOver || gameBoard[row][col].isRevealed) {
        return;
    }

    // Start game on first click if not started
    if (!gameState.isGameStarted) {
        startGame(row, col);
    }

    const cell = gameBoard[row][col];
    const cellElement = getCellElement(row, col);
    const config = GAME_CONFIG[gameState.difficulty];

    // Toggle flag
    if (cell.isFlagged) {
        cell.isFlagged = false;
        cellElement.classList.remove('flagged');
        gameState.flagCount--;
    } else {
        // Only allow flagging if we haven't reached the mine count
        if (gameState.flagCount < config.mines) {
            cell.isFlagged = true;
            cellElement.classList.add('flagged');
            gameState.flagCount++;
        }
    }

    // Update mines display
    updateMinesDisplay();

    // Check win condition
    checkWinCondition();
}

// Start game
function startGame(firstRow, firstCol) {
    // Place mines (avoiding first click)
    placeMines(firstRow, firstCol);

    // Start timer
    gameState.isGameStarted = true;
    gameState.timerInterval = setInterval(() => {
        gameState.timer++;
        updateTimerDisplay();
    }, 1000);
}

// Reveal cell
function revealCell(row, col) {
    const cell = gameBoard[row][col];

    // Skip if already revealed or flagged
    if (cell.isRevealed || cell.isFlagged) {
        return;
    }

    // Mark as revealed
    cell.isRevealed = true;
    gameState.revealedCount++;

    // Update DOM
    const cellElement = getCellElement(row, col);
    cellElement.classList.add('revealed');

    // Handle mine
    if (cell.isMine) {
        handleGameOver(false);
        cellElement.classList.add('mine');
        cellElement.innerHTML = '<i class="fas fa-bomb"></i>';
        return;
    }

    // Display neighbor count if > 0
    if (cell.neighborMines > 0) {
        cellElement.textContent = cell.neighborMines;
        cellElement.dataset.value = cell.neighborMines;
    } else {
        // Auto reveal neighbors for empty cells
        const config = GAME_CONFIG[gameState.difficulty];

        for (let r = Math.max(0, row - 1); r <= Math.min(config.rows - 1, row + 1); r++) {
            for (let c = Math.max(0, col - 1); c <= Math.min(config.cols - 1, col + 1); c++) {
                if (r === row && c === col) continue;
                revealCell(r, c);
            }
        }
    }
}

// Get cell element from coordinates
function getCellElement(row, col) {
    return document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

// Check win condition
function checkWinCondition() {
    const config = GAME_CONFIG[gameState.difficulty];
    const totalCells = config.rows * config.cols;

    // Win if all non-mine cells are revealed
    if (gameState.revealedCount === totalCells - config.mines) {
        handleGameOver(true);
    }

    // Alternative win condition: all mines are correctly flagged
    let correctlyFlagged = 0;
    let totalFlagged = 0;

    for (let row = 0; row < config.rows; row++) {
        for (let col = 0; col < config.cols; col++) {
            const cell = gameBoard[row][col];
            if (cell.isFlagged) {
                totalFlagged++;
                if (cell.isMine) {
                    correctlyFlagged++;
                }
            }
        }
    }

    if (correctlyFlagged === config.mines && totalFlagged === config.mines) {
        handleGameOver(true);
    }
}

// Handle game over
function handleGameOver(isWin) {
    gameState.isGameOver = true;
    gameState.isWin = isWin;

    // Stop timer
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }

    // Update reset button
    resetButton.innerHTML = isWin
        ? '<i class="fas fa-trophy" style="color: var(--warning-color);"></i>'
        : '<i class="fas fa-dizzy" style="color: var(--danger-color);"></i>';

    // Reveal all mines if loss
    if (!isWin) {
        revealAllMines();
    }

    // Show modal
    showGameOverModal(isWin);
}

// Reveal all mines
function revealAllMines() {
    const config = GAME_CONFIG[gameState.difficulty];

    for (let row = 0; row < config.rows; row++) {
        for (let col = 0; col < config.cols; col++) {
            const cell = gameBoard[row][col];

            if (cell.isMine && !cell.isFlagged) {
                // Show unflagged mines
                const cellElement = getCellElement(row, col);
                cellElement.classList.add('revealed', 'mine');
                cellElement.innerHTML = '<i class="fas fa-bomb"></i>';
            } else if (!cell.isMine && cell.isFlagged) {
                // Show incorrectly flagged cells
                const cellElement = getCellElement(row, col);
                cellElement.classList.add('revealed');
                cellElement.innerHTML = '<i class="fas fa-times" style="color: var(--danger-color);"></i>';
            }
        }
    }
}

// Change difficulty
function changeDifficulty(difficulty) {
    if (gameState.difficulty === difficulty) {
        return;
    }

    gameState.difficulty = difficulty;
    updateDifficultyUI();
    resetGame();
}

// Update difficulty UI
function updateDifficultyUI() {
    difficultyButtons.forEach(button => {
        if (button.dataset.difficulty === gameState.difficulty) {
            button.classList.add('active');
        } else {
            button.classList.remove('active');
        }
    });

    // Update mines display
    updateMinesDisplay();
}

// Update mines display
function updateMinesDisplay() {
    const config = GAME_CONFIG[gameState.difficulty];
    minesCountDisplay.textContent = config.mines - gameState.flagCount;
}

// Update timer display
function updateTimerDisplay() {
    timerDisplay.textContent = gameState.timer;
}

// Reset game
function resetGame() {
    initializeGame();
}

// Show game over modal
function showGameOverModal(isWin) {
    modalTitle.textContent = isWin ? 'You Win!' : 'Game Over!';
    modalMessage.textContent = isWin
        ? 'Congratulations! You found all the mines!'
        : 'You clicked on a mine!';

    modalTime.textContent = gameState.timer;
    modalDifficulty.textContent = gameState.difficulty.charAt(0).toUpperCase() +
        gameState.difficulty.slice(1);

    // Show modal with animation
    gameModal.classList.add('show');
}

// Close modal and reset game
function closeModalAndReset() {
    gameModal.classList.remove('show');
    setTimeout(resetGame, 300);
}

// Toggle instructions
function toggleInstructions() {
    instructionsElement.classList.toggle('show');
}