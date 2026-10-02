# Chẩn đoán và bản sửa đọc tài khoản — 02/10/2026

## Kết luận đúng phạm vi

Người dùng đã chạy diagnosticVersion=2 trên chính Chrome cài extension, với checkedHosts gồm tx88.kiwi và 11bet.gdn. Cả hai có đầy đủ host permissions; đọc được lần lượt 13 và 15 cookie, cookie user tồn tại, is_login=true. Parser user thất bại với not-json. Cookie user ở path=/, storeId=0, HttpOnly=true, Secure=true và không phân vùng trong phép đo.

Nguyên nhân trực tiếp: parseUserCookie dùng decodeURIComponent rồi JSON.parse; giá trị phiên hiện tại không khớp giả định JSON nên discover bỏ qua site. Không phải thiếu quyền, không phải không đọc được HttpOnly. Chưa xác định cookie là dạng token/mã hóa nào; không cần giải mã nó để đọc tài khoản từ nguồn trang đang sử dụng.

Phép đo đầu tiên nhắm DU88/NET88/UK88 thuộc phạm vi cũ. Nó không được dùng để kết luận về TX88/11BET; kết luận trên dựa vào bản v2 người dùng cung cấp sau đó.

## Nguồn thay thế đã xác minh từ mã đang được site phục vụ

- TX88: https://tx88.kiwi/_nuxt/wYlNa0D8.js (HTTP 200). bU=()=>qe(He.V1)("refresh"); qe=e=>t=>`/api/${e}/${t}`; He.V1="v1". refreshUserInfo lấy (await e(bU(),t)).user.
- 11BET: https://11bet.gdn/_nuxt/CovJnden.js (HTTP 200). lj=()=>Ge(He.V1)("refresh"); cùng cách dựng /api/v1/refresh. refreshUserInfo lấy (await e(lj(),t)).user.
- Cả hai giữ tài khoản trong trạng thái user:currentUser.

Đây là xác minh đường dẫn và hợp đồng dữ liệu ở mã client thật. Chưa có phép kiểm end-to-end bằng phiên đăng nhập thật từ bản extension mới: công cụ browser chặn trang chrome-extension://, và lần mở API trong browser tích hợp trước đó bị chặn. Không thử vượt giới hạn đó. Kiểm thử tự động không thay thế bước nghiệm thu trong Chrome.

## Thay đổi v0.1.1

Áp dụng cùng luồng đọc tài khoản cho extension và extension_share, giữ nguyên phần mã riêng của bản share.

- Giữ đọc cookie JSON cũ; cookie user opaque hoặc cờ is_login trên domain nhận diện được có thể dùng GET /api/v1/refresh, credentials=include. Không tự tạo/giải mã cookie hay lưu token.
- Không gọi API trên website lạ chỉ vì có cookie tên user. Dò brand đã hỗ trợ, domain có trong registry hoặc cookie chat_token theo mẫu nền tảng.
- Tối đa 3 host đồng thời, timeout 10 giây, không retry; không đi theo redirect. Gộp các readHost cùng host đang chạy trong cùng dashboard.
- Chuẩn hóa id dạng chuỗi và balance số/chuỗi; không biến số dư thiếu thành 0. Chỉ lưu các trường hồ sơ cho phép.
- Lỗi API không làm mất site khỏi kết quả dò. Phân biệt quyền, cookie API, timeout/mạng, 403, 429, lỗi HTTP và sai định dạng phản hồi.
- 401 hoặc user=null làm mất trạng thái đăng nhập. Thất bại giữ tên/UID cũ để tham chiếu nhưng đánh dấu stale, bỏ số dư cũ, isLogin=false.
- Domain đọc được tài khoản được ưu tiên hơn alias lỗi; tiếp theo ưu tiên tab đang mở và dữ liệu phiên/domain hiện tại. Giữ registry/config khi đổi domain.
- Các nút làm mới dùng chung thông báo kết quả thực tế.

## Kiểm thử

npm test ở mỗi thư mục: 364 kiểm tra hiện có đạt và 18 ca hồi quy tài khoản đạt. Ca mới gồm hai domain bị lỗi, legacy cookie, normalize dữ liệu, loại website không liên quan, domain số, thiếu cờ/cookie, logout, lỗi API/HTML/JSON, timeout, lỗi quyền, dữ liệu cũ/phục hồi, gộp request và đổi domain. Tất cả API tài khoản trong test đều dùng phản hồi giả; không gửi request tài khoản thật.

## Nghiệm thu đọc tài khoản

Người dùng đã xác nhận “thành công khôi phục lại rồi” và cung cấp ảnh dashboard có năm site đăng nhập. Đây là xác nhận của người dùng trên Chrome thật; agent không trực tiếp chạy bản extension qua browser tool.

## Sửa cập nhật domain — v0.1.2, chỉ thư mục extension

Nguyên nhân ở luồng dò trước đó: domain mới phải xuất hiện trong cookie/nguồn đọc tài khoản; tab mở chỉ giúp ưu tiên ứng viên, chưa tự cung cấp domain độc lập. Việc xếp hạng theo kết quả API còn khiến alias cũ đọc được tài khoản thắng domain mới lỗi API.

- Discover đọc URL đã tải của các tab bằng chrome.tabs.query, ghép theo thương hiệu rồi dùng cookie cục bộ làm nguồn bổ sung. Không gọi API tài khoản hay request kiểm tra domain.
- Tab ưu tiên hơn cookie. Nhiều tab cùng thương hiệu: active, lastAccessed, domain đã lưu, rồi hostname để phân xử ổn định. Bỏ qua pendingUrl, URL không phải HTTP(S), website không liên quan và tab khác chế độ incognito.
- Đổi domain giữ cấu hình/lịch sử, xóa cache đo giờ/endpoint và đánh dấu tài khoản cần Refresh; không coi thông tin tài khoản cũ là phiên hợp lệ ở domain mới.
- Refresh lưu kết quả dò domain trước, sau đó mới cập nhật tài khoản. API lỗi không đảo domain mới về alias cũ. Cookie của domain lịch sử không tự kéo domain về sau khi đóng tab mới.
- extension_share giữ nguyên so với đầu lượt sửa domain.

Kiểm thử extension: 364 kiểm tra nền và 27 ca tài khoản/domain đạt. Bao gồm đổi tx88.band sang tx88.kiwi không có cookie mới, Discover không request, Refresh chỉ gọi domain mới, nhiều site/multi-tab, lỗi quyền/cookie/tab/API và chống nhận nhầm URL. Các phép kiểm này dùng Chrome/API mô phỏng. Bước xác nhận còn lại cho v0.1.2: Reload extension, mở domain mới rồi bấm Discover và Refresh trên Chrome thật.
