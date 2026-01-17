// Game State
let peer = null;
let dataConnection = null;
let currentScreen = 'connection';
let roomId = null;
let gameMode = 'gomoku';
let currentPlayer = 'X';
let mySymbol = null;
let boardState = new Map(); // For storing moves: key = "x,y", value = "X" or "O"
let lastHostSymbol = null; // Track last host symbol for alternating X/O
let isHost = false; // Track if we are the host (room creator)
let hasPlayer2 = false; // Track if host already has a player 2
let player2Connection = null; // Store player 2 connection

// AI Mode State
let isAiMode = false; // Track if we're in AI mode
let difficultyLevel = null; // 'easy', 'medium', 'hard'

// Removed infinite board state - using static 16x16 board

// DOM Elements
const screens = {
    connection: document.getElementById('connectionScreen'),
    host: document.getElementById('hostScreen'),
    waiting: document.getElementById('waitingScreen'),
    join: document.getElementById('joinScreen'),
    aiMode: document.getElementById('aiModeScreen'),
    aiDifficulty: document.getElementById('aiDifficultyScreen'),
    game: document.getElementById('gameScreen')
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    initialize3x3Board();

    // Remove server IP input (not needed for WebRTC)
    const serverIpGroup = document.getElementById('serverIpGroup');
    if (serverIpGroup) {
        serverIpGroup.remove(); // Remove completely, not needed
    }
    // Update waiting screen text
    const waitingText = document.querySelector('.waiting-text');
    if (waitingText) {
        waitingText.textContent = 'Share room ID with other players';
    }
});

function initializeEventListeners() {
    // Connection Screen
    document.getElementById('hostBtn').addEventListener('click', () => showScreen('host'));
    document.getElementById('joinBtn').addEventListener('click', () => showScreen('join'));
    document.getElementById('aiModeBtn').addEventListener('click', () => showScreen('aiMode'));

    // AI Mode Screen
    document.getElementById('continueToDifficultyBtn').addEventListener('click', () => showScreen('aiDifficulty'));
    document.getElementById('backFromAiModeBtn').addEventListener('click', () => showScreen('connection'));

    // AI Difficulty Screen
    document.getElementById('startAiGameBtn').addEventListener('click', startAiGame);
    document.getElementById('backFromDifficultyBtn').addEventListener('click', () => showScreen('aiMode'));

    // Host Screen
    document.getElementById('createRoomBtn').addEventListener('click', createRoom);
    document.getElementById('backFromHostBtn').addEventListener('click', () => showScreen('connection'));

    // Waiting Screen
    document.getElementById('cancelWaitingBtn').addEventListener('click', cancelWaiting);

    // Join Screen
    document.getElementById('connectBtn').addEventListener('click', joinRoom);
    document.getElementById('backFromJoinBtn').addEventListener('click', () => showScreen('connection'));

    // Game Screen
    document.getElementById('resetGameBtn').addEventListener('click', resetGame);
    document.getElementById('leaveGameBtn').addEventListener('click', leaveGame);
    document.getElementById('resetGameBtnGomoku').addEventListener('click', resetGame);
    document.getElementById('leaveGameBtnGomoku').addEventListener('click', leaveGame);
    document.getElementById('playAgainBtn').addEventListener('click', () => {
        resetGame();
        hideModal();
    });
    document.getElementById('closeModalBtn').addEventListener('click', hideModal);

    // Gomoku Board - no drag/zoom needed for 16x16 static board
}

function showScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    if (screens[screenName]) {
        screens[screenName].classList.add('active');
        currentScreen = screenName;
    }

    // Ẩn header khi vào game
    const header = document.getElementById('mainHeader');
    if (header) {
        if (screenName === 'game') {
            header.style.display = 'none';
        } else {
            header.style.display = 'block';
        }
    }
}

// Using WebRTC for peer-to-peer communication

function handleMessage(data) {
    switch (data.type) {
        case 'host_success':
            roomId = data.roomId;
            gameMode = data.gameMode;
            const roomIdDisplay = document.getElementById('roomIdDisplay');
            if (roomIdDisplay) roomIdDisplay.textContent = data.roomId;

            const ipDisplay = document.getElementById('ipDisplay');
            if (ipDisplay) {
                ipDisplay.textContent = 'WebRTC P2P';
            }

            const modeDisplay = document.getElementById('modeDisplay');
            if (modeDisplay) {
                modeDisplay.textContent = data.gameMode === '3x3' ? 'Tic-Tac-Toe 3x3' : 'Gomoku';
            }
            // Don't set mySymbol here - it's already set in createRoom() with random X or O
            showScreen('waiting');

            // Show WebRTC info
            const waitingTextMain = document.getElementById('waitingTextMain');
            if (waitingTextMain) {
                waitingTextMain.textContent = '✅ WebRTC Mode: Share room ID with other players.';
            }
            break;

        case 'join_success':
            roomId = data.roomId;
            // Don't set gameMode here - wait for game_start message from host
            // Player 2 will get symbol and gameMode from game_start message
            isHost = false; // We joined, so we are player 2, not host
            currentPlayer = data.currentPlayer;
            // Don't show game screen yet - wait for game_start
            break;

        case 'join_failed':
            showError(data.message || 'Unable to join room');
            break;

        case 'game_start':
            gameMode = data.gameMode;
            currentPlayer = data.currentPlayer || 'X';
            // Set player 2 symbol (opposite of host)
            // Only set if we are player 2 (not host)
            if (!isHost && data.hostSymbol && data.player2Symbol) {
                // We are player 2, get our symbol from host
                mySymbol = data.player2Symbol;
            }
            // Only show game screen if we are player 2 (host already showed it)
            if (!isHost) {
                showScreen('game');
                initializeGame();
                updateDisplay();
            }
            break;

        case 'room_full':
            showError(data.message || 'Room is full.');
            showScreen('connection');
            // Clean up connection
            if (peer) {
                peer.destroy();
                peer = null;
            }
            if (dataConnection) {
                dataConnection.close();
                dataConnection = null;
            }
            break;

        case 'move_made':
            boardState.set(`${data.x},${data.y}`, data.player);
            currentPlayer = data.currentPlayer;
            updateDisplay();
            renderMove(data.x, data.y, data.player);
            break;

        case 'game_over':
            currentPlayer = null;
            showGameOver(data.winner, data.winningCells || []);
            break;

        case 'game_reset':
            // Remove winning highlights
            document.querySelectorAll('.winning').forEach(cell => {
                cell.classList.remove('winning');
            });
            boardState.clear();
            currentPlayer = data.currentPlayer || 'X';
            // Update symbols if provided (for player 2)
            if (data.hostSymbol && data.player2Symbol) {
                // We are player 2, update our symbol
                mySymbol = data.player2Symbol;
            }
            initializeGame();
            updateDisplay();
            break;

        case 'board_state':
            boardState.clear();
            data.board.forEach(move => {
                boardState.set(`${move.x},${move.y}`, move.player);
            });
            currentPlayer = data.currentPlayer;
            updateDisplay();
            renderAllMoves();
            break;

        case 'move_failed':
            showError(data.message || 'Invalid move');
            break;

        case 'error':
            showError(data.message || 'An error occurred');
            break;
    }
}

// WebRTC Peer-to-Peer Functions
function createWebRTCRoom(roomId, gameMode) {
    return new Promise((resolve, reject) => {
        if (typeof Peer === 'undefined') {
            reject(new Error('PeerJS not loaded'));
            return;
        }

        peer = new Peer(roomId, {
            host: '0.peerjs.com',
            port: 443,
            path: '/',
            secure: true
        });

        peer.on('open', (id) => {
            roomId = id;
            resolve(id);
        });

        peer.on('connection', (conn) => {
            // Check if room is already full (2 players: host + player 2)
            if (hasPlayer2) {
                // Room is full, reject new connection
                conn.on('open', () => {
                    conn.send({
                        type: 'room_full',
                        message: 'Room is full.'
                    });
                    conn.close();
                });
                return;
            }

            // Accept connection - this is player 2
            hasPlayer2 = true;
            player2Connection = conn;
            dataConnection = conn;
            setupDataConnection();
        });

        peer.on('error', (err) => {
            if (err.type === 'unavailable-id') {
                // Room ID already taken, generate new one
                const newRoomId = generateRoomId();
                createWebRTCRoom(newRoomId, gameMode).then(resolve).catch(reject);
            } else {
                reject(err);
            }
        });
    });
}

function joinWebRTCRoom(roomId) {
    return new Promise((resolve, reject) => {
        if (typeof Peer === 'undefined') {
            reject(new Error('PeerJS not loaded'));
            return;
        }

        peer = new Peer({
            host: '0.peerjs.com',
            port: 443,
            path: '/',
            secure: true
        });

        peer.on('open', (id) => {
            // Connect to host
            dataConnection = peer.connect(roomId, {
                reliable: true
            });

            if (dataConnection) {
                setupDataConnection();
                resolve();
            } else {
                reject(new Error('Failed to create connection'));
            }
        });

        peer.on('error', (err) => {
            reject(err);
        });
    });
}

function setupDataConnection() {
    if (!dataConnection) return;

    dataConnection.on('open', () => {
        if (isHost && (mySymbol === 'X' || mySymbol === 'O')) {
            // Host: connection established, send game start with symbol info
            const player2Symbol = mySymbol === 'X' ? 'O' : 'X';
            sendWebRTCMessage({
                type: 'game_start',
                gameMode: gameMode,
                currentPlayer: 'X', // Always start with X
                hostSymbol: mySymbol,
                player2Symbol: player2Symbol
            });
            // Host switches to game screen
            currentPlayer = 'X';
            showScreen('game');
            initializeGame();
            updateDisplay();
        }
        // Player 2: wait for game_start message from host (handled in handleMessage)
    });

    dataConnection.on('data', (data) => {
        // Handle move_made from player 2 (if host)
        if (data.type === 'make_move' && isHost) {
            // Host receives move from player 2, process it
            processMoveWebRTC(data.x, data.y, data.player);
        } else {
            // Handle other messages normally
            handleMessage(data);
        }
    });

    dataConnection.on('close', () => {
        if (isHost) {
            // Host: player 2 disconnected, reset flag
            hasPlayer2 = false;
            player2Connection = null;
            showError('Player 2 has left the room');
            // Optionally return to waiting screen or show message
        } else {
            // Player 2: disconnected from host
            showError('Connection lost');
            showScreen('connection');
        }
    });

    dataConnection.on('error', (err) => {
        // Connection error handled silently
    });
}

function sendWebRTCMessage(message) {
    if (dataConnection && dataConnection.open) {
        dataConnection.send(message);
    }
}

function generateRoomId() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function createRoom() {
    const selectedMode = document.querySelector('input[name="gameMode"]:checked').value;
    gameMode = selectedMode;

    // Use WebRTC for peer-to-peer play
    const newRoomId = generateRoomId();

    createWebRTCRoom(newRoomId, selectedMode)
        .then((id) => {
            roomId = id;
            // Random X or O for host (alternate if lastHostSymbol exists)
            if (lastHostSymbol === null) {
                mySymbol = Math.random() < 0.5 ? 'X' : 'O';
            } else {
                // Alternate: if last was X, now is O, and vice versa
                mySymbol = lastHostSymbol === 'X' ? 'O' : 'X';
            }
            lastHostSymbol = mySymbol;
            currentPlayer = 'X'; // Always start with X
            isHost = true; // We created the room, so we are host
            hasPlayer2 = false; // Reset player 2 flag when creating new room
            player2Connection = null;
            handleMessage({
                type: 'host_success',
                roomId: id,
                gameMode: selectedMode,
                localIP: 'WebRTC',
                port: 'P2P'
            });
        })
        .catch((error) => {
            showError('Unable to create room. Please try again.');
        });
}

function joinRoom() {
    const roomIdInput = document.getElementById('roomIdInput').value.trim().toUpperCase();

    if (!roomIdInput) {
        showError('Please enter room ID');
        return;
    }

    // Use WebRTC for peer-to-peer play
    joinWebRTCRoom(roomIdInput)
        .then(() => {
            // Don't set mySymbol or gameMode here - wait for game_start from host
            handleMessage({
                type: 'join_success',
                roomId: roomIdInput,
                currentPlayer: 'X'
            });
        })
        .catch((error) => {
            showError('Unable to join room. Check room ID or try again.');
        });
}

function cancelWaiting() {
    // Reset player 2 flag if host cancels
    if (isHost) {
        hasPlayer2 = false;
        player2Connection = null;
    }
    if (peer) {
        peer.destroy();
        peer = null;
    }
    if (dataConnection) {
        dataConnection.close();
        dataConnection = null;
    }
    showScreen('connection');
}

function leaveGame() {
    // Reset player 2 flag if host leaves
    if (isHost) {
        hasPlayer2 = false;
        player2Connection = null;
    }
    if (peer) {
        peer.destroy();
        peer = null;
    }
    if (dataConnection) {
        dataConnection.close();
        dataConnection = null;
    }
    boardState.clear();

    // Reset AI mode state
    isAiMode = false;
    difficultyLevel = null;

    showScreen('connection');
}

// ===== AI MODE FUNCTIONS =====

function startAiGame() {
    const selectedGameMode = document.querySelector('input[name="aiGameMode"]:checked').value;
    const selectedDifficulty = document.querySelector('input[name="aiDifficulty"]:checked').value;
    isAiMode = true;
    difficultyLevel = selectedDifficulty;
    gameMode = selectedGameMode;
    mySymbol = 'X';
    currentPlayer = 'X';
    roomId = 'AI-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    boardState.clear();
    showScreen('game');
    initializeGame();
    updateDisplay();
}

function botMove() {
    if (currentPlayer !== 'O' || !isAiMode) return;
    setTimeout(() => {
        let move = null;
        switch (difficultyLevel) {
            case 'easy': move = getEasyMove(); break;
            case 'medium': move = getMediumMove(); break;
            case 'hard':
                move = gameMode === '3x3' ? getHardMove3x3() : getHardMoveGomoku();
                break;
        }
        if (move) {
            const { x, y } = move;
            boardState.set(`${x},${y}`, 'O');
            renderMove(x, y, 'O');
            const winResult = checkWin(x, y, 'O');
            if (winResult.won) {
                currentPlayer = null;
                showGameOver('O', winResult.cells);
            } else if (gameMode === '3x3' && boardState.size === 9) {
                currentPlayer = null;
                showGameOver(null, []);
            } else {
                currentPlayer = 'X';
                updateDisplay();
            }
        }
    }, 500);
}


function getEasyMove() {
    // Easy: Luôn chơi có chiến lược, nhưng đôi khi bỏ lỡ việc chặn (30% miss rate)

    if (gameMode === 'gomoku') {
        // Luôn cố gắng thắng nếu có thể
        const winMove = findWinningMove('O');
        if (winMove) return winMove;

        // 70% cơ hội chặn nước thắng của người chơi (4 in a row)
        if (Math.random() < 0.7) {
            const blockWin = findWinningMove('X');
            if (blockWin) return blockWin;
        }

        // 60% cơ hội tạo hoặc chặn Open Three
        if (Math.random() < 0.6) {
            // Thử tạo Open Three cho mình
            const createOpenThree = findOpenThree('O');
            if (createOpenThree) return createOpenThree;

            // Thử chặn Open Three của đối thủ
            const blockOpenThree = findOpenThree('X');
            if (blockOpenThree) return blockOpenThree;
        }

        // Chơi có chiến lược gần quân cờ hiện có (không phải random!)
        if (boardState.size > 0) {
            const smartMove = findSmartGomokuMove();
            if (smartMove) return smartMove;
        }
    } else {
        // 3x3 mode
        const requiredToBlock = 2;

        // Luôn cố gắng thắng
        const winMove = findBlockingMove('O', requiredToBlock);
        if (winMove) return winMove;

        // 70% cơ hội chặn
        if (Math.random() < 0.7) {
            const blockMove = findBlockingMove('X', requiredToBlock);
            if (blockMove) return blockMove;
        }
    }

    // Nếu không thắng/chặn, chơi có chiến lược (không random lung tung)
    return getStrategicMove();
}

function getStrategicMove() {
    // Chơi có chiến lược thay vì hoàn toàn random

    // Với Gomoku, chơi gần quân cờ hiện có
    if (gameMode === 'gomoku' && boardState.size > 0) {
        const smartMove = findSmartGomokuMove();
        if (smartMove) return smartMove;
    }

    // Với 3x3, ưu tiên trung tâm -> góc -> cạnh
    if (gameMode === '3x3') {
        // Trung tâm
        if (!boardState.has('1,1')) return { x: 1, y: 1 };

        // Góc
        const corners = [
            { x: 0, y: 0 }, { x: 2, y: 0 },
            { x: 0, y: 2 }, { x: 2, y: 2 }
        ];
        for (const corner of corners) {
            if (!boardState.has(`${corner.x},${corner.y}`)) return corner;
        }

        // Cạnh
        const edges = [
            { x: 1, y: 0 }, { x: 0, y: 1 },
            { x: 2, y: 1 }, { x: 1, y: 2 }
        ];
        for (const edge of edges) {
            if (!boardState.has(`${edge.x},${edge.y}`)) return edge;
        }
    }

    // Fallback thành random (hiếm khi xảy ra)
    return getRandomMove();
}

function getRandomMove() {
    // Chỉ dùng làm fallback cuối cùng
    const emptyCells = [];
    const maxX = gameMode === '3x3' ? 3 : 30;
    const maxY = gameMode === '3x3' ? 3 : 16;
    for (let y = 0; y < maxY; y++) {
        for (let x = 0; x < maxX; x++) {
            if (!boardState.has(`${x},${y}`)) emptyCells.push({ x, y });
        }
    }
    return emptyCells.length > 0 ? emptyCells[Math.floor(Math.random() * emptyCells.length)] : null;
}

function getMediumMove() {
    const requiredToBlock = gameMode === '3x3' ? 2 : 4;

    // For Gomoku, check for immediate winning move first (4 in a row)
    if (gameMode === 'gomoku') {
        // Check if AI can win in next move
        const aiWinMove = findWinningMove('O');
        if (aiWinMove) return aiWinMove;

        // Check if player is about to win (4 in a row) - MUST block
        const playerWinMove = findWinningMove('X');
        if (playerWinMove) return playerWinMove;

        // Check for Open Three - very important!
        const createOpenThree = findOpenThree('O');
        if (createOpenThree) return createOpenThree;

        const blockOpenThree = findOpenThree('X');
        if (blockOpenThree) return blockOpenThree;
    }

    // Check if we need to block player X
    const blockMove = findBlockingMove('X', requiredToBlock);
    if (blockMove) return blockMove;

    // Check if we can win
    const winMove = findBlockingMove('O', requiredToBlock);
    if (winMove) return winMove;

    // For Gomoku, play near existing pieces
    if (gameMode === 'gomoku' && boardState.size > 0) {
        const smartMove = findSmartGomokuMove();
        if (smartMove) return smartMove;
    }

    // Fallback: chơi có chiến lược thay vì random
    return getStrategicMove();
}

function findBlockingMove(player, required) {
    const directions = [[1, 0], [0, 1], [1, 1], [1, -1]];
    const maxX = gameMode === '3x3' ? 3 : 30;
    const maxY = gameMode === '3x3' ? 3 : 16;
    for (let y = 0; y < maxY; y++) {
        for (let x = 0; x < maxX; x++) {
            if (boardState.has(`${x},${y}`)) continue;
            for (const [dx, dy] of directions) {
                let count = 0;
                for (let i = -required; i <= required; i++) {
                    if (i === 0) continue;
                    const checkX = x + dx * i;
                    const checkY = y + dy * i;
                    if (checkX < 0 || checkX >= maxX || checkY < 0 || checkY >= maxY) continue;
                    if (boardState.get(`${checkX},${checkY}`) === player) count++;
                }
                if (count >= required) return { x, y };
            }
        }
    }
    return null;
}

function findWinningMove(player) {
    // Find if player can win in the next move (has 4 in a row)
    const maxX = 30, maxY = 16;
    const directions = [[1, 0], [0, 1], [1, 1], [1, -1]];

    for (let y = 0; y < maxY; y++) {
        for (let x = 0; x < maxX; x++) {
            if (boardState.has(`${x},${y}`)) continue;

            // Try placing piece here and check if it creates 5 in a row
            for (const [dx, dy] of directions) {
                let count = 1;

                // Count in positive direction
                let checkX = x + dx, checkY = y + dy;
                while (checkX >= 0 && checkX < maxX && checkY >= 0 && checkY < maxY &&
                    boardState.get(`${checkX},${checkY}`) === player) {
                    count++;
                    checkX += dx;
                    checkY += dy;
                }

                // Count in negative direction
                checkX = x - dx;
                checkY = y - dy;
                while (checkX >= 0 && checkX < maxX && checkY >= 0 && checkY < maxY &&
                    boardState.get(`${checkX},${checkY}`) === player) {
                    count++;
                    checkX -= dx;
                    checkY -= dy;
                }

                // If this move creates 4 or more, it's critical
                if (count >= 4) {
                    return { x, y };
                }
            }
        }
    }
    return null;
}

function findOpenThree(player) {
    // Tìm hàng 3 trống 2 đầu (Open Three) - rất nguy hiểm vì có thể thành Open Four
    const maxX = 30, maxY = 16;
    const directions = [[1, 0], [0, 1], [1, 1], [1, -1]];

    for (let y = 0; y < maxY; y++) {
        for (let x = 0; x < maxX; x++) {
            if (boardState.has(`${x},${y}`)) continue;

            // Kiểm tra nếu đặt ở đây tạo/chặn được Open Three
            for (const [dx, dy] of directions) {
                let count = 1;
                let openEnds = 0;

                // Đếm hướng dương
                let checkX = x + dx, checkY = y + dy;
                while (checkX >= 0 && checkX < maxX && checkY >= 0 && checkY < maxY) {
                    if (boardState.get(`${checkX},${checkY}`) === player) {
                        count++;
                        checkX += dx;
                        checkY += dy;
                    } else if (!boardState.has(`${checkX},${checkY}`)) {
                        openEnds++;
                        break;
                    } else {
                        break;
                    }
                }

                // Đếm hướng âm
                checkX = x - dx;
                checkY = y - dy;
                while (checkX >= 0 && checkX < maxX && checkY >= 0 && checkY < maxY) {
                    if (boardState.get(`${checkX},${checkY}`) === player) {
                        count++;
                        checkX -= dx;
                        checkY -= dy;
                    } else if (!boardState.has(`${checkX},${checkY}`)) {
                        openEnds++;
                        break;
                    } else {
                        break;
                    }
                }

                // Open Three: 3 quân liên tiếp với 2 đầu trống
                if (count === 3 && openEnds === 2) {
                    return { x, y };
                }
            }
        }
    }
    return null;
}

function findSmartGomokuMove() {
    // Find a move near existing pieces (within 1-2 cells)
    const nearMoves = [];

    boardState.forEach((_, key) => {
        const [px, py] = key.split(',').map(Number);

        // Check cells within distance 1-2
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                if (dx === 0 && dy === 0) continue;

                const x = px + dx, y = py + dy;
                if (x >= 0 && x < 30 && y >= 0 && y < 16 && !boardState.has(`${x},${y}`)) {
                    const dist = Math.abs(dx) + Math.abs(dy);
                    nearMoves.push({ x, y, dist });
                }
            }
        }
    });

    if (nearMoves.length === 0) return null;

    // Prefer closer moves
    nearMoves.sort((a, b) => a.dist - b.dist);

    // Return one of the closest moves randomly
    const closestDist = nearMoves[0].dist;
    const closestMoves = nearMoves.filter(m => m.dist === closestDist);

    return closestMoves[Math.floor(Math.random() * closestMoves.length)];
}

function getHardMove3x3() {
    let bestScore = -Infinity;
    let bestMove = null;
    for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 3; x++) {
            if (!boardState.has(`${x},${y}`)) {
                boardState.set(`${x},${y}`, 'O');
                const score = minimax(boardState, 0, false, -Infinity, Infinity);
                boardState.delete(`${x},${y}`);
                if (score > bestScore) { bestScore = score; bestMove = { x, y }; }
            }
        }
    }
    return bestMove || getRandomMove();
}

function minimax(board, depth, isMaximizing, alpha, beta) {
    if (checkWinner(board, 'O')) return 10 - depth;
    if (checkWinner(board, 'X')) return depth - 10;
    let isFull = true;
    for (let y = 0; y < 3 && isFull; y++) {
        for (let x = 0; x < 3; x++) {
            if (!board.has(`${x},${y}`)) { isFull = false; break; }
        }
    }
    if (isFull) return 0;
    if (isMaximizing) {
        let maxScore = -Infinity;
        for (let y = 0; y < 3; y++) {
            for (let x = 0; x < 3; x++) {
                if (!board.has(`${x},${y}`)) {
                    board.set(`${x},${y}`, 'O');
                    maxScore = Math.max(maxScore, minimax(board, depth + 1, false, alpha, beta));
                    board.delete(`${x},${y}`);
                    alpha = Math.max(alpha, maxScore);
                    if (beta <= alpha) break;
                }
            }
        }
        return maxScore;
    } else {
        let minScore = Infinity;
        for (let y = 0; y < 3; y++) {
            for (let x = 0; x < 3; x++) {
                if (!board.has(`${x},${y}`)) {
                    board.set(`${x},${y}`, 'X');
                    minScore = Math.min(minScore, minimax(board, depth + 1, true, alpha, beta));
                    board.delete(`${x},${y}`);
                    beta = Math.min(beta, minScore);
                    if (beta <= alpha) break;
                }
            }
        }
        return minScore;
    }
}

function checkWinner(board, player) {
    for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 3; x++) {
            if (board.get(`${x},${y}`) === player && checkWinFrom(board, x, y, player, 3).won) return true;
        }
    }
    return false;
}

function checkWinFrom(board, x, y, player, required) {
    const directions = [[[0, 1], [0, -1]], [[1, 0], [-1, 0]], [[1, 1], [-1, -1]], [[1, -1], [-1, 1]]];
    for (const direction of directions) {
        let count = 1;
        for (const [dx, dy] of direction) {
            let checkX = x + dx, checkY = y + dy;
            while (board.get(`${checkX},${checkY}`) === player) {
                count++; checkX += dx; checkY += dy;
            }
        }
        if (count >= required) return { won: true, cells: [] };
    }
    return { won: false, cells: [] };
}

function getHardMoveGomoku() {
    // Check for immediate win first
    const winMove = findWinningMove('O');
    if (winMove) return winMove;

    // Check if must block player's win
    const blockWin = findWinningMove('X');
    if (blockWin) return blockWin;

    // Heuristic-based evaluation for Gomoku
    let bestScore = -Infinity;
    let bestMove = null;
    const candidates = getGomokuCandidates();

    for (const candidate of candidates) {
        const x = candidate.x;
        const y = candidate.y;
        // Evaluate this position for both offense and defense
        const offenseScore = evaluateGomokuPosition(x, y, 'O');
        const defenseScore = evaluateGomokuPosition(x, y, 'X');

        // Prioritize defense slightly more (1.2x weight)
        const score = offenseScore + (defenseScore * 1.2);

        if (score > bestScore) {
            bestScore = score;
            bestMove = { x: x, y: y };
        }
    }

    return bestMove || getRandomMove();
}

function getGomokuCandidates() {
    if (boardState.size === 0) {
        // First move - center area  
        return [{ x: 15, y: 8 }, { x: 14, y: 8 }, { x: 16, y: 8 }, { x: 15, y: 7 }, { x: 15, y: 9 }];
    }

    // If only one piece on board (player moved first), respond adjacent
    if (boardState.size === 1) {
        const firstMove = Array.from(boardState.keys())[0];
        const [px, py] = firstMove.split(',').map(Number);

        // Return adjacent cells to first move
        const adjacent = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const x = px + dx, y = py + dy;
                if (x >= 0 && x < 30 && y >= 0 && y < 16) {
                    adjacent.push({ x, y, priority: 1 });
                }
            }
        }
        return adjacent;
    }

    // Get cells within 2-cell radius, prioritizing closer cells
    const candidateMap = new Map();

    boardState.forEach((_, key) => {
        const parts = key.split(',');
        const x = Number(parts[0]);
        const y = Number(parts[1]);

        // Priority 1: Adjacent cells (distance 1)
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const newX = x + dx;
                const newY = y + dy;
                if (newX >= 0 && newX < 30 && newY >= 0 && newY < 16 && !boardState.has(newX + ',' + newY)) {
                    const cellKey = newX + ',' + newY;
                    if (!candidateMap.has(cellKey)) {
                        candidateMap.set(cellKey, { x: newX, y: newY, priority: 1 });
                    }
                }
            }
        }

        // Priority 2: Distance 2 cells
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) continue;
                const newX = x + dx;
                const newY = y + dy;
                if (newX >= 0 && newX < 30 && newY >= 0 && newY < 16 && !boardState.has(newX + ',' + newY)) {
                    const cellKey = newX + ',' + newY;
                    if (!candidateMap.has(cellKey)) {
                        candidateMap.set(cellKey, { x: newX, y: newY, priority: 2 });
                    }
                }
            }
        }
    });

    // Convert to array and sort by priority (closer cells first)
    const candidates = Array.from(candidateMap.values());
    candidates.sort(function (a, b) { return a.priority - b.priority; });

    // Giới hạn tối đa 30 candidates để tối ưu performance
    return candidates.slice(0, 30);
}

function evaluateGomokuPosition(x, y, player) {
    const directions = [[1, 0], [0, 1], [1, 1], [1, -1]];
    let totalScore = 0;

    for (const [dx, dy] of directions) {
        let count = 1;
        let openEnds = 0;
        let blocked = 0;

        // Check positive direction
        let checkX = x + dx, checkY = y + dy;
        let consecutiveCount = 0;
        while (checkX >= 0 && checkX < 30 && checkY >= 0 && checkY < 16) {
            if (boardState.get(`${checkX},${checkY}`) === player) {
                count++;
                consecutiveCount++;
                checkX += dx;
                checkY += dy;
            } else if (!boardState.has(`${checkX},${checkY}`)) {
                openEnds++;
                break;
            } else {
                blocked++;
                break;
            }
        }

        // Check negative direction
        checkX = x - dx;
        checkY = y - dy;
        while (checkX >= 0 && checkX < 30 && checkY >= 0 && checkY < 16) {
            if (boardState.get(`${checkX},${checkY}`) === player) {
                count++;
                checkX -= dx;
                checkY -= dy;
            } else if (!boardState.has(`${checkX},${checkY}`)) {
                openEnds++;
                break;
            } else {
                blocked++;
                break;
            }
        }

        // Enhanced scoring based on patterns - ưu tiên Open patterns
        let score = 0;
        if (count >= 5) {
            score = 1000000; // Winning move - highest priority
        } else if (count === 4) {
            if (openEnds === 2) {
                score = 500000; // Open four - chắc chắn thắng lượt sau!
            } else if (openEnds === 1) {
                score = 8000; // Half-open four - strong threat
            } else {
                score = 200; // Blocked four - weak
            }
        } else if (count === 3) {
            if (openEnds === 2) {
                score = 15000; // Open three - CỰC KỲ QUAN TRỌNG! Có thể thành Open Four
            } else if (openEnds === 1) {
                score = 1500; // Half-open three
            } else {
                score = 100; // Blocked three
            }
        } else if (count === 2) {
            if (openEnds === 2) {
                score = 500; // Open two - good for building
            } else if (openEnds === 1) {
                score = 150; // Half-open two
            } else {
                score = 10; // Blocked two
            }
        } else if (count === 1) {
            score = openEnds === 2 ? 20 : 5;
        }

        totalScore += score;
    }

    return totalScore;
}

// ===== END AI MODE FUNCTIONS =====


// 3x3 Board Functions
function initialize3x3Board() {
    const grid = document.querySelector('.board-grid');
    grid.innerHTML = '';
    for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 3; x++) {
            const cell = document.createElement('button');
            cell.className = 'board-cell';
            cell.dataset.x = x;
            cell.dataset.y = y;
            cell.addEventListener('click', () => makeMove(x, y));
            grid.appendChild(cell);
        }
    }
}

// 30x16 Gomoku Board Functions (30 cột x 16 hàng)
function initialize30x16Board() {
    const grid = document.getElementById('boardGrid16x16');
    if (!grid) return;

    grid.innerHTML = '';
    for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 30; x++) {
            const cell = document.createElement('button');
            cell.className = 'gomoku-cell-16x16';
            cell.dataset.x = x;
            cell.dataset.y = y;
            cell.addEventListener('click', () => makeMove(x, y));
            grid.appendChild(cell);
        }
    }
}

function initializeGame() {
    if (gameMode === '3x3') {
        document.getElementById('gameLayout3x3').style.display = 'flex';
        document.getElementById('gameLayoutGomoku').style.display = 'none';
        initialize3x3Board();
        renderAllMoves();
    } else {
        document.getElementById('gameLayout3x3').style.display = 'none';
        document.getElementById('gameLayoutGomoku').style.display = 'flex';
        initialize30x16Board();
        renderAllMoves();
    }
    updateDisplay();
}

function makeMove(x, y) {
    if (!roomId && !isAiMode) return;
    if (currentPlayer !== mySymbol) {
        showError('Not your turn!');
        return;
    }
    if (boardState.has(`${x},${y}`)) {
        return; // Cell already occupied
    }

    // Validate move
    if (gameMode === '3x3') {
        if (x < 0 || x >= 3 || y < 0 || y >= 3) {
            showError('Invalid move');
            return;
        }
    } else if (gameMode === 'gomoku') {
        if (x < 0 || x >= 30 || y < 0 || y >= 16) {
            showError('Invalid move');
            return;
        }
    }

    // AI Mode: Process move directly
    if (isAiMode) {
        boardState.set(`${x},${y}`, mySymbol);
        renderMove(x, y, mySymbol);

        // Check win condition
        const winResult = checkWin(x, y, mySymbol);

        if (winResult.won) {
            currentPlayer = null;
            showGameOver(mySymbol, winResult.cells);
        } else if (gameMode === '3x3' && boardState.size === 9) {
            currentPlayer = null;
            showGameOver(null, []);
        } else {
            // Switch to AI's turn
            currentPlayer = 'O';
            updateDisplay();
            // Trigger AI move after delay
            botMove();
        }
        return;
    }

    // WebRTC: Host processes all moves, Player 2 sends moves to host
    if (isHost) {
        // Host processes move directly
        processMoveWebRTC(x, y, mySymbol);
    } else {
        // Player 2 sends move to host
        sendWebRTCMessage({
            type: 'make_move',
            x: x,
            y: y,
            player: mySymbol
        });
    }
}

// WebRTC game logic (host side)
function processMoveWebRTC(x, y, player) {
    // Make the move
    boardState.set(`${x},${y}`, player);

    // Check win condition
    const winResult = checkWin(x, y, player);

    if (winResult.won) {
        // Game over - player wins
        currentPlayer = null;
        sendWebRTCMessage({
            type: 'move_made',
            x: x,
            y: y,
            player: player,
            currentPlayer: null
        });
        sendWebRTCMessage({
            type: 'game_over',
            winner: player,
            winningCells: winResult.cells
        });
        renderMove(x, y, player);
        showGameOver(player, winResult.cells);
    } else if (gameMode === '3x3' && boardState.size === 9) {
        // Draw for 3x3
        currentPlayer = null;
        sendWebRTCMessage({
            type: 'move_made',
            x: x,
            y: y,
            player: player,
            currentPlayer: null
        });
        sendWebRTCMessage({
            type: 'game_over',
            winner: null,
            winningCells: []
        });
        renderMove(x, y, player);
        showGameOver(null, []);
    } else {
        // Switch turn
        currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
        sendWebRTCMessage({
            type: 'move_made',
            x: x,
            y: y,
            player: player,
            currentPlayer: currentPlayer
        });
        renderMove(x, y, player);
    }

    // Always update display after move
    updateDisplay();
}

// Check win condition (client side)
function checkWin(x, y, player) {
    const directions = [
        [[0, 1], [0, -1]],   // Horizontal
        [[1, 0], [-1, 0]],   // Vertical
        [[1, 1], [-1, -1]],  // Diagonal \
        [[1, -1], [-1, 1]]   // Diagonal /
    ];

    const required = gameMode === '3x3' ? 3 : 5;

    for (const direction of directions) {
        let count = 1;
        const cells = [{ x, y }];

        // Check both directions
        for (const [dx, dy] of direction) {
            let checkX = x + dx;
            let checkY = y + dy;

            while (boardState.get(`${checkX},${checkY}`) === player) {
                count++;
                cells.push({ x: checkX, y: checkY });
                checkX += dx;
                checkY += dy;
            }
        }

        if (count >= required) {
            return { won: true, cells: cells };
        }
    }

    return { won: false, cells: [] };
}

// Helper function to render icon in a cell
function renderIconInCell(cell, player) {
    if (!cell) return;
    // Clear cell and remove old icon
    cell.textContent = '';
    const oldIcon = cell.querySelector('.player-icon');
    if (oldIcon) oldIcon.remove();
    // Create and add new icon
    const img = document.createElement('img');
    img.src = chrome.runtime.getURL(`icons/${player.toLowerCase()}.png`);
    img.alt = player;
    img.className = 'player-icon';
    cell.appendChild(img);
    cell.classList.add('occupied', player.toLowerCase());
}

function renderMove(x, y, player) {
    const selector = gameMode === '3x3'
        ? `.board-cell[data-x="${x}"][data-y="${y}"]`
        : `.gomoku-cell-16x16[data-x="${x}"][data-y="${y}"]`;
    const cell = document.querySelector(selector);
    renderIconInCell(cell, player);
}

function renderAllMoves() {
    const cellSelector = gameMode === '3x3' ? '.board-cell' : '.gomoku-cell-16x16';
    boardState.forEach((player, key) => {
        const [x, y] = key.split(',').map(Number);
        const cell = document.querySelector(`${cellSelector}[data-x="${x}"][data-y="${y}"]`);
        renderIconInCell(cell, player);
    });
}

// Removed infinite board functions - using static 16x16 board instead

// Helper function to create icon element
function createPlayerIcon(symbol) {
    const img = document.createElement('img');
    img.src = chrome.runtime.getURL(`icons/${symbol.toLowerCase()}.png`);
    img.alt = symbol;
    img.className = 'player-icon-header';
    return img;
}

// Helper function to update element with icon
function updateElementWithIcon(element, symbol) {
    if (!element) return;
    // Clear existing content
    element.textContent = '';
    // Remove old icon if exists
    const oldIcon = element.querySelector('.player-icon-header');
    if (oldIcon) oldIcon.remove();
    // Add new icon
    if (symbol && (symbol === 'X' || symbol === 'O')) {
        const icon = createPlayerIcon(symbol);
        element.appendChild(icon);
        element.className = `player-symbol-inline ${symbol.toLowerCase()}`;
    } else {
        element.textContent = symbol || '-';
    }
}

function updateDisplay() {
    // Update current player display with icons
    const playerDisplay = document.getElementById('currentPlayerDisplay');
    const playerDisplayGomoku = document.getElementById('currentPlayerDisplayGomoku');
    const playerDisplay3x3 = document.getElementById('currentPlayerDisplay3x3');

    if (currentPlayer) {
        updateElementWithIcon(playerDisplay, currentPlayer);
        updateElementWithIcon(playerDisplayGomoku, currentPlayer);
        updateElementWithIcon(playerDisplay3x3, currentPlayer);
    } else {
        if (playerDisplay) playerDisplay.textContent = '-';
        if (playerDisplayGomoku) playerDisplayGomoku.textContent = '-';
        if (playerDisplay3x3) playerDisplay3x3.textContent = '-';
    }

    // Update your symbol with icons
    if (mySymbol) {
        const yourSymbolDisplay = document.getElementById('yourSymbolDisplay');
        const yourSymbolDisplay3x3 = document.getElementById('yourSymbolDisplay3x3');
        updateElementWithIcon(yourSymbolDisplay, mySymbol);
        updateElementWithIcon(yourSymbolDisplay3x3, mySymbol);
    }

    // Update game mode badge
    const modeBadge = document.getElementById('gameModeBadge');
    if (modeBadge) {
        modeBadge.textContent = gameMode === '3x3' ? 'Tic-Tac-Toe 3x3' : 'Gomoku';
    }

    // Update room ID
    const roomIdSmall = document.getElementById('roomIdSmall');
    const roomIdSidebar = document.getElementById('roomIdSidebar');
    const roomIdSidebar3x3 = document.getElementById('roomIdSidebar3x3');
    if (roomId) {
        if (roomIdSmall) roomIdSmall.textContent = roomId;
        if (roomIdSidebar) roomIdSidebar.textContent = roomId;
        if (roomIdSidebar3x3) roomIdSidebar3x3.textContent = roomId;
    }

}

// Highlight winning cells with animation
function highlightWinningCells(winningCells) {
    if (!winningCells || winningCells.length === 0) return;

    // Highlight cells one by one with delay for animation effect
    winningCells.forEach(({ x, y }, index) => {
        setTimeout(() => {
            let cell = null;
            if (gameMode === '3x3') {
                cell = document.querySelector(`.board-cell[data-x="${x}"][data-y="${y}"]`);
            } else {
                cell = document.querySelector(`.gomoku-cell-16x16[data-x="${x}"][data-y="${y}"]`);
            }
            if (cell) {
                cell.classList.add('winning');
            }
        }, index * 100); // 100ms delay between each cell
    });
}

function showGameOver(winner, winningCells) {
    const modal = document.getElementById('gameOverModal');
    const title = document.getElementById('gameOverTitle');
    const message = document.getElementById('gameOverMessage');

    // First, highlight winning cells
    if (winningCells && winningCells.length > 0) {
        highlightWinningCells(winningCells);
    }

    // Prepare modal content
    if (winner === 'draw' || winner === null) {
        title.textContent = 'Draw!';
        message.textContent = 'No winner.';
    } else {
        if (isAiMode) {
            // AI mode messages
            if (winner === 'X') {
                title.textContent = 'You Win! 🎉';
                message.textContent = 'Congratulations! You beat the AI!';
            } else {
                title.textContent = 'AI Wins! 🤖';
                message.textContent = 'Better luck next time!';
            }
        } else {
            // Multiplayer messages
            title.textContent = `${winner} Wins!`;
            message.textContent = `Player ${winner} wins!`;
        }
    }

    // Show modal after highlighting animation completes
    // Delay = number of winning cells * 100ms + 300ms extra for visibility
    const delay = winningCells && winningCells.length > 0
        ? (winningCells.length * 100) + 300
        : 300;

    setTimeout(() => {
        modal.classList.add('show');
    }, delay);
}

function hideModal() {
    document.getElementById('gameOverModal').classList.remove('show');
}

function resetGame() {
    if (!roomId && !isAiMode) return;

    // Remove winning highlights
    document.querySelectorAll('.winning').forEach(cell => {
        cell.classList.remove('winning');
    });

    // Reset board state
    boardState.clear();
    currentPlayer = 'X';

    // Alternate X/O for host or AI mode
    if (isAiMode) {
        // AI mode: keep player as X, AI as O
        mySymbol = 'X';
        currentPlayer = 'X';
    } else if (mySymbol === 'X' || mySymbol === 'O') {
        // Host: alternate symbol
        mySymbol = mySymbol === 'X' ? 'O' : 'X';
        lastHostSymbol = mySymbol;
        // Determine player 2 symbol (opposite of host)
        const player2Symbol = mySymbol === 'X' ? 'O' : 'X';

        if (dataConnection && dataConnection.open) {
            // Send reset with new symbols
            sendWebRTCMessage({
                type: 'game_reset',
                currentPlayer: currentPlayer,
                hostSymbol: mySymbol,
                player2Symbol: player2Symbol
            });
        }
    } else {
        // Player 2: wait for reset message with new symbol
        if (dataConnection && dataConnection.open) {
            sendWebRTCMessage({
                type: 'game_reset',
                currentPlayer: currentPlayer
            });
        }
    }

    // Re-render board
    initializeGame();
    updateDisplay();
    hideModal();
}

function showError(message) {
    const errorDiv = document.getElementById('joinError');
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.classList.add('show');
        setTimeout(() => {
            errorDiv.classList.remove('show');
        }, 5000);
    } else {
        alert(message);
    }
}

