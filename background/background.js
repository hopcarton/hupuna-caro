// Background Service Worker - Manages game state
// Uses Chrome Extension Messaging API to communicate with extension pages

// Game state
let gameRooms = new Map(); // roomId -> GameRoom
let pageConnections = new Map(); // connectionId -> {tabId, type}

// Generate unique connection ID for extension pages
let connectionCounter = 0;
function getConnectionId(sender) {
    if (sender.tab?.id) {
        return `tab_${sender.tab.id}`;
    }
    // For extension pages, use a unique ID
    if (!sender.pageId) {
        sender.pageId = `page_${++connectionCounter}_${Date.now()}`;
    }
    return sender.pageId;
}

class GameRoom {
    constructor(roomId, hostConnectionId, gameMode) {
        this.roomId = roomId;
        this.hostConnectionId = hostConnectionId;
        this.player2ConnectionId = null;
        this.gameMode = gameMode; // '3x3' or 'gomoku'
        this.board = new Map(); // Map<string, string> - key: "x,y", value: "X" or "O"
        this.currentPlayer = 'X';
        this.gameStatus = 'waiting'; // 'waiting', 'playing', 'finished'
        this.winner = null;
        this.lastMove = null;
    }

    addPlayer(connectionId) {
        if (!this.player2ConnectionId) {
            this.player2ConnectionId = connectionId;
            this.gameStatus = 'playing';
            this.broadcast({
                type: 'game_start',
                gameMode: this.gameMode,
                currentPlayer: this.currentPlayer
            });
            return true;
        }
        return false;
    }

    removePlayer(connectionId) {
        if (this.hostConnectionId === connectionId) {
            this.hostConnectionId = null;
        }
        if (this.player2ConnectionId === connectionId) {
            this.player2ConnectionId = null;
        }
    }

    isFull() {
        return this.hostConnectionId && this.player2ConnectionId;
    }

    getPlayerSymbol(connectionId) {
        if (connectionId === this.hostConnectionId) return 'X';
        if (connectionId === this.player2ConnectionId) return 'O';
        return null;
    }

    makeMove(connectionId, x, y) {
        // Check if it's player's turn
        const playerSymbol = this.getPlayerSymbol(connectionId);
        if (playerSymbol !== this.currentPlayer) {
            return { success: false, message: 'Not your turn' };
        }

        // Check if game is in playing state
        if (this.gameStatus !== 'playing') {
            return { success: false, message: 'Game not started' };
        }

        // Check if cell is empty
        const key = `${x},${y}`;
        if (this.board.has(key)) {
            return { success: false, message: 'Cell already occupied' };
        }

        // Validate move based on game mode
        if (this.gameMode === '3x3') {
            if (x < 0 || x >= 3 || y < 0 || y >= 3) {
                return { success: false, message: 'Invalid move for 3x3 board' };
            }
        } else if (this.gameMode === 'gomoku') {
            // 30x16 board validation (30 cột x 16 hàng)
            if (x < 0 || x >= 30 || y < 0 || y >= 16) {
                return { success: false, message: 'Invalid move for 30x16 board' };
            }
        }

        // Make the move
        this.board.set(key, this.currentPlayer);
        this.lastMove = { x, y, player: this.currentPlayer };

        // Check win condition
        const winResult = this.checkWin(x, y, this.currentPlayer);
        
        if (winResult.won) {
            this.gameStatus = 'finished';
            this.winner = this.currentPlayer;
            this.broadcast({
                type: 'game_over',
                winner: this.currentPlayer,
                winningCells: winResult.winningCells
            });
        } else if (this.gameMode === '3x3' && this.board.size === 9) {
            // Draw for 3x3
            this.gameStatus = 'finished';
            this.broadcast({
                type: 'game_over',
                winner: 'draw'
            });
        } else {
            // Switch turn
            this.currentPlayer = this.currentPlayer === 'X' ? 'O' : 'X';
            this.broadcast({
                type: 'move_made',
                x, y,
                player: this.lastMove.player,
                currentPlayer: this.currentPlayer
            });
        }

        return { success: true };
    }

    checkWin(x, y, player) {
        const directions = [
            [1, 0],   // horizontal
            [0, 1],   // vertical
            [1, 1],   // diagonal \
            [1, -1]   // diagonal /
        ];

        const requiredLength = this.gameMode === '3x3' ? 3 : 5;

        for (const [dx, dy] of directions) {
            let count = 1;
            let winningCells = [{ x, y }];

            // Check positive direction
            for (let i = 1; i < requiredLength; i++) {
                const nx = x + dx * i;
                const ny = y + dy * i;
                const key = `${nx},${ny}`;
                if (this.board.get(key) === player) {
                    count++;
                    winningCells.push({ x: nx, y: ny });
                } else {
                    break;
                }
            }

            // Check negative direction
            for (let i = 1; i < requiredLength; i++) {
                const nx = x - dx * i;
                const ny = y - dy * i;
                const key = `${nx},${ny}`;
                if (this.board.get(key) === player) {
                    count++;
                    winningCells.unshift({ x: nx, y: ny });
                } else {
                    break;
                }
            }

            if (count >= requiredLength) {
                return { won: true, winningCells };
            }
        }

        return { won: false, winningCells: [] };
    }

    reset() {
        this.board.clear();
        this.currentPlayer = 'X';
        this.gameStatus = 'playing';
        this.winner = null;
        this.lastMove = null;
        this.broadcast({
            type: 'game_reset',
            currentPlayer: this.currentPlayer
        });
    }

    broadcast(message) {
        // Send to host
        if (this.hostConnectionId) {
            sendToConnection(this.hostConnectionId, message);
        }
        // Send to player 2
        if (this.player2ConnectionId) {
            sendToConnection(this.player2ConnectionId, message);
        }
    }
}

// Helper function to send message to a connection
function sendToConnection(connectionId, message) {
    if (connectionId.startsWith('tab_')) {
        // It's a tab, use tabs.sendMessage
        const tabId = parseInt(connectionId.replace('tab_', ''));
        chrome.tabs.sendMessage(tabId, { type: 'game_message', data: message }).catch(() => {});
    } else {
        // It's an extension page - use chrome.storage to broadcast
        // Extension pages will listen to storage changes
        chrome.storage.local.set({
            [`game_message_${connectionId}`]: {
                data: message,
                timestamp: Date.now()
            }
        }).catch(() => {});
        
        // Also try direct message (may not work but worth trying)
        chrome.runtime.sendMessage({ 
            type: 'game_message', 
            data: message,
            targetConnection: connectionId 
        }).catch(() => {});
    }
}

function generateRoomId() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Get local IP address (simplified - will use localhost for extension)
function getLocalIP() {
    return 'localhost';
}

// Listen for messages from extension pages and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const connectionId = getConnectionId(sender);
    
    // Handle ping to get connection ID
    if (message.type === 'ping') {
        sendResponse({ connectionId: connectionId, type: 'ping_response' });
        return true;
    }
    
    // Handle broadcast messages
    if (message.type === 'game_message' && message.targetConnection) {
        // This is a broadcast, all pages should check if they're the target
        // Pages will handle this themselves via chrome.runtime.onMessage
        return true;
    }

    switch (message.type) {
        case 'host_game':
            const roomId = generateRoomId();
            const gameMode = message.gameMode || 'gomoku';
            const room = new GameRoom(roomId, connectionId, gameMode);
            gameRooms.set(roomId, room);
            pageConnections.set(connectionId, { roomId, isHost: true });
            
            sendResponse({
                type: 'host_success',
                roomId: roomId,
                gameMode: gameMode,
                localIP: getLocalIP(),
                port: 'extension'
            });
            break;

        case 'join_game':
            const joinRoomId = message.roomId?.trim().toUpperCase();
            const joinRoom = gameRooms.get(joinRoomId);
            if (!joinRoom) {
                sendResponse({
                    type: 'join_failed',
                    message: 'Room not found'
                });
                break;
            }
            
            if (joinRoom.isFull()) {
                sendResponse({
                    type: 'join_failed',
                    message: 'Room is full'
                });
                break;
            }
            
            joinRoom.addPlayer(connectionId);
            pageConnections.set(connectionId, { roomId: joinRoomId, isHost: false });
            sendResponse({
                type: 'join_success',
                roomId: joinRoomId,
                gameMode: joinRoom.gameMode,
                currentPlayer: joinRoom.currentPlayer
            });
            // Notify host
            joinRoom.broadcast({ type: 'player_joined' });
            break;

        case 'make_move':
            const moveRoomId = message.roomId;
            const moveRoom = gameRooms.get(moveRoomId);
            if (moveRoom) {
                const result = moveRoom.makeMove(connectionId, message.x, message.y);
                if (!result.success) {
                    sendResponse({
                        type: 'move_failed',
                        message: result.message
                    });
                } else {
                    sendResponse({ type: 'move_success' });
                }
            }
            break;

        case 'reset_game':
            const resetRoomId = message.roomId;
            const resetRoom = gameRooms.get(resetRoomId);
            if (resetRoom) {
                resetRoom.reset();
            }
            sendResponse({ type: 'reset_success' });
            break;

        case 'get_board_state':
            const stateRoomId = message.roomId;
            const stateRoom = gameRooms.get(stateRoomId);
            if (stateRoom) {
                const boardArray = Array.from(stateRoom.board.entries()).map(([key, value]) => {
                    const [x, y] = key.split(',').map(Number);
                    return { x, y, player: value };
                });
                sendResponse({
                    type: 'board_state',
                    board: boardArray,
                    currentPlayer: stateRoom.currentPlayer,
                    gameStatus: stateRoom.gameStatus
                });
            }
            break;
    }

    return true; // Keep message channel open for async response
});

// Clean up when tabs are closed
chrome.tabs.onRemoved.addListener((tabId) => {
    const connectionId = `tab_${tabId}`;
    cleanupConnection(connectionId);
});

// Cleanup connection helper
function cleanupConnection(connectionId) {
    const connInfo = pageConnections.get(connectionId);
    if (connInfo) {
        const room = gameRooms.get(connInfo.roomId);
        if (room) {
            room.removePlayer(connectionId);
            if (!room.hostConnectionId && !room.player2ConnectionId) {
                gameRooms.delete(connInfo.roomId);
            }
        }
        pageConnections.delete(connectionId);
    }
}

// Initialize

