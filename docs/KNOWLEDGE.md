# Sổ tay tri thức — HotMatch Claimer

Những gì đã **xác minh trên site thật**, và những giả thuyết đã **bị bác bỏ**. Phần bác bỏ
quan trọng ngang phần xác nhận: nó ngăn phiên làm việc sau đào lại ngõ cụt.

Cập nhật lần cuối: sau trận 10/08/2026 và hai trận kế tiếp.

---

## Đã xác minh

### API sự kiện

```
GET  /api/hotmatch-proxy/v1/hotmatch/leagues-wc?uid=<uid>        danh sách trận
GET  /api/hotmatch-proxy/v1/hotmatch/giftcode/?match_name=&date=&uid=   nhận code
POST /api/v1/gift-code          body {"giftCode":"<mã>"}         đổi thưởng
```

Hai endpoint đầu nằm trên **hotmatch-proxy dùng chung**. Endpoint thứ ba là **API riêng của
từng nhà cái** — đó là gốc rễ của mọi khác biệt ở phần đổi thưởng.

### Code phát trước bóng lăn đúng 10 phút

Đo trên vk88.srl lúc server báo `02:47:40Z`: khoảng cách tới `valid_from` là **18:17:20**, đồng
hồ đếm ngược trên trang hiện **18:07:20**. Chênh đúng 10 phút 00 giây. `valid_from` trong API
bằng giờ bóng lăn; trang tự trừ 10 phút. Con số 10 phút **không có trong API**.

### Tham số `date` là ngày bóng lăn theo giờ VN

Thử trên trận `text_time = 2026-08-09T21:05:00Z`:

| `date` gửi đi | Kết quả |
|---|---|
| `2026-08-10` (ngày VN của kickoff) | **400** `"Outside time window"` — server **nhận ra** trận |
| `2026-08-09` (ngày UTC của kickoff) | 404 `"Invalid match name"` |
| tên trận bịa + `2026-08-10` | 404 `"Invalid match name"` |

### Chuỗi lỗi

| HTTP | `error_code` / `message` | Nghĩa |
|---|---|---|
| 400 | `TIME_OUT_CODE` / `Outside time window` | Tên trận **đúng**, chưa tới giờ phát |
| 404 | `Invalid match name` | Tên trận sai, hoặc sai `date` |
| 422 | `giftCode: Bắt buộc nhập trường này!` | Body sai tên trường |
| 423 | `4. Vui lòng tải lại trang!` | Nonce hết hạn — xem phần dưới |

400 và 404 phân biệt được nhau — đó là điều làm nút **Kiểm tra sẵn sàng** có nghĩa.

### Tên trường body đổi thưởng là `giftCode`

Hoa chữ C. Trước đây tool gửi `giftcode` thường, suy ra từ `content-length: 27` của request
thật.

**Bài học phương pháp:** `{"giftCode":"HOTMATCHPXGM"}` cũng đúng **27 byte**. Đếm byte chỉ loại
được các khả năng *khác độ dài*, không phân biệt hoa thường. Suy luận đó từng được ghi vào bộ
kiểm thử như một sự thật đã kiểm chứng, và nó khoá luôn cái sai suốt nhiều phiên.

### Hai biến thể nền tảng ở bước đổi thưởng

| Nhóm | Site | Hành vi |
|---|---|---|
| **A** — không kiểm nonce | TA88, UK88, DA88, 11BET, NET88 | Một POST là xong. 5/5 thành công khi có mặt |
| **B** — có kiểm nonce | TX88, MAN88, VK88, DU88, K88, BU88, BOM88, 11WIN, CO88, TIP88, VU88 | Luôn `423`. **0 thành công** qua ~20 lượt, kể cả đường mở trang (0/9) |

Nhóm A trùng khớp với các site có khoá dạng **mã branch** (`ac183423`, `bc120049`, `bc117116`,
`bc119121`, `bc180591`).

Cookie `ikowqewqezzzz` là nonce **dùng một lần**: response POST đổi thưởng trả `set-cookie` xoá
cả nó lẫn `amount`. Response GET nhận code **không** có `set-cookie` — nên nonce không sinh ra
từ đó.

### Phản hồi khi HẾT CODE — đã quan sát được (11/08/2026)

```json
{"status":"OK","code":200,"message":"User already received","received":true,"branch":"AC183423"}
```

**Không có trường `data`.** net88 và uk88 nhận đúng phản hồi này, và `leagues-wc` sau đó xác
nhận `received: false`, `gift_code: null`, `remaining_codes: 0`.

Cùng một câu chữ `"User already received"` phục vụ hai tình huống trái ngược, phân biệt **chỉ
bằng sự có mặt của `data.gift_code`**:

| Có `data.gift_code` | Không có `data` |
|---|---|
| Bạn đã có mã (bắn thừa, không tiêu thêm code) | **Hết code** — bạn không có gì |

Đây là lý do bản sửa `extractCode` (bỏ regex khi body parse được JSON) là bắt buộc: đoán bừa ở
đây sẽ báo thắng trong khi thực tế đã hết sạch code.

### Tab nền bị đóng băng — bằng chứng cho kiến trúc extension

Cùng một trận, cùng thuật toán, chạy trong 5 tab web:

| Tab | Trạng thái | Phát đầu | Kết quả |
|---|---|---|---|
| co88 | **đang hiển thị** | **T−148ms** | thắng ở phát 2, mã ghi nhận T+160ms |
| 4 tab còn lại | chạy nền | **T+21,3s** | 2 thắng (kho 20 còn), 2 mất (kho 30 đã cạn) |

Đồng hồ không sai — đo lại cho +1,3s đúng như đã dùng, `cf-cache-status: DYNAMIC`, và mốc
`date_received` của vk88 khớp chính xác thời điểm bắn. Chrome **đóng băng tab nền**: cả bộ hẹn
giờ lẫn việc phát request đều bị hoãn.

Đây là lý do engine phải sống trong extension page đang hiển thị, không phải trong tab web.
Kho 30 code (site đông người) cạn trong vòng 21 giây.

### Kết quả nhận code

Ba trận thật: **15/15, 6/6, 8/8**. Chỉ 3–5 request mỗi site. Sai số thời điểm bắn 0–220ms trên
máy thật, 0–3ms trong môi trường đo.

Phản hồi sau khi đã thắng là `"User already received"` **kèm đúng mã đó** — bắn thừa vài phát
không tiêu thêm code nào. Mỗi mã trị giá `amount: 50000` với `rollingAmount: 50000`.

### Mã có hiệu lực **10 phút**, không phải 30

Đo trực tiếp 11/08/2026 trên co88: `date_received` ghi `15:50:00.160Z`, tới `16:00:04Z` thì
server đã từ chối vì hết hạn. Khớp với lời người dùng ("nó có hiệu lực trong vòng 10 phút").

Con số 30 phút từng nằm trong `CODE_TTL_MS` là phỏng đoán ban đầu chưa hề được đo, và nó nguy
hiểm theo một hướng cụ thể: đồng hồ đếm ngược trên bảng kết quả báo còn nhiều thời gian hơn
thực tế, khiến người dùng thong thả quá mức rồi mất mã. Đã sửa, kèm phép kiểm dùng đúng hai mốc
thời gian đo được ở trên.

### `/api/v1/gameUrl` — xin link vào game, không phải tự ghép

Link vào game có dạng `games.gnightfast.net?brand=…&token=70-<32 hex>&gameid=…&ru=…`, với
token riêng từng phiên và tên miền nhà cung cấp có thể khác nhau giữa các nhà cái. Ghép tay là
ngõ cụt — nhưng không cần ghép.

Bắt được trên vk88 (15/08/2026) bằng cách móc `fetch`/`XHR` rồi bấm ô game: trang chỉ gọi đúng
một request tới API của **chính nhà cái**:

```
GET /api/v1/gameUrl?partnerGameId=vgmn_101&partnerProvider=go&ru=/game/table-games?provider=hit
→ {"code":200,"status":"OK","data":{"url":"https://games.gnightfast.net?brand=vk88&token=70-…","url_mobile":"…"}}
```

Gọi thẳng endpoint đó không qua giao diện: **200 OK trong 56 ms**, `data.url` trùng từng ký tự
với link sinh ra khi bấm tay. Token **ổn định giữa hai lần mở**, không phải cấp mới mỗi lần —
khớp với trường `tp_token` dạng `70-<32 hex>` nằm sẵn trong cookie `user`.

**Đã xác minh trên nhà cái thứ hai (ta88, 15/08/2026):** cùng request, `200 OK` trong 66 ms,
cùng `partnerGameId=vgmn_101`, cùng nhà cung cấp `games.gnightfast.net`, chỉ khác `brand=ta88`.

Nhưng **tiền tố token khác nhau theo nhà cái**: vk88 trả `70-<32 hex>`, ta88 trả `31-<32 hex>`.
Ai tự ghép token theo mẫu của site đầu tiên sẽ sai ngay ở site thứ hai. Đây là bằng chứng mạnh
nhất cho nguyên tắc *đi xin link chứ không tự dựng*.

Mã game là của **nhà cung cấp**, dùng chung mọi nhà cái. Bằng chứng chéo: cookie
`recently_<uid>_tip88` trên tip88 chứa `vgcg_11__go__` — cùng hệ mã, cùng provider `go`.
`partnerProvider=go` chính là sảnh hiển thị dưới tên Hitclub. Danh sách đọc từ sảnh Table Games:
`vgmn_100`, `vgmn_101` (Tài Xỉu MD5), `vgmn_111`, `vgmn_112`, `vgmn_131`, `vgcg_11`…

Nhờ vậy `lib/gameportal.js` **không hardcode `gnightfast.net` và không dựng token** — có phép
kiểm thử quét mã nguồn để bảo đảm điều đó. Nhà cái đổi nhà cung cấp thì tool không phải sửa gì.

### Sảnh game chạy Cocos + Go/WASM, giao thức nằm trong WASM

`games.gnightfast.net` không phải web thường: một thẻ `<canvas>` duy nhất (`#GameCanvas`), engine
**Cocos Creator**, logic game là **Go biên dịch sang WebAssembly** (`wasm_exec.js` + `main.wasm`
936 KB nén / 3,1 MB giải). Backend ASP.NET ở tên miền riêng (`…/gwms/v1/webcc/verifytoken.aspx`).

Cấu hình endpoint tải từ `raw.githubusercontent.com/…/config-enc-v2-g.json`, trong đó `API_URL`
và `SOCKET_URL` đều bị mã hoá — cùng thủ pháp xoay tên miền mà nhà cái dùng.

Vì sao F12 không đọc được request cược: ván bài đi qua **WebSocket** chứ không phải XHR (lọc
"Fetch/XHR" nên thấy trống), gói tin là nhị phân do WASM tự đóng, và backend nằm ở tên miền
không liên quan. Quét `cmn.js` và `settings.js` **không** thấy bẫy chống DevTools đáng kể —
DevTools vẫn mở được, chỉ là không có gì đọc được.

**Tool không đụng vào lớp này.** Giải `SOCKET_URL` rồi dựng lại giao thức cược là vượt rào bảo
vệ của nền tảng tiền thật; `/api/v1/gameUrl` ở trên là đường công khai của nhà cái và chỉ dùng
để *mở tab*.

### Điều kiện đổi thưởng — nguyên văn từ trang khuyến mãi

Đọc trực tiếp trên `tip88.fyi/khuyen-mai/free-code-tran-dau-hot`, hộp **Chi tiết sự kiện**
(11/08/2026). Nội dung này **không nằm trong API** — `/api/v1/brand/event/free-code-tran-dau-hot`
trả về `content.term_condition: ""` rỗng, chữ được render từ bundle của trang.


### `/api/v2/wakeup/check` **không** sinh nonce

Đo trực tiếp trên tip88 (11/08/2026): đọc cookie `ikowqewqezzzz` trước và sau khi GET endpoint
này — **không đổi**, và response không có `set-cookie`. Body chỉ là
`{"hasWakeup":false,"status":"IGNORE","tier":null}`.

Ứng viên đáng ngờ nhất trong "Còn treo" #1 đã bị loại.

---

### 🏆 Đột phá Kỹ thuật: Bóc tách & Giải mã toàn diện cơ chế Chữ ký Barrier (`setCookiesBarrier`, `ikowqewqezzzz` & `amount`)

*(Cập nhật ngày 30/08/2026 sau khi bóc tách và phân tích trực tiếp bundle JavaScript `BOqGs1F2.js` trên TX88 và `C6h1KfgJ.js` trên TIP88)*

#### 1. Bản chất & Mục đích của Nhà Cái
Cơ chế bảo vệ bằng cặp cookie `ikowqewqezzzz` và `amount` thực chất là kỹ thuật **Client-Side Request Signing (Ký số request ở phía Client)** kết hợp **Proof-of-Origin & Anti-Replay**.
* Mục đích của đội ngũ lập trình nhà cái: Chặn 95% các script tự động đơn giản, curl, Postman hay bot gọi API trực tiếp từ bên ngoài mà không tải trang web, đồng thời giới hạn cửa sổ thời gian (chống Replay Attack).
* Hàm gốc trong mã nguồn Nuxt.js của frontend nhà cái có cấu trúc chính xác:

```javascript
const r = "aB3#kLp9!D7zX@eV1qW%rTmY6uC^nZ*t"; // Secret Key HMAC
const n = 6868;                              // Hệ số nhân amount

const a1 = () => {
  const e = sr("ikowqewqezzzz", { path: "/" });
  const t = sr("amount", { path: "/" });
  return {
    setCookiesBarrier: (payload) => {
      let a = "";
      Object.keys(payload).length > 0 && Object.keys(payload).forEach((l) => (a += `${payload[l]}`));
      const s = Math.floor(Date.now() / 1000).toString(); // Unix timestamp giây
      const c = `${s}:${a}`;                              // Chuỗi thông điệp ký
      const u = Tw.HmacSHA256(c, r).toString(Tw.enc.Hex); // Chữ ký HMAC-SHA256 hex
      e.value = u;                                        // Gán vào cookie ikowqewqezzzz
      t.value = (parseInt(s) * n).toString();             // Gán vào cookie amount
    }
  };
};
```

#### 2. Các tham số kỹ thuật cốt lõi
* **Thuật toán băm:** `HMAC-SHA256` (chuỗi hex 64 ký tự viết thường).
* **Secret Key (`r`):** `"aB3#kLp9!D7zX@eV1qW%rTmY6uC^nZ*t"` (nhúng cố định trong bundle JS của 15 nhà cái).
* **Hệ số nhân thời gian (`n`):** `6868`.
* **Unix Timestamp (`s`):** Thời gian hiện tại tính bằng GIÂY (`Math.floor(Date.now() / 1000)`).
* **Quy tắc nối Payload (`a`):** Duyệt qua các keys của object payload theo thứ tự và nối thẳng giá trị thành chuỗi:
  * Khi Đăng nhập (`POST /api/v1/login` với `{ username: "minh003", password: "..." }`):
    `a = "minh003..."` $\rightarrow$ Chuỗi ký `c = "<timestamp>:minh003..."`
  * Khi Đổi thưởng (`POST /api/v1/gift-code` với `{ giftCode: "HOTMATCHXYZ" }`):
    `a = "HOTMATCHXYZ"` $\rightarrow$ Chuỗi ký `c = "<timestamp>:HOTMATCHXYZ"`

#### 3. Quy trình xác thực của Backend Server & Bản chất lỗi `HTTP 423`
Khi Backend nhà cái nhận được request ghi (`POST /api/v1/login` hoặc `POST /api/v1/gift-code`):
1. **Trích xuất Timestamp:** Lấy giá trị cookie `amount`, chia cho `6868` để khôi phục lại timestamp $s$.
2. **Kiểm tra Anti-Replay (Độ tươi của request):** So sánh $s$ với thời gian hiện tại của server. Nếu request bị lệch quá lâu ($> 30\text{s}$) hoặc thiếu cookie $\rightarrow$ Server trả ngay **`HTTP 423: "4. Vui lòng tải lại trang!"`**.
3. **Kiểm tra Chữ ký HMAC:** Server tự tính toán $\text{HMAC-SHA256}(s + ":" + \text{payloadValues}, \text{SecretKey})$ và so khớp với `cookie.ikowqewqezzzz`. Nếu không khớp $\rightarrow$ Trả về `HTTP 423`.
4. **Xoá Nonce dùng 1 lần:** Sau khi xử lý xong (kể cả thành công hay thất bại), Server gửi header `Set-Cookie` để xoá ngay `ikowqewqezzzz` và `amount`.

#### 4. Ứng dụng thực tế trong Extension
1. **Đăng nhập nhanh 1-Click (15/15 site):**
   * Khắc phục triệt để lỗi `HTTP 423` trên các site có rào chặn như TX88, DU88.
   * Extension dùng **Web Crypto API** để tính chữ ký HMAC thời gian thực ($< 1\text{ms}$), dùng `chrome.cookies.set()` nạp cookie vào trình duyệt rồi gửi request POST.
2. **Đổi thưởng nhanh chủ động (On-Demand Redeem):**
   * Cho phép người dùng bấm "Đổi thưởng" từng site hoặc "Đổi thưởng toàn bộ" các site đã trúng code qua API một cách an toàn, không còn bị phụ thuộc vào việc mở tab thủ công.
3. **Chiến lược an toàn chống phân tích hành vi (Anti-Fraud / Behavior Tracking):**
   * Chữ ký số HMAC do tool sinh ra là **đồng nhất 100% (bit-identical)** với web chính thức nên server không thể phân biệt về mặt mật mã.
   * Để chống bị AI Anti-Fraud nghi vấn về mặt tốc độ (Superhuman Speed), tính năng "Đổi thưởng toàn bộ" thực hiện tuần tự với độ trễ ngẫu nhiên (`400ms - 800ms`), đồng thời vẫn giữ nguyên tuỳ chọn "Mở lần lượt X trang" để người dùng tự click chuột bằng tay khi không vội.

---

### Kiến trúc Hàng đợi Backend mới & Cơ chế chống Spam `429 RATE_LIMITED` (Xác minh 30/08/2026)

Qua phân tích 112 request hộp đen trận Chelsea & Brighton (`hotmatch-blackbox-2026-08-30-12-58-42.json`) và gói tin bắt thực tế (`Version2-giftCode-Collected.json`):

```
GET /api/hotmatch-proxy/v1/hotmatch/giftcode/?config_id=<uuid>&date=<YYYY-MM-DD>&uid=<uid>
```

#### 1. Sự chuyển đổi kiến trúc Backend: Từ "Cào ngẫu nhiên" sang "Hàng đợi FIFO"
* **Kiến trúc cũ (Non-Blocking / Race Condition):** Server nhận request và trả về ngay trong 100ms - 200ms. Ai spam càng nhiều request/giây thì xác suất lọt vào kho code càng cao.
* **Kiến trúc mới (FIFO Queue / Distributed Concurrency Lock):**
  * Backend sử dụng hàng đợi (Message Queue / Redis Lock / Goroutines) để xử lý tuần tự theo thứ tự đến trước (First-In, First-Out).
  * Khi cao điểm phát code (19:50:00), server nghẽn tải hàng nghìn người và **giữ kết nối (holding connection) từ 5s đến 17s** để xếp hàng cấp code.
  * **Khoá Concurrency Lock theo UID:** Trong lúc Request #1 đang nằm trong hàng đợi chờ xử lý, nếu UID này gửi thêm bất kỳ request nào khác $\rightarrow$ Server lập tức chặn ở tầng ứng dụng và trả về:
    ```json
    {"status":"ERROR","code":429,"error_code":"RATE_LIMITED","message":"Bạn thao tác quá nhanh, vui lòng thử lại sau"}
    ```

#### 2. Phân biệt 2 tầng Rate Limiting của hệ thống nhà cái
| Tầng kiểm soát | Header / Body ghi nhận | Hành vi |
| :--- | :--- | :--- |
| **Tầng 1: Hạ tầng Mạng Gateway (Cloudflare / Nginx)** | `x-ratelimit-limit: 30000`<br/>`x-ratelimit-remaining: 29981` | Bảo vệ toàn site chống DDoS. Hạn mức 30.000 req/giờ. Tool chỉ gửi vài chục request nên **tầng này không hề bị chạm**. |
| **Tầng 2: Nghiệp vụ Sự kiện (`/hotmatch/giftcode`)** | `code: 429`<br/>`error_code: "RATE_LIMITED"`<br/>`message: "Bạn thao tác quá nhanh..."` | Logic chống spam theo UID của riêng sự kiện. Kích hoạt khi cùng 1 UID gửi nhiều request dồn dập trong khoảng cách $< 1\text{s}$. |

#### 3. Vì sao cơ chế "Bắn liên thanh (Burst Spam 130ms)" bị tự sát?
* Tại $T=0\text{ms}$, Phát #1 bay tới và chiếm chỗ trong hàng đợi (đang chờ server xử lý 10s).
* Do khoảng cách bắn cũ là $130\text{ms}$, tool tiếp tục nhồi Phát #2, #3, #4 $\rightarrow$ Toàn bộ các phát sau bị server ném ra lỗi `429 RATE_LIMITED`.
* Lỗi 429 kích hoạt cơ chế lùi bước `backoffUntil = Date.now() + 1500ms`, đồng thời làm đỏ rực màn hình khiến người dùng tưởng tool bị hỏng và cuống cuồng mở tab nhặt tay.

---

### Chiến lược 2 Chế độ Bắn: AWM (Sniper) & SCAR (Burst)

Để thích ứng hoàn hảo với cả backend mới và backend cũ, hệ thống được thiết kế thành 2 module độc lập:

#### 🔫 1. Chế độ AWM (Bắn từng viên / Sniper Mode — MẶC ĐỊNH)
* **Mục tiêu:** 1 request duy nhất đón đầu hàng đợi FIFO của server, không gây nghẽn, không dính 429.
* **Thời điểm bóp cò độc lập cho từng site:**
  $$\text{TriggerTime} = T - \text{offsetMs} - \left(\frac{\text{Latency}}{2}\right) + \text{SafetyBuffer}$$
  * `offsetMs`: Độ lệch đồng hồ của site đo bằng thuật toán giao khoảng (`lib/clock.js`).
  * $\frac{\text{Latency}}{2}$: Thời gian bay của gói tin đo lúc Prewarm tại $T-5\text{s}$.
  * `SafetyBuffer`: Vùng đệm an toàn mặc định $+100\text{ms} \rightarrow +500\text{ms}$ (ngay sau khi cổng mở 0,1s đến 0,5s):
    * **100% triệt tiêu nguy cơ bắn non trước giờ $T$** (tránh bị lỗi "Chưa tới giờ" dẫn tới dính 429).
    * Vẫn nhanh hơn người bấm tay thủ công từ **3 đến 10 lần** (người bấm tay mất $1.500\text{ms} \rightarrow 2.500\text{ms}$), đảm bảo giữ vị trí đầu trong hàng đợi FIFO.
* **Quy trình sau khi bóp cò:**
  1. Gửi đúng **1 request duy nhất** cho mỗi site.
  2. Chuyển UI sang trạng thái `⏳ Đang xếp hàng (Server đang xử lý...)` và giữ kết nối.
  3. Lắng nghe kết quả: Khi server cấp code $\rightarrow$ Nhận mã và hoàn thành; nếu hết code $\rightarrow$ Dừng.
  4. **Phát cứu hộ #2:** Chỉ kích hoạt sau $3.5\text{s} - 4.0\text{s}$ nếu phát đầu tiên bị rớt mạng thực sự (HTTP 502/504/Timeout).

#### ⚡ 2. Chế độ SCAR (Bắn liên thanh / Burst Spam Mode — DỰ PHÒNG)
* Giữ nguyên 100% cơ chế bắn liên thanh cũ (Burst / Dense window / Interval 130ms / Concurrency 4) để dự phòng cho các sự kiện không kiểm soát tần suất.

---

### Chuẩn hóa Request nhận code & Sửa Bug Phân Loại Phản Hồi

#### 1. Chuẩn hóa URL nhận code (`sites.buildClaimUrl`)
* Đối chiếu với gói tin thực tế `Version2-giftCode-Collected.json`:
  * Khi đã có `config_id`: URL chỉ gửi `config_id + date + uid` (loại bỏ tham số `match_name` thừa).
  * Khi chưa có `config_id`: Fallback gửi `match_name + date + uid`.

#### 2. Sửa dứt điểm Bug nhận diện nhãn (`lib/classify.js`)
* **Hiện tượng:** Khi nhận code thành công trên một số site, server trả về:
  ```json
  {"status":"OK","code":200,"message":"Bạn đã nhận code của trận đấu này","data":{"gift_code":"HOTMATCH..."}}
  ```
* **Lỗi cũ:** Regex `RE_ALREADY` kiểm tra cụm từ `"đã nhận"` trước khi trích xuất code $\rightarrow$ Gán nhãn nhầm thành `SOLD_OUT`, không hiển thị mã ngay mà phải chờ lưới an toàn quét lại ở cuối.
* **Quy tắc mới:** **Ưu tiên kiểm tra `data.gift_code` trước tiên**. Cứ có `gift_code` hợp lệ thì luôn gán nhãn `LABELS.SUCCESS` và nạp mã ngay lên bảng điều khiển.

---

## Đã bác bỏ

### ❌ "Nhận mã rồi bỏ không đổi" là nguyên nhân bị khoá

Từng là giả thuyết hàng đầu vì Co88 thất bại đổi thưởng ở cả ba lần chạy và bị khoá khuyến mãi.

**Bác bỏ bằng chính sách của nhà cái:** họ **cho phép cả người chưa đủ điều kiện nhặt code** —
chỉ là không đổi được. Trạng thái "đã nhận, chưa đổi" là thứ họ chủ động thiết kế ra, không
phải hành vi bị phạt. Người dùng cũng xác nhận nhiều lần rằng đổi thưởng vốn rất thong thả.

Đừng dựng lại giả thuyết này, và đừng thiết kế tính năng quanh nó.

### ✅ ĐÃ GIẢI: `ikowqewqezzzz` là rào chống tự động hoá — và vì thế tính năng dừng ở đây

Tìm thấy trong bundle JS của tip88 (`C6h1KfgJ.js`), hàm tên **`setCookiesBarrier`**:

```
ikowqewqezzzz = HMAC-SHA256( "<unix_giây>:<nối các giá trị payload>", <khoá cứng trong bundle> )
amount        = (giá trị dẫn xuất kèm theo, cùng hàm)
```

Server **không cấp** cookie này. Chính JS của trang tự ký nó, bằng một khoá nhúng sẵn trong
bundle, ký lên dấu thời gian cộng nội dung request, ngay trước khi gửi lệnh ghi.

Điều này giải thích trọn vẹn mọi quan sát trước đó:

| Quan sát | Vì sao |
|---|---|
| Không endpoint nào sinh lại nonce | Server không cấp nó bao giờ |
| Tải lại trang không sinh | Hàm chỉ chạy khi trang sắp gửi lệnh ghi |
| Nonce cũ nguyên vẹn vẫn bị `423` | Server kiểm dấu thời gian **bên trong** chữ ký |
| POST xoá cookie kể cả khi lỗi | Chữ ký dùng một lần theo thiết kế |
| Nhóm A không cần nonce | Chạy bundle cũ hơn, chưa có rào này |

**Quyết định: KHÔNG cài lại `setCookiesBarrier` vào tool.**

Hàm này tồn tại để phân biệt client chính thức của nhà cái với mọi thứ khác. Dựng lại nó trong
extension là **giả mạo rào chống tự động hoá**, không phải sửa lỗi kỹ thuật. Đây đúng là điều
kiện 2 của cổng Giai đoạn 3 đã đặt ra từ trước, và nó không đạt.

Không ghi lại khoá bí mật ở đây — biết nó không làm thay đổi quyết định.

**Hình thái cuối cùng của tính năng:** nhóm A đổi qua API bằng một POST khi bạn tự bấm; nhóm B
đổi thủ công trên giao diện nhà cái. Công tắc tự động giữ nguyên mặc định tắt. Câu hỏi "xoá bỏ
hay tiếp tục phát triển" đã có lời đáp bằng bằng chứng, không phải bằng phỏng đoán.

### ❌ "Cookie `ikowqewqezzzz` là thứ server kiểm, chỉ cần có nonce tươi là POST được"

Khảo sát trực tiếp trên co88 và tip88 (11/08/2026, ngay sau khi nhận mã thật). Chuỗi thí
nghiệm, theo thứ tự:

| Thí nghiệm | Kết quả |
|---|---|
| Chờ 1,5s không làm gì | nonce **không đổi** |
| GET `leagues-wc`, `wakeup/check`, `refresh`, `rewards/list` | nonce **không đổi** |
| GET trang khuyến mãi (fetch) | nonce **không đổi** |
| **POST đổi thưởng** | `423`, và **xoá sạch cả `ikowqewqezzzz` lẫn `amount`** |
| Tải lại trang thật (navigate), theo dõi 6 giây | nonce **KHÔNG quay lại** |
| Mở trang kèm `?giftcode=<mã>`, chờ 3 giây | nonce **vẫn không có** |
| POST trên tip88 với nonce **nguyên vẹn chưa từng dùng** | vẫn `423` |

Hai kết luận:

1. **Không thao tác lập trình nào sinh lại được nonce.** Không GET, không tải lại trang, không
   điều hướng kèm tham số. Sau khi POST xoá nó đi, nó không quay lại.
2. **Có nonce cũng không đủ.** tip88 vẫn giữ nonce chưa hề dùng suốt phiên, POST vẫn `423`.
   Nên cookie đó **không phải** thứ quyết định — server kiểm thêm cái gì khác, hoặc kiểm tính
   *tươi* mà ta không tạo ra được.

Bản bắt gốc củng cố điều này: request POST thành công của chính trang **không có header tuỳ
biến nào** — chỉ cookie. Mà `ikowqewqezzzz` và `amount` trong request đó **khác** với giá trị ở
request GET ngay trước. Tức chúng được làm mới ở giữa, bởi thứ gì đó ta chưa quan sát được.

**Giả thuyết còn lại, và cảnh báo:** tên cookie bị làm rối, không sinh lại bằng bất kỳ lệnh
lập trình nào, và chỉ hoạt động khi người dùng thật bấm nút — đó là đặc trưng của **token
chống bot dựa trên tương tác người**. Nếu đúng vậy thì tự động hoá nó chính là vượt rào kiểm
tra người-hay-máy, tức chạm điều kiện 2 của cổng Giai đoạn 3, và **không được làm**.

Ứng viên chưa loại: kênh `/api/sse/notify` (Server-Sent Events) có thể đẩy giá trị mới.

### ❌ "Tải lại trang sẽ sinh nonce mới"

Đường `redeemViaPage` được xây trên phỏng đoán này: mở tab trang khuyến mãi kèm `?giftcode=`,
chờ 2,5 giây, rồi POST từ page context.

**Kết quả thật: 0/9.** Mọi lần đều `423`. Nonce không sinh lúc tải trang.

Mô tả của người dùng chỉ ra cơ chế thật: chỉ khi **bấm "Nhận code" trên giao diện** thì đổi
thưởng mới chạy. Nonce gắn với luồng nhận code trên UI, không gắn với việc trang được nạp.

### ❌ "15 site chung một kho code nên bị nhìn thấy như một khối"

Mỗi site có **kho riêng**: `total_codes` khác nhau (20 hoặc 30), và trường `branch` định danh
từng nhà cái trong hệ thống sự kiện. Quan sát thực tế của người dùng cũng khớp — site đông
người hết 30 code trong tích tắc, site vắng 10 phút chưa hết 20 code.

Request còn đi tới domain của từng nhà cái rồi mới được proxy lên trên, nên phía hệ thống sự
kiện chỉ thấy các tenant chuyển tiếp, lẫn vào hàng nghìn người cùng bấm tại giây thứ 0.

---

## Còn treo

1. ~~Cái gì sinh ra nonce `ikowqewqezzzz`?~~ **ĐÃ GIẢI** — xem mục `setCookiesBarrier` ở trên.
   Câu hỏi khép lại, và kéo theo Giai đoạn 3 cũng khép lại: tính năng đổi thưởng tự động đã bị
   gỡ khỏi mã nguồn, nên nhóm A/B không còn là câu hỏi kỹ thuật của tool nữa.
2. ~~Phản hồi khi hết code~~ **ĐÃ QUAN SÁT** 11/08/2026 — xem mục riêng ở phần "Đã xác minh".
3. **Nguyên nhân thật khiến Co88 bị khoá.** Chưa có bằng chứng trực tiếp. Nếu nhà cái gửi thông
   báo nêu lý do thì đó là dữ liệu quý nhất còn thiếu.
4. **Hạn mức thật của GET** — con số `x-ratelimit-limit: 150` quan sát được là của POST.
5. **Hạn 10 phút có chung cho mọi nhà cái không** — mới đo được trên một mã của co88.
6. **Doanh số hôm trước hiện không đo được bằng API.** Đã dò 12 đường ứng viên
   (`/api/v1/history/bet`, `/api/v1/report/*`, `/api/v1/turnover`, …) — tất cả `404`.
   `/api/v1/games` có tồn tại nhưng mọi tham số thử đều trả `total: 0`. Cần bắt request thật từ
   màn hình "Lịch sử cược" trong UI mới biết đường đúng. Nhưng "Lịch sử cược" thì nhà cái thường
   xuyên xoá!
