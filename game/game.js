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

// Removed infinite board state - using static 16x16 board

// DOM Elements
const screens = {
    connection: document.getElementById('connectionScreen'),
    host: document.getElementById('hostScreen'),
    waiting: document.getElementById('waitingScreen'),
    join: document.getElementById('joinScreen'),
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
    showScreen('connection');
}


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
    if (!roomId) return;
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
        title.textContent = `${winner} Wins!`;
        message.textContent = `Player ${winner} wins!`;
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
    if (!roomId) return;
    
    // Remove winning highlights
    document.querySelectorAll('.winning').forEach(cell => {
        cell.classList.remove('winning');
    });
    
    // Reset board state
    boardState.clear();
    currentPlayer = 'X';
    
    // Alternate X/O for host
    if (mySymbol === 'X' || mySymbol === 'O') {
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

