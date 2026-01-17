# Tic-Tac-Toe & Gomoku - Chrome Extension Game

**Version 2.0.0** - Multiplayer & AI Edition

A beautiful Chrome Extension game supporting both **multiplayer** (LAN/WebRTC) and **single-player AI** modes for Tic-Tac-Toe (3x3) and Gomoku (5-in-a-row on 30x16 board).

---

## 🎮 Game Modes

### 1. Multiplayer (LAN via WebRTC)
- **Create Room**: Host a game and share room ID with friends
- **Join Room**: Enter room ID to join a friend's game
- Real-time peer-to-peer gameplay over local network
- No server required - direct P2P connection

### 2. Single Player (AI)
- **Play with AI**: Challenge the computer
- **3 Difficulty Levels**:
  - **Easy**: Strategic play with frequent mistakes (70% smart, 30% random)
  - **Medium**: Challenging AI with rare mistakes (90% smart, 10% random)
  - **Hard**: Perfect play - Minimax for 3x3, advanced heuristics for Gomoku

---

## 🎯 Features

✅ **Two Game Variants**
- Tic-Tac-Toe 3x3 (3-in-a-row to win)
- Gomoku 30x16 board (5-in-a-row to win)

✅ **Beautiful UI**
- Modern dark theme with gradients
- Smooth animations and transitions
- Responsive design
- Player icons for X and O

✅ **Smart AI**
- Pattern recognition and threat detection
- Strategic positioning near existing pieces
- Balanced offense and defense

✅ **Complete Gameplay**
- Win/draw detection with highlighting
- Play again functionality
- Room info display
- Turn indicator

---

## 📦 Installation

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (top right)
4. Click "Load unpacked"
5. Select the extension folder

---

## 🎲 How to Play

### Multiplayer Mode
1. Click extension icon to open game
2. Click "🌐 Create Room" to host
3. Choose game mode (3x3 or Gomoku)
4. Share the room ID with your friend
5. Friend clicks "🔗 Join Room" and enters the ID
6. Play!

### AI Mode
1. Click extension icon to open game
2. Click "🤖 Play with AI"
3. Choose game mode (3x3 or Gomoku)
4. Select difficulty (Easy/Medium/Hard)
5. Click "Start Game"
6. You are always X, AI is O
7. Challenge yourself!

---

## 🛠️ Technical Details

- **Framework**: Vanilla JavaScript, HTML5, CSS3
- **Multiplayer**: PeerJS (WebRTC) for P2P connection
- **AI Algorithms**:
  - Minimax with alpha-beta pruning (3x3)
  - Heuristic evaluation with pattern scoring (Gomoku)
  - Threat detection and blocking
- **Manifest**: Chrome Extension Manifest V3
- **Icons**: Custom X and O player icons

---

## 📝 Game Rules

### Tic-Tac-Toe (3x3)
- 3x3 grid
- Get 3 in a row (horizontal, vertical, or diagonal) to win
- Draw if board fills with no winner

### Gomoku (30x16)
- 30 columns × 16 rows board
- Get 5 in a row (horizontal, vertical, or diagonal) to win
- Unlimited moves until someone wins

---

## 🎨 AI Difficulty Explained

| Difficulty | Strategy | Miss Rate | Best For |
|------------|----------|-----------|----------|
| **Easy** | 70% smart play, intentionally misses blocks 50% of the time | High | Beginners, learning the game |
| **Medium** | 90% smart play, rarely misses | Low | Intermediate players |
| **Hard** | 100% optimal play, never misses | None | Advanced players, serious challenge |

---

## 🔧 Development

### Project Structure
```
├── manifest.json          # Extension manifest
├── background/
│   └── background.js      # Service worker (multiplayer state)
├── popup/
│   ├── popup.html        # Extension popup
│   └── popup.js          
├── game/
│   ├── index.html        # Game UI
│   ├── game.js           # Game logic & AI
│   ├── style.css         # Styling
│   └── peerjs.min.js     # WebRTC library
└── icons/                # Game icons
```

### Key Functions
- `startAiGame()` - Initialize AI mode
- `botMove()` - AI move controller
- `getEasyMove()` / `getMediumMove()` / `getHardMove3x3()` / `getHardMoveGomoku()` - AI difficulty algorithms
- `findWinningMove()` - Detect critical threats
- `evaluateGomokuPosition()` - Heuristic scoring for Gomoku

---

## 📄 Version History

### Version 2.0.0 (2026-01-17)
- ✨ Added AI mode with 3 difficulty levels
- ✨ Implemented Minimax algorithm for 3x3
- ✨ Implemented heuristic evaluation for Gomoku
- ✨ Strategic AI with configurable error rates
- � Updated UI with AI mode button and difficulty selection
- 📝 Updated all documentation

### Version 1.0.0 (Initial Release)
- 🎮 Multiplayer mode via WebRTC (P2P)
- 🎯 Two game modes: 3x3 and Gomoku
- 🎨 Beautiful dark theme UI
- ✅ Complete game logic with win detection

---

## 📦 Về Hupuna Group

**Công ty Cổ phần Hupuna Group** là đơn vị hàng đầu trong lĩnh vực **sản xuất và in ấn bao bì giấy, hộp carton chất lượng cao** tại Việt Nam.

Chúng tôi chuyên cung cấp:

- 📦 **Hộp carton 3 lớp, 5 lớp, nắp cài, nắp âm dương**

- 🎨 **In logo – thiết kế hộp carton theo yêu cầu**

- 🏭 **Giải pháp đóng gói tối ưu cho doanh nghiệp, cửa hàng online và xuất khẩu**

**Hupuna** cam kết mang đến **chất lượng bao bì tốt nhất, giá thành cạnh tranh và dịch vụ hỗ trợ tận tâm** — giúp doanh nghiệp nâng tầm thương hiệu qua từng chi tiết đóng gói.

---

## 🌐 Thông Tin Liên Hệ

**Công ty Cổ phần Hupuna Group**

📍 Địa chỉ: 119 Ngõ 83 Phố Vũ Đức Úy, Tân Triều, Thanh Trì, Hà Nội 100000

🌎 Website: [https://hupuna.com/hop-carton/](https://hupuna.com/hop-carton/)

📞 Hotline/Zalo: 0889 736 889

✉️ Email: [Ceohupuna@gmail.com](mailto:Ceohupuna@gmail.com)

---

## 🏷️ Hashtags SEO

#HupunaGroup #phukiendonggoi #hopcarton #thungcarton #baobigiay #hopcartontheoyeucau #inlogothuonghieu #baobihupuna

---

© 2025 [Hupuna Group](https://hupuna.com) — All rights reserved.

**Enjoy playing! 🎮🤖**
