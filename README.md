# HotMatch Claimer

Chrome extension nhận gift code sự kiện "Trận đấu nổi bật" trên nhiều nhà cái cùng lúc.

**Trạng thái: Phase 1–3 xong.** Tool đọc được tài khoản, hiệu chỉnh đồng hồ, kiểm chính tả
tên trận và bắn code đúng thời điểm. Đổi thưởng thì **bạn tự làm** trên trang nhà cái — tool chỉ
đưa nút Copy và Mở trang, không gửi lệnh ghi nào.

Kế hoạch đầy đủ: `C:\Users\HUST\.claude\plans\l-n-k-ho-ch-deep-lovelace.md`

---

## Cài đặt

1. Mở `chrome://extensions`
2. Bật **Chế độ dành cho nhà phát triển**
3. **Tải tiện ích đã giải nén** → chọn `D:\giftcode\extension`
4. Ghim extension, bấm biểu tượng để mở Dashboard

Sau khi sửa code thì bấm Reload (⟳) trên thẻ extension. Không có bước build.

### Dò domain và đọc tài khoản — v0.1.2, 02/10/2026

Bản v0.1.2 chỉ áp dụng cho thư mục `extension`; không cập nhật `extension_share`.

- **Discover** chỉ dò domain từ URL các tab Chrome đang mở và cookie cục bộ,
  không gửi request tới site, không đọc lại tài khoản. Domain trên tab được ưu tiên
  hơn cookie cũ, kể cả khi domain mới chưa có cookie. Ví dụ: đang lưu `tx88.band`,
  mở `tx88.kiwi` rồi bấm Discover là cập nhật được, không cần vào lại domain cũ.
- **Refresh** thực hiện bước dò domain trên trước, lưu domain mới rồi đọc lại
  phiên đăng nhập, tên tài khoản, UID và số dư trên domain đó.

Nếu mở nhiều domain của cùng thương hiệu, ưu tiên tab đang active, tiếp theo là
tab truy cập gần nhất; nếu bằng nhau thì giữ domain đang lưu. Chỉ nhận các thương
hiệu hỗ trợ hoặc đã lưu thủ công, không lấy mọi website đang mở làm site nhà cái.
Khi đổi domain, giữ cấu hình và tên/UID cũ để tham chiếu, bỏ số dư cũ và đánh dấu
**cần Refresh**. Nhận ra URL mới chưa xác nhận được phiên đăng nhập trên URL đó.

TX88 và 11BET hiện có cookie `user` không parse được bằng bộ đọc JSON cũ.
Luồng đọc tài khoản được khôi phục từ v0.1.1: khi cần, Refresh gọi một
`GET /api/v1/refresh` bằng phiên trình duyệt để đọc trường `user` trong phản hồi.
Đường dẫn và cách lấy dữ liệu đã đối chiếu với bundle hiện tại của cả hai site.
Cookie JSON cũ vẫn được hỗ trợ. Không lưu token/cookie phiên từ phản hồi API.

Refresh có tối đa 3 host được đọc đồng thời, timeout 10 giây mỗi request,
không tự thử lại khi bị từ chối hay giới hạn. Khi đọc lỗi, bảng hiện nguyên nhân,
đánh dấu thông tin tài khoản cũ và bỏ số dư cũ; không báo làm mới thành công.

Để áp dụng: Reload extension trong `chrome://extensions`, mở lại dashboard rồi
bấm **Discover** để cập nhật domain, rồi **Refresh** để đọc tài khoản trong cùng
Chrome/profile. Người dùng đã xác nhận bản sửa đọc tài khoản v0.1.1 hoạt động.
Bản sửa domain v0.1.2 có kiểm thử tự động mô phỏng Chrome; cần đối chiếu thêm trên
Chrome thật sau khi Reload.

## API sự kiện — đã xác minh trên site thật

Quan sát trực tiếp trên `vk88.srl` ngày 09/08/2026. Đây là nguồn sự thật của toàn bộ tool.

```
GET /api/hotmatch-proxy/v1/hotmatch/leagues-wc?uid=<uid>
```

Trả về mọi thứ trước đây phải gõ tay hoặc phải đoán:

| Trường | Ý nghĩa |
|---|---|
| `match_name` | Nguyên văn chuỗi API nhận code cần — **hết khả năng gõ sai chính tả** |
| `text_time` | Giờ bóng lăn (ISO, UTC) |
| `remaining_codes` / `total_codes` | Số code còn lại, cập nhật trực tiếp |
| `received` | Tài khoản này đã nhận code của trận đó chưa |
| `gift_code` | Mã đã nhận, nếu có |

Bấm **Tải trận từ site** ở tab Trận đấu: một request, ra đủ danh sách trận với tên chính xác,
giờ phát code, số code còn lại. Nhập tay vẫn còn đó làm phương án dự phòng.

### Code phát trước bóng lăn đúng 10 phút

Chứng minh bằng số học, không phải phỏng đoán. Lúc server báo `02:47:40Z`:

- Khoảng cách tới `valid_from` (= `text_time` = giờ bóng lăn): **18:17:20**
- Đồng hồ đếm ngược hiển thị trên trang: **18:07:20**

Chênh đúng **10 phút 00 giây**. `valid_from` trong API bằng giờ bóng lăn; trang tự trừ 10 phút
để ra mốc phát code. Con số 10 phút không có trong API — nó nằm trong JS của trang.

### Tham số `date` là ngày bóng lăn theo giờ VN

Thử cả hai khả năng trên trận có `text_time = 2026-08-09T21:05:00Z`:

| `date` gửi đi | Kết quả |
|---|---|
| `2026-08-10` (ngày VN của kickoff) | **400** `"Outside time window"` — server **nhận ra** trận |
| `2026-08-09` (ngày UTC của kickoff) | 404 `"Invalid match name"` |
| tên trận bịa + `2026-08-10` | 404 `"Invalid match name"` |

### Hai mã lỗi phân biệt được nhau

- **`400` + `error_code: "TIME_OUT_CODE"`** — tên trận đúng, chưa tới giờ phát
- **`404` + `"Invalid match name"`** — tên trận sai hoặc sai ngày

Đây là điều làm nút **Thử nghiệm** thực sự có nghĩa: trước giờ phát, tên đúng và tên sai
**không** cho cùng một phản hồi. Nỗi lo tôi từng nêu là không phân biệt được — hoá ra phân
biệt được.

## Quy trình dùng

**Chuẩn bị một lần**

1. Đăng nhập sẵn các nhà cái trong đúng Chrome này
2. Dashboard → **Cấp quyền đọc cookie** → **Discover** → **Refresh**
3. **Kiểm tra endpoint** — thu chữ ký phản hồi khi tên trận sai, làm mốc đối chiếu

**Trước mỗi trận**

4. **Đồng bộ đồng hồ** (tab Site) — làm lại trong vòng ~30 phút trước giờ phát code
5. Tab **Trận đấu** → **Tải trận từ site** → **Thêm tất cả**
6. Tab **Bắn code** → chọn trận → **Kiểm tra sẵn sàng**. Mong đợi: mọi site báo
   "chưa tới giờ phát", sai số thời điểm dưới ±30ms
7. **ARM** → **giữ nguyên tab này đang hiển thị**

Tab Bắn code có sẵn danh sách **"Site sẽ bắn — n/15"**, tự đồng bộ ngay khi bạn tick hoặc bỏ
tick ở tab Site. Site bị loại có ghi lý do (đã tắt / hết phiên / chưa có UID). Nút **Làm mới**
chỉ cần khi cookie đổi ngoài tool, ví dụ bạn vừa đăng nhập lại một site ở tab khác.

Nếu nút Tải trận hỏng (endpoint đổi), bấm **Dò lại endpoint** hoặc nhập tay như cũ — form nhập
tay vẫn còn nguyên.

## Đồng hồ máy bạn chậm 2,28 giây

Đo trên cả 15 site: mọi site đều báo lệch +2,21s đến +2,38s. Mười lăm hạ tầng độc lập không
thể cùng sai một lượng như nhau — nên đại lượng đang đo là **sai số đồng hồ máy bạn**, và mỗi
site là một phép đo độc lập của cùng đại lượng đó.

Giao 15 khoảng lại cho ra **+2284ms ±20ms**, hẹp hơn 2,5 lần so với site đo tốt nhất (±51ms)
và hơn 6 lần so với site trung bình. Mọi thời điểm bắn đều tính theo giờ server đã hiệu chỉnh.

Đây nhiều khả năng là một phần lý do bấm tay hay trượt: canh theo đồng hồ máy là vào trận
muộn hơn 2 giây trong một cuộc đua kết thúc sau 5 giây.

## Kiểm chính tả tên trận hoạt động thế nào

Không đọc thông báo lỗi của server — **so sánh chữ ký phản hồi**:

- "Kiểm tra endpoint" bắn tên trận chắc chắn vô nghĩa → thu được chữ ký của "tên sai"
- "Thử nghiệm" bắn tên thật → nếu chữ ký **khác** mốc trên, server phân biệt được tên này

Nhờ vậy cách kiểm không phụ thuộc server viết thông báo bằng chữ gì.

**Một cái bẫy đã phải xử lý:** body lỗi của API echo lại nguyên URL đã gọi, tức chứa cả
`match_name`. Nếu để nguyên thì tên bịa và tên thật *luôn* cho hai chữ ký khác nhau, và phép
kiểm sẽ luôn báo "tên đúng" kể cả khi gõ sai. Nên `normalizeBody` lược bỏ mọi URL trước khi
băm. Đó cũng là lý do một lần chạy từng sinh ra 16 "kiểu phản hồi" trong khi thực chất chỉ
có 2 — mỗi site một URL riêng.

Kiểm chứng với phản hồi đúng hình dạng thật: tên đúng → 15/15, tên sai thừa đúng một chữ cái
→ 0/15.

## Vì sao không dùng setTimeout để canh giờ

Chrome bóp `setTimeout` của trang không được vẽ lên màn hình, và `document.hidden` vẫn báo
`false` nên không thể dựa vào cờ đó. Đo thực tế trong tình huống này:

| Cách canh giờ | Sai số |
|---|---|
| `setTimeout` thuần | 591–606 ms |
| `lib/scheduler.js` | 0–2 ms |

`scheduler.js` chờ thô bằng `setTimeout` cho phần lớn thời gian, rồi 1,6 giây cuối chuyển sang
vòng lặp `MessageChannel` — postMessage xếp vào hàng đợi *task* chứ không phải timer nên không
dính cơ chế clamp. Chỉ một vòng lặp dùng chung cho cả 15 site, và **dùng lại một channel duy
nhất**: bản đầu tạo mới mỗi vòng, tức hàng nghìn đối tượng trong vài giây, đủ kích một đợt dọn
rác đúng vào nhịp bắn — đo trên máy thật khi đó cho sai số tới 243ms.

Dù vậy **vẫn nên giữ tab dashboard đang hiển thị** khi ARM; tool cảnh báo nếu tab bị ẩn, và
băng trạng thái cho biết đang chờ gì, sẽ bắn lúc nào.

## Nút nào gọi mạng

| Nút | Số request | Làm gì |
|---|---|---|
| Dò site từ cookie | Tối đa 1 GET/domain có cookie phiên mới | Dò domain và đọc tài khoản qua API khi cookie không còn là JSON |
| Làm mới tài khoản | Tối đa 1 GET/domain có cookie phiên mới | Cập nhật hồ sơ, số dư và trạng thái; cookie JSON cũ không cần gọi mạng |
| Đồng bộ đồng hồ | 12 × số site | Đo lệch giờ bằng header `Date` |
| Kiểm tra endpoint | 1 × số site | Tên trận vô nghĩa, để lấy mốc đối chiếu |
| Thử nghiệm | 1 × số site | Tên trận thật, kiểm chính tả |
| **Tải trận từ site** | **1**, trên một site | Lấy danh sách trận từ `leagues-wc` |
| Dò lại endpoint | 7, trên một site | Chỉ khi Tải trận hỏng |
| Kiểm tra sẵn sàng | 1 × số site | Trận thật, đo thời điểm + xác nhận tên trận |
| ARM | ≤ 32 × số site | Bắn thật |

### Kiểm tra sẵn sàng

Gửi **đúng một request mỗi site**, dùng **trận thật đang chọn**, tại một mốc giả sau 12 giây.
Một lần bấm kiểm được bốn thứ cùng lúc:

- Sai số thời điểm bắn (mục tiêu dưới ±30ms)
- Server có nhận ra tên trận không — mong đợi `15/15 site trả "chưa tới giờ phát"`
- Phiên đăng nhập từng site còn tốt không
- Chính xác cái request sẽ bắn lúc vào trận

Dùng tên trận **thật** chứ không phải tên bịa, vì đã xác minh rằng trước giờ phát thì tên đúng
chỉ nhận `400 Outside time window` — không tiêu lượt nào. Trước đây nó dùng tên bịa cố định
nên luôn báo "Sai tên trận", vừa vô ích vừa gây hiểu nhầm.

**Chốt chặn:** chỉ chạy khi còn cách giờ phát code trên 60 giây. Sát hơn thì nó từ chối, vì
lúc đó request sẽ rơi vào cửa sổ thật và thành một lần nhận code thật.

## Hộp đen

Mọi request đều được bấm giờ và ghi vào IndexedDB. Phần đáng giá nhất là **từ điển phản hồi**:
mỗi kiểu phản hồi là một dòng, tool tự đoán nhãn trước, bạn chỉ cần bấm **Xác nhận** hoặc sửa.
Nhãn bạn chốt sẽ đè lên phán đoán của máy ở mọi lần bắn sau.

**Xuất gói dữ liệu** đóng gói log + từ điển + cấu hình thành một file JSON — dùng để sao lưu,
chuyển máy, hoặc gửi lại cho tôi phân tích sau mỗi trận.

Hai nút xoá, tách theo giá trị của dữ liệu:

- **Xoá log bắn** — bỏ phần phình nhanh nhất, **giữ nguyên nhãn bạn đã chốt**, lịch sử trận và
  ghi chú. Chỉ thống kê độ trễ và tỉ lệ thắng phải tính lại.
- **Xoá toàn bộ hộp đen** — mất cả nhãn. Danh sách site, cấu hình, đồng hồ và danh sách trận
  vẫn giữ nguyên.

Cả hai đều hỏi lại kèm con số cụ thể sắp mất.

## Đổi thưởng — làm thủ công, tool không có tính năng tự động

> **Tool không gửi lệnh ghi nào, và sẽ không có tính năng đó.** Cookie
> `ikowqewqezzzz` mà API đổi thưởng đòi hỏi được chính JS của nhà cái ký bằng HMAC
> với khoá nhúng trong bundle — hàm tên `setCookiesBarrier`, một rào chống tự động
> hoá. Dựng lại nó là giả mạo rào đó, nên không làm. Toàn bộ bằng chứng nằm ở
> [docs/KNOWLEDGE.md](docs/KNOWLEDGE.md).

Bảng kết quả có đúng hai nút cho mỗi mã:

- **Copy** — chép mã vào clipboard
- **Mở trang** — mở trang khuyến mãi của site đó với mã điền sẵn trên URL, đúng địa chỉ mà
  trang tự dùng sau khi nhận code. Bạn bấm "Đổi thưởng" trên trang.

Kèm hai nút gộp: **Mở lần lượt N trang** và **Copy hết code**.

Đồng hồ đếm ngược cạnh mỗi mã là **10 phút** kể từ lúc nhận — đo thật ngày 11/08/2026, không
phải 30 phút như phỏng đoán ban đầu.

Kiểm chứng bằng số đo: chạy trọn một trận với server giả cho **42 GET nhận code, 15 GET
`leagues-wc`, và 0 POST**. Bộ kiểm thử có phép quét toàn bộ mã nguồn để bảo đảm không file nào
POST tới `/api/v1/gift-code`.

<details>
<summary>Lịch sử: tool từng thử tự đổi thưởng, và vì sao đã gỡ bỏ hoàn toàn</summary>

Trận thật đầu tiên (10/08/2026) lấy được **15/15 code** nhưng đổi thưởng hỏng cả 15. Qua ba
trận, tự động đổi thưởng chỉ được **5/29 lượt** — và chia thành hai nhóm rất sạch:

| Nhóm | Site | Kết quả |
|---|---|---|
| **A** — không kiểm nonce | TA88, UK88, DA88, 11BET, NET88 | đổi được chỉ với một POST |
| **B** — có kiểm nonce | TX88, MAN88, VK88, DU88, K88, BU88, BOM88, 11WIN, CO88, TIP88, VU88 | `423` cả ba lần, chưa từng thành công |

Hai nguyên nhân, và cái thứ hai là nguyên nhân thật:

**`422 {"message":"giftCode: Bắt buộc nhập trường này!"}`** — tool gửi sai tên trường. Đúng là
`giftCode` (hoa chữ C). Suy luận cũ dựa vào `content-length: 27` của request thật; độ dài đúng
nhưng `{"giftCode":"HOTMATCHPXGM"}` **cũng đúng 27 byte** — đếm byte không phân biệt được hoa
thường, mà lúc đó lại được coi là bằng chứng chắc chắn.

**`423 {"message":"4. Vui lòng tải lại trang!"}`** — API đổi thưởng là API **riêng của từng nhà
cái** (khác API nhận code nằm trên `hotmatch-proxy` dùng chung) và nó kiểm cookie
`ikowqewqezzzz`. Không endpoint nào phát ra cookie này; tải lại trang cũng không; nonce chưa
dùng vẫn bị `423`. Đọc bundle `C6h1KfgJ.js` của tip88 thì rõ: hàm `setCookiesBarrier` **tự ký**
giá trị đó bằng HMAC-SHA256 trên `"<unix_seconds>:<các giá trị payload nối lại>"` với khoá nhúng
sẵn trong bundle, ngay trước mỗi lệnh ghi. Nhóm A chạy bundle cũ chưa có hàm này.

Tức đây là **rào chống tự động hoá**, không phải một chi tiết kỹ thuật bị bỏ sót. Dựng lại nó là
vượt rào, nên tôi không làm — đúng điều kiện số 2 của cổng kiểm mà kế hoạch đã đặt ra từ trước
khi biết kết quả. Khoá HMAC cố tình không được ghi ở bất cứ đâu trong repo.

Thêm một dữ kiện nặng ký: tài khoản **Co88 bị khoá khuyến mãi 24h**. Chính sách phạt phân tầng —
VIP khoá khuyến mãi 24h, **tân thủ khoá hẳn tài khoản**. Lần chạy thứ 7 tool nhận `423` **23
lần** trên 6 site, tức nó thử lại lệnh ghi sau khi server đã từ chối. Nghi vấn chưa bao giờ được
chứng minh, nhưng nó nằm trên endpoint **ghi** — nơi nhà cái khắt khe hơn hẳn.

Nên toàn bộ `lib/redeem.js`, công tắc `autoRedeem`, cờ `redeemApiBlocked` và mọi nút POST đã bị
xoá khỏi mã nguồn. Ngày 11/08/2026 người dùng đổi tay 3 site thành công trong vài phút —
**thong thả là đủ**, mã có hiệu lực 10 phút và đổi thưởng không phải cuộc đua.

</details>

## Lượng request được kiểm soát

Code hết sau khoảng 5 giây, nên mọi request sau mốc đó gần như vô giá trị mà vẫn tiêu hạn mức
và vẫn để lại dấu vết. Cấu hình dồn đạn vào 3 giây đầu rồi thưa nhanh, và có **trần cứng
`maxAttempts` (mặc định 35)** — không bao giờ vượt, dù còn thời gian.

Khung ARM hiện sẵn dự báo trước khi bấm: *"tối đa 32 request mỗi site — tổng không quá 480"*.
Thực tế thường thấp hơn nhiều vì site nào thắng hoặc nhận báo hết code sẽ dừng ngay: một lần
chạy thử với 15 site chỉ tốn 50 request.

## Engine bắn

Nguyên tắc: **GET là cuộc đua, và là thứ duy nhất tool gửi đi.** Toàn bộ hạn mức dồn vào GET
nhận code. Không có lệnh ghi nào xếp sau, nên burst là toàn bộ vòng đời một lần chạy.

Mốc **T = thời điểm phát code** (bóng lăn trừ 10 phút), tính theo giờ server đã hiệu chỉnh.

| Mốc | Việc |
|---|---|
| T−5s | Gọi `leagues-wc`: vừa hâm nóng kết nối, vừa biết đã nhận chưa và còn mấy code |
| T−150ms | Phát đầu tiên |
| T−150ms → T+3s | Dày: mỗi 130ms, tối đa 4 request song song, jitter ±20ms |
| T+3s → T+15s | Thưa: mỗi 1,5s, phòng phát muộn |
| Bất cứ lúc nào | Chạm trần 35 request thì dừng, dù còn thời gian |
| Sau đó | Chốt danh sách thắng, hiện mã kèm đồng hồ 10 phút — bạn tự đổi |

Phân loại phản hồi quyết định hành động: lỗi tạm thời → bắn lại ngay; hết code → dừng hẳn để
khỏi phí hạn mức; chạm trần → giãn theo `x-ratelimit-reset`; phiên hỏng hoặc Cloudflare chặn →
dừng site đó và cảnh báo.

**Nhưng trong lúc burst thì phán đoán nghiêng hẳn về "bắn tiếp".** API thật trả
`404 Invalid match name`, và nhiều khả năng nó cũng trả y hệt như vậy khi bản ghi gift code
chưa được tạo — tức là lúc chưa tới giờ phát. Nếu tin nhãn đó mà dừng thì engine bắn đúng một
phát ở T−150ms rồi tắt hẳn, ngay trước thời điểm code xuất hiện. Chính tả đã được kiểm bằng
nút Thử nghiệm từ trước, nên giữa cuộc đua chỉ dừng khi có lý do chắc chắn: thắng, hết code,
phiên hỏng, hoặc bị chặn.

Code được **ghi bền ngay khoảnh khắc nhận**, trước cả khi vẽ lên màn hình — trình duyệt sập
cũng không mất.

**Ba cơ chế tiết kiệm request, tận dụng `leagues-wc`:**

*Hâm nóng có ích.* Thay vì một `HEAD` trống, mốc T−5s gọi luôn `leagues-wc`. Cùng một request
được ba việc: bắt tay TLS/HTTP2 xong trước, biết site này đã nhận code của trận chưa, và biết
còn bao nhiêu code. Site nào `received: true` thì **không bắn phát nào**.

*Cứu mã bị lỡ.* Sau burst, site nào đã bắn mà không đọc ra được mã sẽ được tra lại một lần
qua `leagues-wc`. Nếu `received` đã thành `true`, mã được lấy về từ `gift_code` — request nhận
code đã thành công nhưng tool không parse được thì vẫn không mất mã.

*Dừng khi lỗi lặp.* Ta không biết trước chuỗi lỗi "hết code" của server. Nhưng lỗi tạm thời là
5xx, còn "chưa tới giờ" đã có nhãn riêng — nên một mã **4xx lạ lặp lại y hệt 3 lần** gần như
chắc chắn là kết cục cuối cùng. Trong một lần chạy thử, quy tắc này giảm từ 143 xuống 99
request. Sau khi bạn chốt nhãn cho phản hồi đó ở tab Hộp đen, nó dừng ngay lần đầu.

## Kiểm thử

```bash
cd D:\giftcode\extension && npm test
```

153 phép thử, ghim hành vi vào dữ liệu thật đã bắt được — kể cả phản hồi `leagues-wc` nguyên
văn trong `test/fixtures/`. Phép thử đáng chú ý nhất dựng lại **đúng con số `18:07:20`** đang
chạy trên đồng hồ đếm ngược của trang thật, từ `text_time` trong API cộng quy tắc trừ 10 phút. Đáng chú ý: URL nhận code dựng ra
khớp **từng ký tự** với request thật; `date` là ngày theo giờ VN chứ không phải UTC; đồng hồ
đồng thuận tính trên đúng số đo 15 site của bản nghiệm thu; đổi tên miền không làm vỡ
registry; 404 giữa burst không được làm dừng; `error_code: "ERROR_SYSTEM"` không được nhận
nhầm thành gift code; cấu hình từng site không được đè cấu hình lần chạy.

Engine chạy end-to-end với server giả mô phỏng API thật — đúng hình dạng phản hồi (có echo
URL), lỗi "Có lỗi xảy ra" ngẫu nhiên 35%, số code hữu hạn, và tình huống xấu nhất là trước
giờ phát thì tên đúng cũng bị trả `404 Invalid match name` y hệt tên bịa.

| Phép đo | Kết quả |
|---|---|
| Sai số thời điểm bắn | 0–3 ms |
| Request đầu tới server | T−147 đến T−124 ms |
| Kiểm tra sẵn sàng | đúng 1 request/site, 15 tổng |
| Một trận thật, 15 site | 50 request tổng, 3–5 mỗi site |
| Bắn xuyên qua 404 trước giờ phát | có, thay vì tắt sau phát đầu |
| POST tool gửi đi trong cả lần chạy | 0 |

## Cấu trúc

```
extension/
  manifest.json
  background/sw.js          gần như trống — dashboard mới là "não"
  dashboard/
    dashboard.*             vỏ, đồng hồ, chuyển tab
    views/sites-table.js    bảng site, đồng thuận đồng hồ, kiểm endpoint
    views/match-form.js     nhập trận, kiểm chính tả
    views/run.js            ARM, bảng kết quả, Copy/Mở trang, nhật ký
    views/knowledge.js      từ điển phản hồi, thống kê, xuất/nhập
  lib/
    sites.js                registry, tự dò domain, dựng URL
    clock.js                đo lệch giờ bằng giao khoảng + đồng thuận
    scheduler.js            canh giờ không dính clamp của Chrome
    engine.js               burst, phân loại, chốt danh sách thắng
    match.js                chuẩn hoá và kiểm tra tên trận
    blackbox.js             IndexedDB: log, từ điển, thống kê
    classify.js             phân loại phản hồi
    net.js                  mọi request đi qua đây
    vn-time.js              múi giờ VN cố định UTC+7
  test/run.js
```

## Định danh và đặt tên site

Registry khớp theo **`account.uid`** trước, không theo domain — UID không đổi khi nhà cái đổi
tên miền, nên đổi domain không đẻ ra site mới và không làm mất cấu hình, đồng hồ, thống kê.

Tên hiển thị suy từ **domain**, không lấy từ cookie `recently_<uid>_<x>`: trên nhiều site
cookie đó chứa mã đại lý chứ không phải tên nhà cái. Ví dụ thật: khoá `bc120049` là
**11bet.date**, `ac183423` là **net88.beer**, `bc117116` là **ta88.casa**, `bc180591` là
**da88.soy**, `bc119121` là **uk88.nyc**. Tên hiển thị vẫn sửa tay được.

## Ranh giới

Tool hành xử đúng như chính bạn, chỉ chính xác và ít lãng phí request hơn: phiên thật, IP
thật, trình duyệt thật. Không proxy rotation, không giả fingerprint, không giải CAPTCHA,
không đa tài khoản, không lưu mật khẩu, không đặt cược hộ.

Việc dùng tool nhiều khả năng trái điều khoản sử dụng của các nhà cái; rủi ro là khoá tài khoản.

## Còn lại

- **Phase 4** — siết tham số theo hộp đen từ trận thật: leadMs riêng từng site, hạn mức thật
  của GET
- **Phase 5** — thống kê số dư theo ngày, cảnh báo phiên sắp hết hạn, dò domain tự động

### Đã xác nhận trên site thật

Engine bắn từ **trang dashboard** (extension page), nên request mang `Origin` của extension
chứ không phải của site. Câu hỏi "liệu có bị chặn không" đã có lời đáp: chạy "Kiểm tra
endpoint" trên cả 15 site đều nhận về JSON API thật (`404` kèm `"Invalid match name"`), tức
**request kèm cookie từ extension không bị chặn**. Không cần đến phương án bắn từ trong tab.

## Kết quả trận thật đầu tiên — 10/08/2026

**15/15 site lấy được code.** Trận `Alianza Petrolera & Atletico Bucaramanga`, mỗi site 1 mã,
site nhanh nhất xong sau 1 lần bắn.

Phản hồi thành công (nay đã có trong bộ kiểm thử):

```json
{"status":"OK","code":200,"message":"Receive gift code successfully","received":true,
 "data":{"gift_code":"HOTMATCHHT2I","remain_code":19}}
```

Các request sau khi đã thắng trả `"User already received"` **kèm đúng mã đó** — nên bắn thừa
vài phát không tiêu thêm code nào. Đó cũng là lý do nhật ký từng hiện một site "thắng" nhiều
lần; giờ chỉ ghi lần đầu.

Một lỗi lộ ra từ đây: phản hồi `{"message":"User already received","branch":"BC373351"}` không
có trường mã, nhưng `extractCode` rơi xuống quét regex và nhặt **`BC373351`** (mã chi nhánh)
làm gift code. Đã bỏ hẳn regex khi body parse được JSON — thà không tìm thấy còn hơn tìm nhầm.

### Điều chưa chắc

1. **Phản hồi khi hết code** — vẫn chưa quan sát được: trận đầu tiên còn dư code (`remain_code`
   19–29 sau khi lấy). Engine tự vệ bằng quy tắc "4xx lạ lặp 3 lần thì dừng".
2. Hạn mức thật của GET (con số 150 quan sát được là của POST).
3. Với trận ngay sau nửa đêm, giờ phát code rơi vào ngày hôm trước. Tool gửi `date` theo ngày
   bóng lăn — đúng với mọi trận đã kiểm, nhưng chưa gặp trường hợp vắt qua nửa đêm.
4. Hạn dùng 10 phút đo được từ một mã của co88 (nhận 15:50:00Z, hết hạn tại 16:00:04Z). Chưa
   kiểm xem mọi nhà cái có dùng chung con số này không.
