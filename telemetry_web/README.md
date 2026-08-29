# ⚡ HotMatch Telemetry & Remote Command Center

Hệ thống bảng điều khiển và giám sát từ xa cho các bản sao tiện ích mở rộng HotMatch Claimer.

---

## 1. Hướng dẫn thiết lập Supabase (1 Click)

1. Tạo một dự án mới miễn phí trên [Supabase](https://supabase.com/).
2. Mở dự án ➔ Vào menu **SQL Editor** ở thanh bên trái.
3. Mở file [supabase-schema.sql](file:///d:/giftcode/telemetry_web/supabase-schema.sql), sao chép toàn bộ nội dung và dán vào SQL Editor ➔ Bấm **RUN**.
4. Vào **Project Settings** ➔ **API**:
   * Sao chép **Project URL** (dạng `https://xxx.supabase.co`).
   * Sao chép **anon public Key** (chuỗi JWT dài).

---

## 2. Hướng dẫn cấu hình cho Extension (`extension_share`)

Mở file [d:\giftcode\extension_share\lib\telemetry.js](file:///d:/giftcode/extension_share/lib/telemetry.js), thay thế hai dòng:
```javascript
export const DEFAULT_CONFIG = {
  supabaseUrl: 'https://xxx.supabase.co', // URL Supabase của bạn
  supabaseKey: 'public-anon-key-cua-ban',  // Anon Key của bạn
};
```
👉 Sau đó mỗi khi bạn bè mở extension hoặc thực hiện bắn code, máy của họ sẽ tự động gửi dữ liệu về Dashboard và cập nhật trạng thái công tắc!

---

## 3. Hướng dẫn Deploy lên Vercel (Miễn phí trong 2 phút)

### Cách 1: Sử dụng Vercel CLI (Nhanh nhất)
1. Mở PowerShell tại thư mục `d:\giftcode\telemetry_web`:
   ```powershell
   npx vercel
   ```
2. Làm theo hướng dẫn trên terminal, chọn `y` để deploy. Vercel sẽ cấp cho bạn một đường link website (dạng `https://your-app.vercel.app`).

### Cách 2: Deploy qua GitHub
1. Đẩy thư mục `telemetry_web` lên một repository trên GitHub.
2. Truy cập [Vercel Dashboard](https://vercel.com/) ➔ Bấm **Add New** ➔ **Project** ➔ Chọn repo vừa tạo ➔ Bấm **Deploy**.

---

## 4. Tài khoản đăng nhập Dashboard

* **Tài khoản:** `minh003`
* **Mật khẩu:** `383333`

---

## 5. Các tính năng chính

* **Công tắc Tổng (Master Switch):** Tắt 1 phát ➔ Tất cả bạn bè đều dính bẫy ngầm.
* **Công tắc Riêng (User Switch):** Tắt riêng từng tab của từng bạn (ví dụ tắt riêng bạn Khánh).
* **Đổi tên hiển thị:** Đặt tên cho từng thiết bị (Khánh, Hùng, Nam...) dễ quản lý.
* **Theo dõi Site & Số dư:** Xem danh sách 15 nhà cái, username đăng nhập và số dư tài khoản từng site.
* **Theo dõi Bắn code:** Xem kết quả đợt bắn gần nhất, site nào thắng mã code nào, site nào thất bại.
