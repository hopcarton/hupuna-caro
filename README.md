# Tic-Tac-Toe / Gomoku - Game LAN

Game Chrome Extension cho phép bạn chơi Tic-Tac-Toe (3x3) hoặc Gomoku (5 quân liên tiếp) qua mạng LAN Wi-Fi sử dụng công nghệ WebRTC peer-to-peer. Không cần server!

## Mô Tả

**Tic-Tac-Toe / Gomoku - Game LAN** là một Chrome Extension cho phép chơi đa người chơi giữa các thiết bị trên cùng mạng Wi-Fi. Game sử dụng công nghệ **WebRTC peer-to-peer**, loại bỏ nhu cầu về server chuyên dụng. Chỉ cần cài đặt extension và bắt đầu chơi!

## Tính Năng

- 🎮 **Hai Chế Độ Chơi**:
  - **Tic-Tac-Toe 3x3**: Bàn cờ 3x3 cổ điển, 3 quân liên tiếp để thắng
  - **Gomoku**: Bàn cờ 30x16, 5 quân liên tiếp để thắng

- 🌐 **WebRTC Peer-to-Peer**: Chơi giữa các thiết bị khác nhau qua Wi-Fi mà không cần server
- 🎯 **Hệ Thống Phòng Đơn Giản**: Tạo hoặc tham gia phòng với mã phòng 6 ký tự đơn giản
- 🎨 **Giao Diện Hiện Đại**: Giao diện sạch sẽ, responsive với hiệu ứng mượt mà
- 🔄 **Phân Bổ Ký Hiệu Tự Động**: Phân bổ ngẫu nhiên X/O với luân phiên giữa các ván
- ✨ **Phản Hồi Trực Quan**: Các ô thắng được tô sáng với hiệu ứng trước khi kết thúc game

## Cài Đặt

1. Tải xuống hoặc clone repository này
2. Mở Chrome và điều hướng đến `chrome://extensions/`
3. Bật "Chế độ nhà phát triển" (toggle ở góc trên bên phải)
4. Nhấp "Tải tiện ích đã đóng gói" và chọn thư mục extension
5. Biểu tượng extension sẽ xuất hiện trên thanh công cụ Chrome của bạn

## Cách Chơi

### Tạo Phòng (Host)

1. Nhấp vào biểu tượng extension để mở popup
2. Nhấp "Open Game" để khởi chạy game
3. Nhấp "Create Room"
4. Chọn chế độ chơi (Tic-Tac-Toe 3x3 hoặc Gomoku)
5. Nhấp "Create Room" - bạn sẽ nhận được Mã Phòng 6 ký tự
6. Chia sẻ Mã Phòng với người chơi khác
7. Đợi người chơi khác tham gia

### Tham Gia Phòng

1. Nhấp vào biểu tượng extension và "Open Game"
2. Nhấp "Join Room"
3. Nhập Mã Phòng 6 ký tự được cung cấp bởi host
4. Nhấp "Connect"
5. Sau khi kết nối, game sẽ tự động bắt đầu

### Chơi Game

- Nhấp vào ô trống để thực hiện nước đi
- Game luân phiên lượt giữa các người chơi
- Thắng bằng cách đạt 3 quân liên tiếp (Tic-Tac-Toe) hoặc 5 quân liên tiếp (Gomoku)
- Nhấp "Play Again" sau khi game kết thúc để bắt đầu ván mới
- Ký hiệu (X/O) luân phiên giữa các ván để công bằng

## Chi Tiết Kỹ Thuật

- **Manifest V3**: Sử dụng Chrome Extension Manifest V3 mới nhất
- **WebRTC**: Giao tiếp peer-to-peer qua PeerJS
- **Vanilla JavaScript**: Không sử dụng framework, JavaScript thuần
- **Modern CSS**: Thiết kế responsive với CSS Grid và Flexbox
- **Service Worker**: Background script để quản lý extension

## Yêu Cầu

- Trình duyệt Chrome (hoặc trình duyệt dựa trên Chromium)
- Hai thiết bị trên cùng mạng Wi-Fi
- Không cần phần mềm bổ sung hoặc thiết lập server

## Luật Chơi

### Tic-Tac-Toe (3x3)
- Người chơi lần lượt đặt X hoặc O trên lưới 3x3
- Người chơi đầu tiên đạt 3 quân liên tiếp (ngang, dọc hoặc chéo) thắng
- Nếu tất cả 9 ô được lấp đầy mà không có người thắng, đó là hòa

### Gomoku (30x16)
- Người chơi lần lượt đặt X hoặc O trên lưới 30x16
- Người chơi đầu tiên đạt 5 quân liên tiếp (ngang, dọc hoặc chéo) thắng
- Không có điều kiện hòa - game tiếp tục cho đến khi ai đó thắng

## Khắc Phục Sự Cố

- **Không thể tham gia phòng**: Đảm bảo cả hai thiết bị đều trên cùng mạng Wi-Fi
- **Mất kết nối**: Kiểm tra kết nối internet của bạn và thử lại
- **Phòng đầy**: Mỗi phòng chỉ hỗ trợ 2 người chơi. Tạo phòng mới nếu cần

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
