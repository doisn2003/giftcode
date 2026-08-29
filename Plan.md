# HotMatch Claimer — Chrome Extension nhận gift code 15 site

## Context

Bạn có tài khoản trên 15 nhà cái, tất cả dùng chung một hệ thống sự kiện "Trận đấu nổi bật" phát gift code. Mỗi trận chỉ có ~20-30 code cho >100 người, hết trong ~5 giây. Thao tác tay (Ctrl+Tab + click) gần như không kịp, lại còn hay dính lỗi "Có lỗi xảy ra, vui lòng thử lại sau" phải bấm 10-20 lần.

Mục tiêu: một công cụ bắn request nhận code **đúng thời điểm, đồng loạt 15 site, tự retry thông minh khi gặp lỗi tạm thời**, rồi tự đổi thưởng. Cộng thêm bảng điều khiển gom số dư / phiên đăng nhập / domain về một chỗ, và **một hộp đen tích luỹ tri thức** để tool tự khá lên sau mỗi trận.

Phạm vi đã chốt: **chỉ Chrome Extension** (không server), **chạy khi bạn có mặt** (bạn tự ARM trước trận), **nhập tay tên trận + giờ kickoff**.

---

## Phát hiện từ dữ liệu đã có

| # | Phát hiện | Hệ quả thiết kế |
|---|---|---|
| 1 | Countdown kết thúc **đúng giờ kickoff** (3 card trong ảnh đều quy về mốc 03:31:33) | Thời điểm bắn tính trước tuyệt đối, chỉ cần đồng bộ đồng hồ |
| 2 | Cookie `ikowqewqezzzz` + `amount` **đổi giá trị giữa 2 request**, POST trả `set-cookie` xoá cả hai (Expires 1970) | Nonce dùng-một-lần do JS trang sinh ra → **phải bắn từ trong tab thật**, không thể replay từ ngoài |
| 3 | `content-length: 27` + referer `?giftcode=HOTMATCHPXGM` → body POST là `{"giftcode":"..."}` (đúng 27 byte) | Không cần đoán payload đổi thưởng |
| 4 | Request lúc 18:51 GMT 08/08 nhưng gửi `date=2026-08-09` | `date` là **ngày theo giờ VN (UTC+7)**, tính từ kickoff theo `Asia/Ho_Chi_Minh` |
| 5 | Giao diện cắt tên đội ("Cucuta Deport...") nhưng API cần chuỗi đầy đủ nối bằng ` & ` | Nhập tay → **bắt buộc có cơ chế kiểm chứng chính tả trước giờ G** |
| 6 | Cookie `user` chứa JSON có `id`, `balance`, `username`, `is_login` | Đọc uid + số dư + trạng thái phiên **không tốn một request nào** |
| 7 | POST trả `x-ratelimit-limit: 150` / `-remaining` / `-reset` | Tự điều tiết nhịp theo hạn mức thật — nhưng đây là hạn mức của **POST**, hạn mức của GET còn phải đo |
| 8 | Request Google Analytics là `en=page_view`, `dl` chỉ khác `dr` ở `?giftcode=` | Telemetry thuần → **bỏ qua**. Chi tiết bên dưới |

**Hai endpoint cốt lõi** (giả định path giống nhau trên 15 site, xác minh ở Phase 1):
- **Nhận code — ĐÂY LÀ CUỘC ĐUA**: `GET /api/hotmatch-proxy/v1/hotmatch/giftcode/?match_name=<Nhà> & <Khách>&date=<YYYY-MM-DD>&uid=<id>`
- Đổi thưởng — thong thả, có 30 phút: `POST /api/v1/gift-code` body `{"giftcode":"<CODE>"}`

### Về request Google Analytics — vì sao bỏ qua

`POST https://analytics.google.com/g/collect?v=2&tid=G-5MH0KEJS1B&...&en=page_view`

Đây là GA4 Measurement Protocol do gtag.js tự bắn. `tid` khớp cookie `_ga_5MH0KEJS1B` của site → property GA của chính họ, dùng đọc báo cáo lưu lượng. Tên sự kiện là `page_view` (không phải sự kiện nghiệp vụ), và `dl` chỉ khác `dr` đúng ở tham số `?giftcode=HOTMATCHPXGM` — tức nó bắn ra **chỉ vì app vừa đổi URL**, đặc trưng của SPA route tracking.

Không quan trọng, vì: (a) request đi thẳng tới Google, server nhà cái không thấy; (b) trả `204 No Content`, fire-and-forget, không có token/nonce chảy ngược về luồng nhận code; (c) trình chặn quảng cáo khiến vô số người dùng thật không bắn GA, nên không thể dùng làm tín hiệu chống bot.

**Nhưng nó gợi ra một cải tiến.** Luồng thật: GET trả code → app gắn `?giftcode=CODE` vào URL → modal đổi quà hiện ra → gtag tự bắn. Nên sau khi GET thành công, tool sẽ **đặt URL y hệt** (`history.pushState`). Được ba thứ miễn phí: modal hiện lên để bạn xác nhận bằng mắt, gtag của trang tự bắn page_view (không viết dòng nào), và state machine của trang tự tiếp quản. Ta không mô phỏng GA — ta chỉ không bỏ qua bước khiến nó xảy ra.

*Không có nguy cơ POST trùng:* bạn xác nhận modal đổi quà chờ click thủ công chứ không tự bắn POST. Nên `pushState` thuần tuý là hiển thị + telemetry, còn **việc đổi thưởng hoàn toàn do tool kiểm soát**, không phải giành quyền với trang.

---

## Ranh giới tôi giữ

Tool hành xử **đúng như chính bạn, chỉ chính xác và ít lãng phí hơn**: session thật, IP thật, trình duyệt thật, nonce do JS của site tự sinh. Không proxy rotation, không giả fingerprint, không giải CAPTCHA, không đa tài khoản, không đặt cược hộ, không lưu mật khẩu.

Lý do kỹ thuật (không chỉ nguyên tắc): session gắn với tài khoản bạn, nên một session VN đột nhiên gọi API từ IP lạ là tín hiệu bất thường **rõ hơn** việc bấm nhanh. Cách an toàn nhất trùng với cách hiệu quả nhất.

Rủi ro cần bạn nắm: việc này nhiều khả năng trái ToS nhà cái, hậu quả nếu bị phát hiện là khoá tài khoản.

---

## Kiến trúc

Không server. **Trang Dashboard chính là "não"** — nó là extension page nên không bị Chrome bóp timer khi đang mở, giải quyết luôn vấn đề vòng đời service worker của MV3.

```
┌─ Dashboard page (bạn mở, để đó)  ← orchestrator, UI, lịch bắn, hộp đen, thống kê
│    └── ARM → đẩy lịch xuống 15 tab trước T-10s
│
├─ Service Worker  ← "máy nhịp": gửi tick không bị throttle cho các tab
│    └── đọc chrome.cookies (uid/balance/phiên) · quản tab · dò domain
│
└─ Content script × 15 tab site  ← "tay bắn"
     ├─ bridge.js (ISOLATED)  : nhận lệnh, báo kết quả
     └─ claim-engine.js       : đồng bộ đồng hồ, burst GET, pushState, POST đổi thưởng
```

**Vì sao bắn từ trong tab:** phát hiện #2. Chỉ khi request xuất phát từ tab thật thì cookie nonce mới đúng và mới được JS của trang tái sinh sau mỗi lần dùng.

**Vấn đề timer:** bạn có 15 tab, chỉ 1 tab hiện; Chrome bóp timer ở tab ẩn. Xử lý bằng **metronome**: SW (không bị bóp) gửi tick từ T-3s, content script dùng vòng lặp `MessageChannel` (task queue, không phải timer nên không bị clamp) để canh mốc chính xác tới ~5ms.

*Dự phòng nếu đo thấy trong-tab quá chậm:* bắn thẳng từ Dashboard bằng `fetch(..., {credentials:'include'})` với host permission, chỉnh `Origin`/`Referer` qua `declarativeNetRequest.updateSessionRules`. Nhanh hơn, không lo throttle, nhưng mất khả năng tái sinh nonce. Phase 4 đo cả hai bằng log thật rồi giữ cái thắng.

---

## Cơ chế bắn — dồn toàn lực vào GET

Bạn đã xác nhận **GET mới là cuộc đua**. Điều này định hình toàn bộ chiến lược:

**Toàn bộ hạn mức request đổ vào GET.** POST đổi thưởng bị **cấm chiếm slot trong cửa sổ burst** — nó có 30 phút, xếp hàng chạy sau, tuần tự, ưu tiên thấp nhất.

**Cửa sổ tập trung.** ~20-30 code cho >100 người, hết trong ~5s → trận đấu thực sự nằm ở T+0 đến T+5s. Nhịp:

| Mốc | Hành động |
|---|---|
| T-60s | Đồng bộ đồng hồ (~8 mẫu `HEAD`, giao khoảng), mở/ghim tab, đẩy lịch xuống content script |
| T-5s | Hâm nóng kết nối (bắt tay TLS + H2 xong trước, tiết kiệm 100-300ms) |
| T-3s | SW bắt đầu gửi tick metronome |
| **T-150ms** | Phát đầu tiên — bắn sớm để request *đến nơi* đúng lúc mở cổng |
| T-150ms → T+6s | **Burst dày**: mỗi ~120ms, tối đa 6 request đang bay cùng lúc, jitter ±20ms giữa các site |
| T+6s → T+30s | Giãn còn ~1s/lần, phòng trường hợp phát muộn hoặc có code bị trả lại |
| Sau đó | Dừng burst → chốt **danh sách site thắng** → chỉ site trong danh sách đó mới vào hàng đợi POST |

**Đồng bộ đồng hồ.** Header `Date` chỉ có độ phân giải giây, nên dùng **giao khoảng**: mỗi mẫu cho khoảng `[serverMs − localMid, serverMs + 1000 − localMid]`; giao 8 khoảng lại còn sai số vài chục ms. Offset lưu **riêng từng site**.

**Phân loại phản hồi** — chỗ giải quyết cái đau "bấm 10-20 lần":

| Phản hồi | Nghĩa | Hành động |
|---|---|---|
| 200 + có code | Thắng | Dừng site đó → pushState → xếp hàng đổi thưởng |
| 200 + rỗng, chưa tới giờ | Cổng chưa mở | Giữ nhịp |
| 200 + báo hết code | Thua trận này | **Dừng hẳn** (đừng phí hạn mức) |
| 5xx / "Có lỗi xảy ra" | Quá tải tạm thời | **Retry ngay, không chờ** |
| 429 / `x-ratelimit-remaining` thấp | Chạm trần | Giãn nhịp theo `x-ratelimit-reset` |
| 403 + HTML challenge | Cloudflare chặn | Dừng site đó, cảnh báo để bạn xử lý tay |
| 401 | Phiên chết | Cảnh báo, mở trang đăng nhập |

Bảng này **không hardcode** — nó đọc từ từ điển phản hồi ở phần dưới, nên siết dần được sau mỗi trận mà không phải sửa code.

---

## Bảng kết quả & đổi thưởng

Burst kết thúc → dashboard chốt ngay **danh sách site đã lấy được code**, và đó là danh sách duy nhất mà POST đổi thưởng được phép chạm tới. Site thua không bắn POST, không tốn hạn mức, không sinh log rác.

```
✅ ĐÃ LẤY ĐƯỢC CODE — 7/15 site
┌──────────┬────────────────┬──────────┬───────────┬──────────────┐
│ Site     │ Code           │ Còn lại  │ Đổi thưởng│              │
├──────────┼────────────────┼──────────┼───────────┼──────────────┤
│ tip88    │ HOTMATCHPXGM   │ 28:14    │ ✅ Xong    │ [Chi tiết]   │
│ uk88     │ HOTMATCHQR4T   │ 28:11    │ ⏳ Đang... │ [Chi tiết]   │
│ tx88     │ HOTMATCHK2WD   │ 28:09    │ ⚠️ Lỗi     │ [Thử lại]    │
└──────────┴────────────────┴──────────┴───────────┴──────────────┘
                                          [Đổi tất cả] [Copy hết]

❌ Không lấy được — 8 site   (hết code: 5 · lỗi phiên: 1 · Cloudflare: 2)
```

- **Đồng hồ 30 phút riêng từng code**, đếm ngược trực tiếp — không để code chết vì quên.
- **Code lưu bền ngay khi nhận** vào IndexedDB + `chrome.storage`. Trình duyệt sập hay đóng nhầm tab cũng không mất; mở lại dashboard là thấy nguyên.
- **Chế độ đổi thưởng**: mặc định tự động (bạn đã chọn ở phần phạm vi), có công tắc chuyển sang thủ công nếu bạn muốn tự click như hiện nay. Dù ở chế độ nào, nút **"Đổi thưởng"** từng dòng và **"Đổi tất cả"** luôn có sẵn.
- **Hàng đợi tuần tự, giãn cách**: POST chạy lần lượt từng site chứ không đồng loạt — không có gì phải vội trong 30 phút, và như vậy tránh dồn cục sau burst.
- **Thông báo hệ thống** (`chrome.notifications`) khi burst xong: "Thắng 7/15 site" — bạn không phải dán mắt vào dashboard suốt.
- Nút **Copy** từng code và copy toàn bộ, phòng khi bạn muốn tự vào site đổi tay.

---

## Hộp đen & tri thức tích luỹ

Đây là phần bạn yêu cầu thêm, và nó phải có **từ ngày đầu** — nếu bật muộn thì dữ liệu trận đầu tiên (quý nhất) mất luôn.

**1. Hộp đen (IndexedDB, quyền `unlimitedStorage`).**
- Store `attempts`: mỗi lần bắn ghi `{ts, site, matchKey, phase, url, status, respHeaders(ratelimit/date/cf-ray), body(cắt 2KB), tSent, tFirstByte, tDone, offsetUsed, classification}`.
- Store `runs`: mỗi trận ghi `{matchName, kickoffVN, armedAt, snapshot cấu hình đã dùng, kết quả từng site}`. Nhờ snapshot này, mọi kết quả đều **quy kết được về tham số nào sinh ra nó**.
- Tự dọn dữ liệu quá 90 ngày.

**2. Từ điển phản hồi — vòng lặp học quan trọng nhất.**
Chuẩn hoá body (bỏ mã/id/timestamp) → băm thành chữ ký → lưu `{sig, mẫu, số lần gặp, lần đầu/cuối, nhãn}`. Dashboard hiện "Chưa gán nhãn (3)"; bạn gán một lần (NOT_YET / SOLD_OUT / TRANSIENT / THROTTLED / SESSION_DEAD), `classify.js` đọc bảng này lúc chạy. **Tool tự thông minh lên sau mỗi trận, không cần tôi sửa code.**

**3. Sổ tay `docs/KNOWLEDGE.md`.**
Văn bản người đọc được, tích luỹ sự thật đã xác nhận: hình dạng endpoint từng site, hành vi nonce, cửa sổ rate limit, đặc thù riêng từng nhà cái — và **cả những giả thuyết đã bị bác bỏ** (tiết kiệm thời gian cho tương lai nhiều nhất). Dashboard có nút "Ghi phát hiện" xuất sẵn đoạn Markdown kèm timestamp và id bằng chứng để bạn dán vào.

**4. Thống kê + đề xuất tinh chỉnh.**
Tỉ lệ thắng theo site và theo thời gian; phân phối độ trễ first-byte từng site; histogram loại lỗi. Từ đó sinh gợi ý cụ thể, ví dụ *"uk88 thắng 0/8, first-byte p50 480ms so với tip88 190ms → tăng leadMs của uk88 lên 400ms"*.

**5. Cấu hình riêng từng site + A/B.**
`leadMs`, `intervalMs`, `concurrency` đặt được riêng cho mỗi site. Cố ý đặt khác nhau giữa các site để so sánh; `runs` đã lưu snapshot nên đọc ra ngay tham số nào thắng.

**6. Xuất / nhập gói dữ liệu.**
Một file JSON gồm runs + attempts + từ điển + cấu hình + ghi chú. Dùng để backup khi cài lại extension, chuyển máy, và **đưa cho tôi ở phiên làm việc sau để phân tích và tinh chỉnh**.

---

## Nhập tay tên trận — chống sai chính tả

Sai một ký tự là hỏng cả 15 site cùng lúc, nên form thiết kế để sai là thấy ngay:

- **Hai ô riêng** "Đội nhà" / "Đội khách" → tự nối thành `Nhà & Khách`. Bạn không phải gõ dấu `&`.
- **Chuẩn hoá tự động**: trim, gộp khoảng trắng đôi, cảnh báo nếu tên đã chứa `&` hoặc có khoảng trắng thừa.
- **Xem trước URL thật** đã URL-encode: `...match_name=Independiente%20Santa%20Fe%20%26%20Boyaca%20Chico&date=2026-08-09&uid=...`
- **Nút "Thử nghiệm"** ← quan trọng nhất. Bắn **một** GET thật lên cả 15 site *trước giờ G*. Tên đúng → server trả lỗi kiểu "chưa đến giờ"; tên sai → lỗi khác hẳn (không tìm thấy trận). Phân biệt được ngay, sửa trước khi vào cuộc. Tốn 15 request, làm một lần, vô hại. Mọi phản hồi đều nạp vào từ điển.
- **Giờ kickoff**: date picker + `HH:MM`, khoá cứng `Asia/Ho_Chi_Minh`, mặc định hôm nay/ngày mai. Hiện `date` sẽ gửi + đếm ngược trực tiếp để bạn đối chiếu với countdown trên site.
- **Một trận → 15 site**: nhập một lần, áp cho tất cả. Tắt/bật từng site được.
- **Lịch sử trận đã nhập**: gợi ý lại tên đội đã dùng, giảm gõ và giảm sai.
- Bổ trợ: nút **"Hút tên từ tab"** cố đọc tên đầy đủ từ state JS của trang đang mở để điền sẵn — bạn vẫn duyệt lại bằng mắt.

---

## Bốn nghiệp vụ phụ

**Số dư + thống kê.** Đọc cookie `user` qua `chrome.cookies.get` → `balance`, `id`, `username`. **Không tốn request nào.** Bảng 15 dòng + tổng số dư + snapshot theo ngày. (Nếu `balance` hoá ra là giá trị lúc đăng nhập chứ không cập nhật, Phase 5 bổ sung gọi endpoint số dư — tìm được nhờ hộp đen.)

**Giám sát phiên.** Kiểm tra `is_login` + giải payload JWT trong cookie `user` (`iat`, `domain`) theo chu kỳ. Đèn xanh/vàng/đỏ mỗi site, nút "Mở trang đăng nhập" — **bạn tự nhập mật khẩu, tool không lưu**.

**Tự mở tab + đổi thưởng.** T-60s tự mở/ghim tab 15 site. Nhận code xong → pushState để modal hiện lên xác nhận bằng mắt → site đó vào danh sách thắng → hàng đợi POST (xem mục *Bảng kết quả & đổi thưởng*). Tuỳ chọn tự đóng tab của các site thua ngay sau burst để đỡ rối.

**Dò domain đổi đuôi.** `chrome.cookies.getAll({name:'is_login'})` liệt kê mọi domain đang đăng nhập; đối chiếu tiền tố với danh sách thương hiệu (`tip88`, `uk88`, `tx88`, `ta88`, `k88`, ...) → cập nhật domain mới. Cộng thêm: học từ chính lần bạn truy cập, đánh dấu domain chết khi request fail, sửa tay được. Cần `host_permissions` rộng vì match pattern của Chrome không cho wildcard TLD — khai báo dạng optional để bạn tự cấp, và **content script chỉ inject vào 15 domain đã biết**.

---

## Cấu trúc file

Vanilla JS, **không build step** — sửa xong Reload extension trong 2 giây.

```
D:\giftcode\extension\
  manifest.json                 MV3; permissions: cookies, tabs, scripting, storage, alarms,
                                unlimitedStorage, notifications, declarativeNetRequest;
                                optional_host_permissions
  background/sw.js              metronome, chrome.cookies, quản tab, dò domain, đăng ký content script động
  dashboard/
    dashboard.html/.css/.js     UI + orchestrator + lịch bắn  ← trái tim
    views/sites-table.js        bảng 15 site: domain, phiên, số dư, offset, trạng thái
    views/match-form.js         form nhập trận + Thử nghiệm + xem trước URL
    views/results.js            bảng site thắng + code + đồng hồ 30', hàng đợi đổi thưởng
    views/live-log.js           log thời gian thực từng lần bắn
    views/knowledge.js          từ điển phản hồi, thống kê, đề xuất tinh chỉnh, xuất/nhập
  content/
    bridge.js                   ISOLATED world: cầu nối SW ↔ engine
    claim-engine.js             đồng bộ đồng hồ, burst GET, pushState, POST đổi thưởng
  lib/
    sites.js                    registry 15 thương hiệu + domain hiện hành
    clock.js                    ước lượng offset bằng giao khoảng
    classify.js                 phân loại phản hồi (đọc từ từ điển, không hardcode)
    blackbox.js                 IndexedDB: attempts + runs + từ điển + xuất/nhập
    vn-time.js                  kickoff → date param theo Asia/Ho_Chi_Minh
    storage.js
D:\giftcode\docs\KNOWLEDGE.md   sổ tay tri thức tích luỹ
```

---

## Thứ tự thực hiện

**Phase 1 — Khung + quan sát + hộp đen.** Extension load được; registry 15 site; đọc cookie ra uid/balance/phiên; bảng 15 site; đồng bộ đồng hồ và hiện offset. **Hộp đen bật ngay từ đây** để không mất dữ liệu trận đầu. Xác minh sớm: path `/api/hotmatch-proxy/...` và `/api/v1/gift-code` có giống nhau trên 2-3 site ngoài tip88 không.

**Phase 2 — Form trận + Thử nghiệm.** Nhập trận, chuẩn hoá, xem trước URL, đếm ngược. Nút Thử nghiệm bắn 1 GET/site, hiện nguyên response, nạp vào từ điển. **Chốt phase khi bạn phân biệt được response "tên đúng" và "tên sai".**

**Phase 3 — Engine bắn.** ARM → mở tab → metronome → burst dồn lực vào GET → phân loại → pushState → xếp hàng POST đổi thưởng. Diễn tập bằng một trận thật.

**Phase 4 — Siết theo dữ liệu thật.** Từ hộp đen: chỉnh leadMs/nhịp/song song từng site, xác định `ikowqewqezzzz` có phải tái sinh mỗi lần không, đo hạn mức thật của GET, đo trong-tab vs bắn-từ-dashboard rồi giữ cái thắng, gán nhãn từ điển, viết `KNOWLEDGE.md`.

**Phase 5 — Nghiệp vụ phụ.** Thống kê số dư theo ngày, cảnh báo phiên, dò domain tự động, panel đề xuất tinh chỉnh.

---

## Kiểm chứng

- **Phase 1**: load unpacked → 15 dòng hiện đúng uid/username/số dư khớp với site; offset đồng hồ trong khoảng vài chục ms; hộp đen ghi được bản ghi đầu.
- **Phase 2**: nhập **cố ý sai** tên đội → Thử nghiệm phải trả response khác hẳn khi nhập đúng. Đây là cổng nghiệm thu, không qua thì không sang Phase 3.
- **Phase 3**: đặt kickoff giả cách 2 phút, ARM, xem log — request đầu phải rời máy trong khoảng T-150ms ± 30ms trên cả 15 site; không có POST nào chen vào cửa sổ burst; và **số POST bắn ra phải đúng bằng số site thắng, không hơn một cái nào**.
- **Bền dữ liệu**: nhận được code rồi đóng sập trình duyệt → mở lại dashboard phải thấy nguyên danh sách code và đồng hồ 30 phút vẫn chạy đúng.
- **Trận thật**: chạy song song với thao tác tay của bạn trên 1-2 site để đối chứng tỉ lệ thắng.
- Sau mỗi trận: xuất gói JSON để tinh chỉnh.

## Điều chưa chắc, sẽ biết khi có hộp đen

1. Nonce `ikowqewqezzzz` có bị tiêu thụ mỗi request GET không, hay chỉ ở bước POST → quyết định trần nhịp burst.
2. **Hạn mức thật của GET** — con số 150 quan sát được là của POST; GET nằm sau Cloudflare, chưa lộ header. Cũng chưa rõ cửa sổ tính là bao lâu (dữ liệu hiện có gợi ý ~1 phút).
3. POST đổi thưởng có đòi nonce `ikowqewqezzzz` **tươi** không. Response của nó xoá cả `ikowqewqezzzz` lẫn `amount`, nên nếu một lần POST lỗi và phải thử lại trên cùng site, có thể phải kích trang tái sinh nonce trước — ảnh hưởng cách hàng đợi đổi thưởng retry. (Giữa các site thì không lo: cookie tách theo domain.)