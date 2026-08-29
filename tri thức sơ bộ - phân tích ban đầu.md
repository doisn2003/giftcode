# TỔNG QUAN KIẾN TRÚC & CƠ CHẾ XỬ LÝ REQUEST TRONG HỆ THỐNG WEB

Tài liệu này tổng hợp các kiến thức kỹ thuật cốt lõi về luồng hoạt động của ứng dụng web, phân biệt các loại request mạng, cơ chế xác thực phiên và các phương pháp kiểm soát lưu lượng phía máy chủ.

---

## 1. Phân Tách Client-Side và Server-Side

Trong các ứng dụng web hiện đại (SPA - Single Page Applications), trải nghiệm người dùng trên trình duyệt (Client) được tách rời hoàn toàn với logic xử lý dữ liệu (Server).

### A. Logic hiển thị phía Client
* **Đồng hồ đếm ngược:** Thường sử dụng JavaScript (`setInterval`, `requestAnimationFrame`). Thời gian này chạy dựa trên xung nhịp của thiết bị người dùng và có thể bị trôi (clock drift) hoặc thao túng cục bộ.
* **Thao tác giao diện (DOM Event):** Khi nhấn một nút bấm, mã JavaScript có thể chỉ thực hiện các hiệu ứng thị giác (mở Modal/Popup, copy văn bản vào Clipboard) mà không nhất thiết phải gửi dữ liệu về máy chủ ngay lập tức.

### B. Phân biệt các loại Network Request
Khi theo dõi công cụ phát triển (DevTools), các request thường được chia thành hai nhóm chính:

| Loại Request | Mục đích | Phương thức | Ví dụ / Điểm nhận diện |
| :--- | :--- | :--- | :--- |
| **Tracking / Analytics** | Thu thập hành vi người dùng, thống kê lưu lượng (Google Analytics, Hotjar,...). Không ảnh hưởng đến dữ liệu tài khoản. | `POST` / `GET` | Endpoint thường trỏ về bên thứ ba (ví dụ: `google-analytics.com`, `collect`), trả về `204 No Content` hoặc `image/gif`. |
| **Business Logic API** | Thực hiện thay đổi trạng thái, truy vấn hoặc cập nhật dữ liệu của hệ thống. | `GET`, `POST`, `PUT`, `DELETE` | Endpoint trỏ trực tiếp về backend của ứng dụng, trả về dữ liệu có cấu trúc (`application/json`). |

---

## 2. Vòng Đời Xử Lý Sự Kiện Nhận Thưởng (Event Lifecycle)

Một hệ thống phân phối mã/quà tặng có giới hạn thời gian thường tuân theo quy trình 2 giai đoạn:
[Client] --- (1) GET: Truy vấn mã hợp lệ ---> [API Server]
|                                                |
| <--- Trả về: Mã code / Trạng thái ------------ |
|
[Client] --- (2) POST: Gửi mã để ghi nhận nạp ---> [API Server]
|                                                |
| <--- Trả về: Kết quả cộng thưởng/Lỗi --------- |

1. **Giai đoạn Truy vấn (Query/Fetch):** 
   * Trình duyệt gửi request `GET` kèm các tham số xác định đối tượng (ví dụ: `match_id`, `event_date`, `uid`).
   * Máy chủ kiểm tra điều kiện mở sự kiện và trả về chuỗi mã tương ứng.
2. **Giai đoạn Kích hoạt (Redemption/Claim):**
   * Trình duyệt gửi request `POST` mang payload chứa mã code vừa nhận được.
   * Máy chủ thực hiện kiểm tra tính hợp lệ trong database (mã còn lượt hay không, tài khoản đã dùng chưa) và áp dụng thay đổi số dư/trạng thái.

---

## 3. Quản Lý Phiên & Xác Thực (Authentication & Sessions)

Hệ thống xác định danh tính người dùng thông qua các cơ chế định danh gắn kèm trong HTTP Headers:

### A. JSON Web Token (JWT)
Chuỗi JWT bao gồm 3 phần được phân tách bằng dấu chấm (`.`):
* **Header:** Chứa thuật toán mã hóa (ví dụ: `HS256`).
* **Payload:** Chứa thông tin người dùng (User ID, quyền hạn, thời gian khởi tạo `iat`, thời gian hết hạn `exp`).
* **Signature:** Chữ ký số do máy chủ tạo ra để chống giả mạo dữ liệu trong Payload.

### B. Cookie & Session Persistence
* Máy chủ gửi chỉ thị `Set-Cookie` để trình duyệt tự động đính kèm các trường xác thực này trong mọi request tiếp theo thông qua header `Cookie`.
* Các trường như `is_login`, token định danh và mã xác thực phiên giúp bảo vệ API khỏi các truy cập trái phép khi không có phiên đăng nhập hợp lệ.

---

## 4. Cơ Chế Kiểm Soát Tải & Phòng Vệ Phía Máy Chủ

Để đảm bảo tính ổn định và công bằng trong các sự kiện có lượng truy cập đột biến (flash events), các hệ thống áp dụng nhiều tầng bảo vệ:

### A. Giới hạn tần suất gọi API (Rate Limiting)
Máy chủ trả về các HTTP Headers nhằm thông báo ngưỡng truy vấn cho phép:
* `x-ratelimit-limit`: Số lượng request tối đa được phép trong một khung thời gian (ví dụ: 150 request/phút).
* `x-ratelimit-remaining`: Số lượng request còn lại có thể gửi.
* `x-ratelimit-reset`: Thời điểm (Unix timestamp) giới hạn sẽ được làm mới.

### B. Tầng Proxy & Bộ lọc WAF (Web Application Firewall)
* Sử dụng các giải pháp Reverse Proxy (như Cloudflare) để phân phối tải, kiểm tra tính hợp lệ của gói tin và ngăn chặn tấn công từ chối dịch vụ (DDoS).
* Cơ chế CAPTCHA hoặc thử thách bảo mật được kích hoạt khi phát hiện dấu hiệu truy vấn bất thường hoặc vượt quá tần suất cho phép.

---

## 5. Kết Luận

* Việc phân tích và đọc hiểu cấu trúc mạng (Network Traffic) giúp làm rõ luồng dữ liệu giữa giao diện và hệ thống xử lý phía sau.
* Đảm bảo đồng bộ thời gian và tuân thủ các quy chuẩn giao tiếp API là yếu tố cốt lõi trong việc thiết kế các hệ thống web có tính tương tác thời gian thực cao.