# vk88.srl — API "Dự đoán tỉ số"

Khảo sát ngày 2026-08-17, tài khoản `minh003` (uid `10153911`, site `s1-6170`).
Nguồn: network log trực tiếp + bundle `_nuxt/6h49CkE_.js`.

Mỗi mục đều ghi rõ **[XÁC NHẬN]** (quan sát trực tiếp) hay **[CHƯA KIỂM CHỨNG]** (suy luận).

> **Vòng khảo sát 2 (17/08/2026, đa site).** Đã đối chiếu thêm `k88.nz`, `bu88.tech`
> (đang đăng nhập) và `tx88.rest`, `net88.quest` (chưa đăng nhập — dùng làm đối chứng).
> Vòng này **không gửi POST nào, tốn 0 lượt**. Kết quả lật ngược một giả định lớn —
> xem §11. Các chỗ đã sửa được đánh dấu **[SỬA v2]**.
>
> **Vòng 3 (17/08/2026, lúc dựng tab "Dự đoán").** Viết code buộc phải chọn giá trị cụ
> thể cho từng trường, và điều đó lộ ra một chỗ tài liệu ghi sai: `predicted_same_count`
> **không** lấy từ `most_popular` — xem §20. Cũng **tốn 0 lượt**.
>
> **Vòng 4 (19/08/2026, `vu88.co` + `11win.casa`, được cấp phép tiêu lượt).** Lần đầu
> gửi POST thật để kiểm chứng. Đóng ba câu hỏi để ngỏ lâu nhất: hết lượt trả về gì (§21),
> POST đồng thời có an toàn không (§23), server có khử trùng lặp không (§24). Tốn 10 lượt.

---

## 1. Tổng quan

- Base URL: `https://vk88.srl/api/v1/`
- Auth: **cookie session** (`credentials: "include"`). Không có CSRF token, không có chữ ký hay nonce. **[XÁC NHẬN]**
- Interceptor tự chèn `uid` + `username` vào query string của các request GET. **[XÁC NHẬN]**
- Response bọc chung: `{ code, status, message?, data }`, `code: 200` / `status: "OK"` khi thành công.

---

## 2. Bảng endpoint

Trích từ service map trong bundle:

```js
Al = (e = yt.V1) => ({
  getOngoing: () => t("prediction/matches/ongoing"),
  getEnded:   () => t("prediction/matches/ended"),
  getMatch:   n  => t(`prediction/matches/${n}`),
  getHonor:   () => t("prediction/honor"),
  predict:    () => t("prediction/predict"),
})

predict: async t => await e(Al().predict(),
           Ce().buildMethod("POST").buildBody(t).build())
```

| Service | Method | Path | Params |
|---|---|---|---|
| `getOngoing` | GET | `prediction/matches/ongoing` | `{page:1, limit:20}` |
| `getEnded` | GET | `prediction/matches/ended` | `{page:1, limit:20}` |
| `getMatch` | GET | `prediction/matches/{uuid}` | — |
| `getHonor` | GET | `prediction/honor` | `{type, top:20}` |
| `predict` | **POST** | `prediction/predict` | body JSON, xem §5 |

`getEnded` và `getHonor` chưa gọi thử — schema response **[CHƯA KIỂM CHỨNG]**.

---

## 3. GET `prediction/matches/ongoing`

```
GET /api/v1/prediction/matches/ongoing?page=1&limit=20&username=minh003&uid=10153911
```

Đây là endpoint chính: trả về **cả danh sách trận lẫn số lượt còn lại**.

### Vỏ phân trang **[SỬA v2 — XÁC NHẬN]**

`data` **không phải** là mảng. Nó là object phân trang, mảng nằm ở `data.list`:

```json
{ "code": 200, "status": "OK",
  "data": { "list": [ /* … */ ], "page": 1, "limit": 20,
            "total": 7, "total_page": 1, "remaining_turns": 7 } }
```

`remaining_turns` xuất hiện **hai chỗ**: `data.remaining_turns` (cấp vỏ) và trong từng
item của `list`. Giá trị giống nhau. Đọc ở cấp vỏ là gọn nhất.

### Schema mỗi item

| Field | Kiểu | Ghi chú |
|---|---|---|
| `id` | UUID | **Dùng field này làm `prediction_id` khi POST** |
| `match_id` | string số | ID trận của nhà cái — **KHÔNG** dùng để POST |
| `match_id_live` | string số | ID luồng live |
| `name` | string | vd `"20/8: Vòng loại Cúp C1 Châu Âu"` |
| `type` | string | `"SCORE"` |
| `league_id` / `league_name` | string | |
| `home_team` / `away_team` | string | |
| `home_team_logo` / `away_team_logo` | URL | CloudFront, key base64 |
| `match_time` | ISO8601 | giờ đá |
| `start_time` | ISO8601 | mở nhận dự đoán |
| `end_time` | ISO8601 | đóng nhận dự đoán |
| `status` | enum | `RUNNING` \| `WAITING` — xem §4 |
| `prize_amount` | number | `50000` |
| `result` | `{home, away}` \| null | `{home:99, away:99}` = chưa có kết quả |
| `remaining_turns` | number | **số lượt còn lại, counter toàn cục** |
| `my_prediction` | object \| null | dự đoán gần nhất |
| `prediction_history` | array | toàn bộ lịch sử dự đoán trận đó |

### `my_prediction` / phần tử `prediction_history`

```json
{
  "predicted_home": 0,
  "predicted_away": 3,
  "predicted_score": "0 - 3",
  "predicted_same_count": 50,
  "predicted_at": "2026-08-11T15:12:25.585Z",
  "total_prediction": 50
}
```

> `remaining_turns` giống hệt nhau ở mọi item — là counter chung của tài khoản,
> không phải hạn mức riêng từng trận. **[XÁC NHẬN]**

---

## 4. Xác định trận cho phép dự đoán

**Quy tắc: `status === "RUNNING"` ⟺ `start_time ≤ now ≤ end_time` ⟺ nút bấm được.**

Đã đối chiếu thuộc tính `disabled` trong DOM với JSON trên cả 7 trận, khớp 100%: **[XÁC NHẬN]**

| Trận | `status` | `end_time` | `disabled` | opacity |
|---|---|---|---|---|
| Chaco For Ever – San Miguel | `WAITING` | 21/07 | `true` | 0.4 |
| San Martin – Tristan Suarez | `WAITING` | 20/07 | `true` | 0.4 |
| Malaysia – Việt Nam | `WAITING` | 16/08 12:59 | `true` | 0.4 |
| Randers – FC Copenhagen | `WAITING` | 16/08 15:59 | `true` | 0.4 |
| Rayo Vallecano – Alaves | `RUNNING` | 20/08 | `false` | 1 |
| Valencia – Celta Vigo | `RUNNING` | 22/08 | `false` | 1 |
| Slovan Bratislava – NK Celje | `RUNNING` | 19/08 | `false` | 1 |

⚠️ **`WAITING` nghĩa là "đã đóng, chờ kết quả" — không phải "sắp mở".** Tên gọi dễ gây hiểu nhầm.

Cách chắc chắn hơn: gọi `getMatch` và đọc `is_locked` / `lock_reason` (§6).

---

## 5. POST `prediction/predict`

### Request **[XÁC NHẬN — bắt nguyên văn qua hook `window.fetch`]**

```http
POST /api/v1/prediction/predict
accept: application/json
content-type: application/json
cookie: <session>
```

```json
{
  "prediction_id": "d708b65a-3c43-42ca-a887-7fac0fcebdbd",
  "predicted_home": 1,
  "predicted_away": 0,
  "predicted_same_count": 40,
  "uid": 10153911,
  "username": "minh003",
  "siteId": "s1-6170"
}
```

| Field | Nguồn giá trị | Chung hay riêng từng site? |
|---|---|---|
| `prediction_id` | `id` (UUID) của trận từ `matches/ongoing` | **CHUNG toàn hệ thống** — §11 |
| `predicted_home` / `predicted_away` | tỉ số, số nguyên | do bạn chọn |
| `predicted_same_count` | `my_prediction.predicted_same_count` của chính site đó, chưa có thì `0` — **không** phải `most_popular` (§20) | riêng từng site |
| `uid` | `__NUXT__.state.$scurrentUser.id` | **RIÊNG từng site** — §12 |
| `username` | `__NUXT__.state.$scurrentUser.username` (không tiền tố) | giống nhau (`minh003`) |
| `siteId` | `__NUXT__.config.public.S1CHAT_SITE_ID` | **RIÊNG từng site** — §12 |

> **[SỬA v2]** Bản v1 ghi `uid: 10153911` như một hằng số và ghi nguồn `siteId` là
> `/api/v1/chat-token?siteId=…`. Cả hai đều sai khi mở rộng ra 15 site: `chat-token`
> là nơi *quan sát thấy* `siteId`, không phải nơi *lấy ra*; còn `uid` khác nhau ở mỗi
> site. Nguồn đúng nằm ở §12.

### Response

```json
{
  "code": 200,
  "status": "OK",
  "message": "Gửi dự đoán thành công",
  "data": {
    "id": "d708b65a-3c43-42ca-a887-7fac0fcebdbd",
    "entry_id": "6a821c55804d4ef8e665f8a2",
    "user_name": "76170_minh003",
    "predicted_home": 1,
    "predicted_away": 0,
    "predicted_score": "1 - 0",
    "remaining_turns": 7,
    "...": "kèm toàn bộ field của match như ở §3"
  }
}
```

### Cạm bẫy

1. **`prediction_id` là UUID `id`, KHÔNG phải `match_id`.** Trận Slovan có `id: d708b65a-…` và `match_id: 5608339` — gửi nhầm `match_id` là hỏng.
2. **`predicted_same_count` do client tự gửi lên.** Server **có lưu** theo từng lượt. ~~Lấy từ `most_popular`~~ **[SỬA v3]** — sai đơn vị, xem §20.
3. `username` trong body là `minh003`, còn `user_name` trong response là `76170_minh003` (có tiền tố site). Đừng nhầm hai cái.
4. Mỗi POST thành công **trừ đúng 1 lượt**. Không có bước xác nhận nào ở phía server.
5. **Không có idempotency key** ⇒ tuyệt đối không auto-retry khi lỗi/timeout. Xem §13B.
6. **`code: 200` không có nghĩa là thành công** — phải kiểm tra `data != null`. Xem §16.

---

## 6. GET `prediction/matches/{uuid}` — lộ luật chơi

```
GET /api/v1/prediction/matches/d708b65a-3c43-42ca-a887-7fac0fcebdbd
```

Trả về toàn bộ field như §3, cộng thêm:

| Field | Giá trị quan sát được | Ý nghĩa |
|---|---|---|
| `min_bet_to_earn` | `100000` | mức cược tối thiểu để kiếm lượt |
| `allow_multiple` | `true` | cho dự đoán nhiều lần trên cùng 1 trận |
| `max_turns_per_day` | `null` | không giới hạn theo ngày |
| `is_locked` | `false` | **cờ khoá — kiểm tra trước khi POST** |
| `lock_reason` | `null` | lý do khoá |
| `most_popular` | array | top tỉ số phổ biến kèm `percent` |
| `my_entries` | `[]` | các lượt đã đặt |

```json
"most_popular": [
  {"predicted_score":"2 - 1","predicted_home":2,"predicted_away":1,"percent":20.79},
  {"predicted_score":"1 - 1","predicted_home":1,"predicted_away":1,"percent":19.37},
  {"predicted_score":"2 - 0","predicted_home":2,"predicted_away":0,"percent":15.56},
  {"predicted_score":"1 - 0","predicted_home":1,"predicted_away":0,"percent":14.92},
  {"predicted_score":"1 - 2","predicted_home":1,"predicted_away":2,"percent":14.92}
]
```

~~`most_popular` chính là nguồn của `predicted_same_count`.~~ **[SỬA v3 — SAI]**
`most_popular` cho **phần trăm**, còn `predicted_same_count` là một **số đếm**. Hai
đơn vị khác nhau. Nguồn đúng ở §20.

---

## 7. Luồng gọi tối thiểu

### Một site

```
1. GET  prediction/matches/ongoing?page=1&limit=20&username=…&uid=…
        → data.list, lọc item có status === "RUNNING"
        → data.remaining_turns

2. GET  prediction/matches/{id}          (khuyến nghị)
        → kiểm tra is_locked === false
        → đọc most_popular nếu cần predicted_same_count

3. POST prediction/predict
        { prediction_id, predicted_home, predicted_away,
          predicted_same_count, uid, username, siteId }
        → đọc data.remaining_turns trong response để biết còn bao nhiêu lượt
```

### 15 site (áp dụng §11–§13)

```
CHUẨN BỊ — 1 lần
  a. sites.discover()                    → {brand, domain, uid} từ cookie, 0 request
  b. fetchSiteId(domain) cho từng site   → siteId, cache theo brand   (§12)
  c. GET ongoing trên MỘT site bất kỳ    → danh sách UUID dùng chung  (§11)
     → lọc status === "RUNNING", chọn trận muốn đánh

MỖI SITE — song song 15 luồng                                        (§13A)
  d. GET  ongoing            → remaining_turns của RIÊNG site này
     nếu remaining_turns === 0 → bỏ qua site
  e. GET  matches/{uuid}     → is_locked === false, most_popular
  f. POST predict            { prediction_id: <uuid dùng chung>,
                               uid: <uid của site này>,
                               siteId: <siteId của site này>, … }
     → nối tiếp nếu muốn nhiều lượt trên cùng site                    (§13B)
     → LỖI thì DỪNG site đó, KHÔNG retry                              (§13B)
     → kiểm tra thành công bằng `data != null`, không phải `code`     (§16)
```

Chi phí: 3 request/site/vòng, rất xa hạn mức 150/phút/site (§14).

---

## 8. Chưa khảo sát

- ~~Schema response của `ended` và `honor`~~ → xong, §15
- ~~Giá trị `type` hợp lệ cho `getHonor`~~ → xong, §15
- ~~Rate limit~~ → xong, §14
- ~~Server có validate `predicted_same_count` không~~ → một phần, §13
- ~~Hành vi khi `remaining_turns === 0`~~ → xong, §21
- ~~Hai POST **thật sự đồng thời** tới cùng một site~~ → xong, §23
- ~~Server có khử trùng lặp không~~ → xong, §24
- Hành vi khi POST vào trận `WAITING` — bỏ qua: tool chỉ tải trận `RUNNING` nên không dùng tới
- Cách lượt được cộng lại (liên quan `min_bet_to_earn: 100000`)

---

## 9. Sổ lượt

| Phiên | Diễn biến | Kết |
|---|---|---|
| v1 (16–17/08) | `10 → 9 → 8` (2 lượt bấm thủ công) `→ 7` (1 lượt bắt request body) | tốn 3, còn 7 |
| **v2 (17/08, đa site)** | **chỉ dùng GET** | **tốn 0** |
| **v3 (19/08, `vu88.co`)** | `3 → 2 → 1 → 0`, được cấp phép để test tính năng gửi | tốn 3, đổi lại đóng §21 |
| **v4 (19/08, `11win.casa`)** | `10 → 7` (3 POST đồng thời, §23) `→ 5` (2 POST trùng hệt, §24) `→ 3` (kiểm cơ chế bỏ kèo trùng) | tốn 7, **còn 3** |

Số lượt: `vk88 = 7`, `k88 = 10`, `bu88 = 10`, `vu88 = 0`, **`11win = 3`**. **[XÁC NHẬN]**

---

## 11. `prediction_id` — giả định ban đầu đã SAI

**Câu hỏi:** UUID lấy từ site 1 có dùng được cho 14 site còn lại không?

**Trả lời: DÙNG ĐƯỢC. UUID là chung cho toàn hệ thống, không phải riêng từng site.** **[XÁC NHẬN]**

Gọi `matches/ongoing` trên 3 site khác nhau, cùng một tài khoản `minh003`, cùng thời điểm.
Kết quả trả về **7 trận, cùng thứ tự, trùng từng ký tự cả `id` lẫn `match_id`**:

| # | Trận | `id` (= `prediction_id`) | `match_id` | vk88 | k88 | bu88 |
|---|---|---|---|:--:|:--:|:--:|
| 1 | Chaco For Ever – San Miguel | `db2df596-89dd-4c1f-adb5-8ad016b68b77` | 5464345 | ✓ | ✓ | ✓ |
| 2 | San Martin De San Juan – Tristan Suarez | `eef36d07-aea9-41c2-a106-61575a0ee1ed` | 5464351 | ✓ | ✓ | ✓ |
| 3 | Malaysia – Việt Nam | `9d28f03e-0d86-4631-aa7a-909a147c11b5` | 5587613 | ✓ | ✓ | ✓ |
| 4 | Randers – FC Copenhagen | `26f2e91b-7afa-400c-99ae-971c6ed82b29` | 5596982 | ✓ | ✓ | ✓ |
| 5 | Rayo Vallecano – Deportivo Alaves | `0f6218f9-b3ea-4bf1-ae3a-3a50a53d2e77` | 5591305 | ✓ | ✓ | ✓ |
| 6 | Valencia – Celta Vigo | `d69ad5b0-1b17-4420-a00c-a25994409749` | 5591308 | ✓ | ✓ | ✓ |
| 7 | Slovan Bratislava – NK Celje | `d708b65a-3c43-42ca-a887-7fac0fcebdbd` | 5608339 | ✓ | ✓ | ✓ |

Bằng chứng phụ trợ, cùng chỉ về một backend sự kiện dùng chung:

- `most_popular` của trận #7 **giống nhau đến từng số lẻ** trên vk88 và bu88
  (`2-1: 20.72%`, `1-1: 19.47%`, `2-0: 15.54%`, `1-0: 14.91%`, `1-2: 14.91%`).
  Tỉ lệ này gộp người chơi của **mọi** site.
- `min_bet_to_earn`, `allow_multiple`, `max_turns_per_day`, `prize_amount`, `end_time`
  đồng nhất trên cả 3 site.

### Hệ quả cho extension

Không cần lấy UUID riêng cho từng site. **Gọi `ongoing` MỘT lần trên bất kỳ site nào
đang đăng nhập, lấy danh sách UUID, dùng lại cho cả 15 site.** Tiết kiệm 14 request
mỗi vòng quét.

Vẫn nên gọi `ongoing` trên từng site vì **một lý do khác**: để đọc `remaining_turns`
của site đó (§12). Nhưng phần UUID thì lấy ở đâu cũng như nhau.

> ⚠️ Điều này đúng **tại thời điểm khảo sát**. Nếu sau này thấy một site trả về UUID lạ,
> hãy đối chiếu bằng `match_id` — trường này cũng chung và ổn định hơn về mặt ngữ nghĩa
> (là ID trận của nhà cái). Dùng `match_id` làm khoá ghép, `id` làm giá trị gửi đi.

---

## 12. Cái gì THỰC SỰ riêng từng site

Giả định sai của v1 là "UUID riêng từng site". Thực tế **UUID chung, còn tài khoản mới là
thứ riêng**. Cùng username `minh003` nhưng là **15 tài khoản độc lập**:

| Site | Domain | `siteId` | `uid` | `member_id` | `remaining_turns` | `my_entries` (trận #7) |
|---|---|---|---|---|:--:|:--:|
| VK88 | `vk88.srl` | `s1-6170` | `10153911` | `1410728463` | 7 | 3 |
| K88 | `k88.nz` | `s1-6176` | `10499936` | `1431676162` | 10 | — |
| BU88 | `bu88.tech` | `s1-0592` | `10500079` | `1431679631` | 10 | 0 |
| TX88 | `tx88.rest` | `s1-6174` | *(chưa đăng nhập)* | — | — | — |
| NET88 | `net88.quest` | `s1-3423` | *(chưa đăng nhập)* | — | — | — |

**[XÁC NHẬN]** — `uid` khác nhau hoàn toàn giữa các site. Gửi `uid` của vk88 kèm cookie
của bu88 là một request tự mâu thuẫn.

Riêng từng site: `uid`, `member_id`, `siteId`, `remaining_turns`, `my_entries`,
`my_prediction`, `prediction_history`, `winner_predictions`.
Chung mọi site: `id`, `match_id`, `most_popular`, `prize_amount`, mọi mốc thời gian.

### Lấy `siteId` ở đâu

```js
window.__NUXT__.config.public.S1CHAT_SITE_ID   // "s1-6170"
```

Ba tính chất khiến nguồn này đáng tin: **[XÁC NHẬN]**

1. **Nằm trong HTML SSR.** Nuxt inline `__NUXT__` vào một `<script>` của trang chủ, nên
   `fetch('https://<domain>/')` rồi regex là đủ — không cần chạy JS, không cần content
   script. Đã kiểm tra: `document.documentElement.outerHTML.includes(siteId) === true`.
2. **Đọc được khi CHƯA đăng nhập.** Lấy được `s1-6174` của tx88 và `s1-3423` của net88
   dù cả hai đều trả 401 cho API. Đây là config lúc build, không dính gì tới phiên.
3. **Không suy ra được từ domain** — đúng như bạn nghi ngờ. `vk88→6170`, `k88→6176`,
   `tx88→6174` gần nhau, nhưng `bu88→0592`, `net88→3423` thì không theo quy luật nào.
   Bắt buộc phải đọc, không được đoán.

```js
// dùng trong service worker của extension, chỉ cần host permission
async function fetchSiteId(domain) {
  const html = await (await fetch(`https://${domain}/`, { credentials: 'omit' })).text();
  return html.match(/S1CHAT_SITE_ID\s*:\s*"(s\d+-\d+)"/)?.[1] ?? null;
}
```

Cache lại theo brand; chỉ đọc lại khi domain đổi.

### Lấy `uid` ở đâu

```js
window.__NUXT__.state.$scurrentUser.id        // 10153911
window.__NUXT__.state.$scurrentUser.username  // "minh003"
```

Nhưng **extension đã có sẵn đường tốt hơn**: `lib/sites.js` đọc cookie `user` (httpOnly,
JS trong trang không thấy) qua `chrome.cookies`, rồi `accountFromUser()` trả ra
`uid: user.id`. Không tốn request nào. Dùng lại nguyên cơ chế đó.

Kết hợp lại, mỗi site cần đúng 2 giá trị: `uid` (từ cookie, đã có) + `siteId` (từ HTML
trang chủ, cache).

### `siteId` có được server kiểm không?

Trên `chat-token`, **có kiểm sự tồn tại nhưng không kiểm giá trị**: **[XÁC NHẬN]**

| Query | Kết quả |
|---|---|
| `?siteId=s1-6170` (đúng) | `200`, OK |
| `?siteId=s1-0592` (của site khác) | `200`, OK |
| `?siteId=s1-9999` (không tồn tại) | `200`, OK |
| *(bỏ hẳn)* | `400` — `"Missing siteId!"` |

**[CHƯA KIỂM CHỨNG]** cho `predict` — đây là endpoint khác. Nhưng có bằng chứng gián tiếp
rằng `predict` *thật sự dùng* `site_id`: mỗi phần tử `winner_predictions` trong
`matches/ended` đều mang `site_id`, và trên vk88 **mọi** người thắng đều là `s1-6170`.
Server phân vùng dữ liệu theo site. Vì vậy **luôn gửi đúng `siteId` của site đó** —
đừng dựa vào việc nó có thể bị bỏ qua.

---

## 13. Gửi hàng loạt được không?

Tách làm hai câu hỏi khác nhau.

### A. Bắn song song sang NHIỀU site — AN TOÀN

`remaining_turns` là **sổ riêng từng site** (7 / 10 / 10). Một POST tới bu88 không đụng
tới lượt của vk88. Rate limit cũng đếm riêng từng site (§14). **[XÁC NHẬN]**

⇒ Bắn 15 POST song song, mỗi site một cái, tốn đúng 1 lượt **ở mỗi site** — đây là kiểu
"hàng loạt" bạn muốn, và nó an toàn.

### B. Bắn nhiều lượt trong CÙNG một site — nối tiếp, đừng song song

Cho phép nhiều lượt trên cùng một trận: `allow_multiple: true`, `max_turns_per_day: null`.
**[XÁC NHẬN]**

Bằng chứng thực tế từ `matches/ended` — lịch sử có thật của chính tài khoản này trên trận
Gaziantep – Alanyaspor, 5 lượt liên tiếp cách nhau ~3,5 giây, **tất cả đều được ghi nhận**:

```
14:45:28.864  1 - 1     ← lượt này trúng, WIN_PRIZE / PAID, 50.000
14:45:31.655  1 - 0
14:45:35.499  0 - 1
14:45:39.519  2 - 1
14:45:42.214  1 - 2
```

Nhưng **đừng bắn song song trong cùng một site**, vì:

1. **Không có idempotency key.** Body chỉ có `prediction_id` + tỉ số + danh tính. Hai
   request giống hệt nhau = hai lượt bị trừ. Server không có cách nào biết đó là trùng.
2. **Vì thế: tuyệt đối không auto-retry.** Timeout / mất mạng / `5xx` **không** có nghĩa
   là lượt chưa bị trừ. Retry mù là cách nhanh nhất đốt sạch sổ lượt.
3. **`remaining_turns` chỉ đọc được ở response.** Bắn song song thì các response trả về
   giá trị đua nhau, không biết thực tế còn bao nhiêu.

**Khuyến nghị:**

```
song song  : giữa các site      (15 luồng, mỗi site 1 luồng)
nối tiếp   : trong cùng một site (đợi response N rồi mới gửi N+1)
retry      : KHÔNG. Lỗi → dừng site đó, gọi lại GET ongoing để đối chiếu
             remaining_turns rồi mới quyết định.
```

Sau mỗi POST, đọc `data.remaining_turns` trong response làm nguồn sự thật, và dừng khi
về `0` thay vì tin vào phép trừ ở phía client.

~~**[CHƯA KIỂM CHỨNG]:** hành vi khi hai POST *thật sự đồng thời*~~ → **đã đo, xem §23.**
Tóm tắt: sổ lượt phía server nguyên tử (bắn 3 đồng thời trừ đúng 3), nhưng
`remaining_turns` trong phản hồi bị đua nên không dùng làm nguồn sự thật được.

### `predicted_same_count` — server CÓ lưu

`matches/ended` cho thấy trường này được lưu **theo từng lượt**. Nó là snapshot do
client gửi lên và server ghi lại, **không bị bỏ qua**. **[XÁC NHẬN]**

Nhưng nó **không phải** "số người cùng kèo", và **không** lấy từ `most_popular` — xem §20.

---

## 14. Rate limit **[XÁC NHẬN — mới]**

Mọi response đều kèm header:

```
x-ratelimit-limit: 150
x-ratelimit-remaining: 149
x-ratelimit-reset: 1786915091     (epoch giây)
```

- **150 request / cửa sổ ~60 giây**, tính riêng cho từng site (giá trị `reset` của vk88
  và bu88 lệch nhau ~26s ⇒ hai bộ đếm độc lập).
- Đo bằng 3 request liên tiếp: `remaining` giảm dần, `reset` luôn ở khoảng 58–60s phía trước.
- `remaining` không giảm đều tuyệt đối giữa các lần gọi sát nhau ⇒ nhiều node backend,
  bộ đếm đồng bộ có độ trễ. **Đừng bám sát mốc 150**; giữ dưới ~100/phút/site là thoải mái.

Với 15 site × (1 GET `ongoing` + 1 GET `getMatch` + 1 POST) = 3 request/site mỗi vòng,
hạn mức này rộng gấp nhiều lần nhu cầu. Rate limit **không** phải thứ đáng lo — sổ lượt mới là.

---

## 15. Hai endpoint còn thiếu schema **[XÁC NHẬN — mới]**

### `GET prediction/matches/ended?page=1&limit=20`

Cùng vỏ phân trang như `ongoing` (`data.list`), **nhưng không có `remaining_turns`**.
Khác biệt so với item của `ongoing`:

| Field | Kiểu | Ghi chú |
|---|---|---|
| `status` | `"COMPLETED"` | |
| `result` | string | `"1 - 1"` — là **chuỗi**, không phải `{home,away}` như ở `ongoing` |
| `match_id_live` | `false` | boolean khi đã kết thúc, không phải string số |
| `my_prediction` | object | thêm `prize_value`, `result_status`, `reward_status` |
| `winner_predictions` | array | danh sách người thắng, **có `site_id` + `user_id`** |

```json
"my_prediction": {
  "predicted_score": "1 - 1", "predicted_same_count": 30,
  "predicted_at": "2026-08-14T14:45:28.864Z",
  "prize_value": 50000, "result_status": "WIN_PRIZE", "reward_status": "PAID"
}
```

`winner_predictions[]` — `user_name` bị che (`min***3`) nhưng `user_id` và `site_id` thì
để nguyên. Đây là nguồn tốt để đối chiếu kết quả mà không tốn lượt nào.

### `GET prediction/honor?type=CORRECT&top=20`

```json
{ "type": "CORRECT",
  "list": [ { "rank": 1, "user_name": "vmd***3", "site_id": "s1-6170",
              "correct_turns": 26, "total_reward": 1200000 } ] }
```

**`type` chỉ nhận đúng một giá trị: `CORRECT`.** Đã thử 12 ứng viên
(`TOTAL, STREAK, WIN, TOP, POINT, SCORE, LUCKY, RANK, ALL, MOST, PREDICT, WEEKLY`) —
tất cả đều trả `"type: Không hợp lệ!"`. Bỏ hẳn `type` thì server mặc định `CORRECT`.

---

## 16. Quy ước lỗi — cạm bẫy lớn **[XÁC NHẬN — mới]**

**`code: 200` KHÔNG có nghĩa là thành công.** Lỗi validate vẫn trả `code: 200` và
HTTP `200`, chỉ khác là `data` biến mất và `message` được điền:

```json
{ "code": 200, "status": "OK", "message": "type: Không hợp lệ!" }   // data: undefined
```

Chỉ khi chưa đăng nhập mới thấy HTTP status thật:

```
HTTP 401 → { "message": "Bạn chưa đăng nhập!" }
HTTP 400 → { "message": "Missing siteId!" }
```

⇒ Kiểm tra thành công phải là **`data` tồn tại**, không được dựa vào `code` hay `r.ok`:

```js
const ok = res.status === 200 && json?.data != null;
```

Nếu code hiện tại đang tin vào `code === 200`, một POST hỏng sẽ bị ghi nhận nhầm là thành công.

---

## 17. Đổi đuôi tên miền — quan sát trực tiếp **[XÁC NHẬN]**

Hai domain lấy từ `README.md` đều đã xoay và **tự redirect sang domain mới**:

| Domain trong tài liệu | Redirect tới | `siteId` |
|---|---|---|
| `tx88.games` | `tx88.rest` | `s1-6174` |
| `net88.beer` | `net88.quest` | `s1-3423` |

Hai điều rút ra:

1. **Domain cũ vẫn là điểm vào dùng được** — nó redirect chứ không chết. Có thể dùng làm
   "hạt giống" để dò ra domain hiện tại: `fetch` domain cũ rồi đọc `response.url`.
2. **Phiên đăng nhập KHÔNG đi theo.** Cả hai domain mới đều `is_login=false` và API trả
   401. Cookie gắn theo domain, xoay domain là mất phiên (chưa loại trừ khả năng tài khoản
   `minh003` vốn chưa từng đăng nhập ở 2 site này — nhưng cơ chế cookie-per-domain thì chắc chắn).

Điểm sáng: `siteId` **đọc được ngay cả khi chưa đăng nhập**, nên bước lấy `siteId` không
bị chặn bởi việc mất phiên. Chỉ `uid` là phải đăng nhập lại mới có.

Cơ chế `discover()` sẵn có trong `lib/sites.js` (quét cookie `user` toàn cookie jar, khớp
site theo `uid` chứ không theo domain) đã xử lý đúng bài toán này rồi — chỉ cần bổ sung
bước cache `siteId` theo brand.

---

## 18. Lưu ý

Đây là API công khai có tài liệu của phiên bản cũ. Từ ngày 10/08/2026, các website đã thay đổi cơ chế dự đoán.
Tuy nhiên sau khảo sát hôm nay, xác nhận rằng cơ chế này vẫn còn đúng với phiên bản mới.

Tuy nhiên, việc tự động hóa dự đoán tỉ số có thể sẽ gặp khó khăn nếu như trang web thay đổi đuôi tên miền.
Cần phải có một phương pháp khác để vượt qua được rào cản đó. Bạn có muốn tôi tìm hiểu phương pháp
vượt qua rào cản thay đổi đuôi tên miền để tiếp tục phát triển extensions chứ?

> **Cập nhật v2:** đã quan sát trực tiếp hai lần xoay domain (§17). Domain cũ vẫn redirect
> sang domain mới, nên bài toán này nhẹ hơn dự kiến — xem §17. Phần khó còn lại không phải
> là tìm domain, mà là **phiên đăng nhập không đi theo domain mới**.

---

## 19. Việc còn lại — cần bạn quyết

Ba câu hỏi cuối đều **bắt buộc phải POST** mới trả lời được, nên vòng v2 chưa đụng tới:

| Câu hỏi | Chi phí để biết |
|---|---|
| POST vào trận `WAITING` — server chặn hay chỉ UI chặn? | 1 lượt (có thể mất trắng) |
| `remaining_turns === 0` trả về gì? | phải đốt hết sổ lượt của 1 site |
| Hai POST đồng thời cùng site — có bị trừ 2 không? | 2 lượt |

Có một cách rẻ hơn cho câu đầu: POST với `prediction_id` là UUID **hợp lệ về định dạng
nhưng không tồn tại**. Nếu server validate `prediction_id` trước khi trừ lượt thì không
mất gì, và ta biết được thứ tự validate. Nhưng nếu nó trừ trước — mất 1 lượt.
**Chưa thực hiện; cần bạn đồng ý trước.**

Gợi ý: nếu muốn thử, dùng site có nhiều lượt nhất (k88 hoặc bu88, đang 10 lượt), đừng
dùng vk88 (chỉ còn 7).

---

## 20. `predicted_same_count` thực chất là gì **[XÁC NHẬN — v3]**

§6 của bản v1/v2 ghi *"`most_popular` chính là nguồn của `predicted_same_count`"*.
**Sai.** Phát hiện khi dựng tab Dự đoán: điền theo `most_popular` thì body gửi lên là
`20.72` — một số thực, trong khi request thật bắt được mang `40`, số nguyên.

**Nó là một dự đoán NỮA do người chơi tự nhập: đoán xem sẽ có bao nhiêu người cùng
chọn tỉ số này.** Không suy ra được, không tính được từ bất kỳ endpoint nào.

Điều này giải thích dữ liệu từng làm tôi hiểu sai — `prediction_history` thật của trận
Slovan trên vk88:

| Tỉ số đã đặt | `predicted_same_count` |
|---|:--:|
| `1 - 0` | 40 |
| `1 - 1` | 40 |
| `0 - 0` | 40 |

Ba tỉ số khác nhau cùng mang số 40 **vì người chơi gõ 40 cả ba lần**, không phải vì
server tính ra nó. Tôi đã suy ngược thành "trường này không đổi theo tỉ số ⇒ chỉ là bộ
đếm client echo lại" — đúng hiện tượng, sai nguyên nhân.

`most_popular` cho **phần trăm** (`2-1: 20.81%`), đơn vị khác hẳn. Không dùng để điền.

⇒ Giao diện phải có **ô nhập cho người dùng**. Định dạng dùng trong tool:
`nhà-khách-cùngkèo`, ví dụ `0-0-40, 2-0-40, 3-1-40`.

---

## 21. Hết lượt trả về gì **[XÁC NHẬN — v3, 19/08/2026, đo bằng POST thật trên `vu88.co`]**

Câu hỏi để ngỏ từ §8 và §19. Đã trả lời bằng cách tiêu nốt 3 lượt được cấp để test.

```
HTTP 200
{"code":200,"status":"OUT_OF_TURNS","error_key":"OUT_OF_TURNS",
 "message":"Bạn đã hết lượt dự đoán!"}
```

**HTTP 200 và `code: 200` — y hệt một phản hồi thành công.** Thứ duy nhất phân biệt là
`data` vắng mặt. Đây là bằng chứng thực tế cho quy tắc ở §16: kiểm `data != null`, đừng
bao giờ tin `code` hay `res.ok`.

Hai trường mới, chưa từng thấy ở phản hồi thành công:

| Field | Giá trị | Dùng để làm gì |
|---|---|---|
| `status` | `"OUT_OF_TURNS"` | enum của server, khác `"OK"` |
| `error_key` | `"OUT_OF_TURNS"` | **mã máy đọc được — dùng cái này**, đừng so chuỗi `message` tiếng Việt |

Khi gặp `OUT_OF_TURNS`: **không có lượt nào bị trừ** (vốn đã hết), và biết chắc sổ lượt
bằng `0` — khỏi tốn thêm một GET để hỏi lại.

### Sổ lượt đo được trong lượt test

| Bước | Kèo | Kết quả | Lượt còn |
|---|---|---|:--:|
| 1 | `2-0-40` | `Gửi dự đoán thành công` | 3 → 2 |
| 2 | `0-0-40` | `Gửi dự đoán thành công` | 2 → 1 |
| 3 | `3-1-40` | `Gửi dự đoán thành công` | 1 → 0 |
| 4 | `1-1-40` | `OUT_OF_TURNS` | 0 (không trừ) |

Xác nhận thêm: **3 POST nối tiếp trên cùng một site đều được ghi nhận**, mỗi cái trừ đúng
1 lượt, `remaining_turns` trong phản hồi luôn khớp với `ongoing` gọi lại sau đó.

Body được server chấp nhận nguyên văn như §5, với `uid`/`siteId` của chính site đó:

```json
{ "prediction_id": "d708b65a-…", "predicted_home": 2, "predicted_away": 0,
  "predicted_same_count": 40, "uid": 1283121, "username": "trung98tr", "siteId": "s1-6183" }
```

Phản hồi thành công có `user_name: "76183_trung98tr"` — tiền tố `7` + `6183` lấy từ
`siteId: s1-6183`, đúng như cạm bẫy 3 ở §5.

---

---

## 22. `uid` trong Nuxt state — khoá đổi theo bản build **[XÁC NHẬN]**

§12 ghi đường dẫn `__NUXT__.state.$scurrentUser.id`. Trên `vu88.co` khoá đó **không tồn
tại**; nó là `$suser:currentUser`:

| Site | Khoá trong `__NUXT__.state` |
|---|---|
| vk88, k88, bu88 | `$scurrentUser` |
| vu88 | `$suser:currentUser` |

Tên khoá do bản build đặt, không ổn định giữa các site. **Đừng dựa vào nó.**

Cách đáng tin là đọc cookie `user` qua `chrome.cookies` — đúng những gì `lib/sites.js`
đang làm. Cookie `user` là httpOnly nên JS trong trang không thấy, nhưng extension thì có.
Đây là lý do tool không hề bị ảnh hưởng bởi khác biệt này.

## 23. POST đồng thời cùng một site **[XÁC NHẬN — v4, 19/08/2026, `11win.casa`]**

Câu hỏi để ngỏ từ §13B. Bắn **3 POST cùng lúc** (tạo cả 3 promise rồi mới `await`), ba
tỉ số khác nhau, cùng một trận. Đã kiểm là chúng thật sự chồng lấn: cả ba bắt đầu trong
1 ms, request sớm nhất mãi 135 ms sau mới xong.

| Kèo | Bắt đầu | Xong | Kết quả | `remaining_turns` trả về |
|---|--:|--:|---|:--:|
| `1-0-11` | 0 ms | 190 ms | thành công | **8** |
| `2-1-12` | 1 ms | 135 ms | thành công | **9** |
| `0-2-13` | 1 ms | 176 ms | thành công | **8** |

Sổ lượt thật: **10 → 7**. Đọc lại bằng `ongoing` cũng ra `7`.

Hai kết luận ngược chiều nhau, và cả hai đều quan trọng:

✅ **Sổ lượt phía server là nguyên tử.** 3 request đồng thời trừ đúng 3 lượt. Không mất
lượt, không trừ thừa, không request nào bị từ chối. Bắn song song **không làm hỏng dữ liệu**.

❌ **`remaining_turns` trong phản hồi thì đua.** Ba giá trị trả về là `8, 9, 8` — không
cái nào bằng `7`. Mỗi phản hồi chụp ảnh bộ đếm tại một thời điểm khác nhau, và cái xong
sớm nhất lại báo số cao nhất.

⇒ **Quy tắc:** nếu bắn đồng thời trong một site thì **không được** dùng `remaining_turns`
của phản hồi làm nguồn sự thật; phải chốt lại bằng một GET `ongoing`. Gửi **nối tiếp**
thì con số này chính xác (đã đối chiếu ở §21: `3 → 2 → 1 → 0` khớp hoàn toàn).

Tool chọn **nối tiếp trong một site** vì hai lý do, không phải vì sợ hỏng dữ liệu:

1. Cần con số chính xác sau mỗi lượt để dừng đúng lúc.
2. Người dùng gõ kèo theo thứ tự ưu tiên. Hết lượt giữa chừng thì nối tiếp đảm bảo các
   kèo **đầu danh sách** được gửi; song song thì rơi vào tay ai thì rơi.

---

## 24. Không có khử trùng lặp **[XÁC NHẬN — v4]**

Bắn **hai POST giống hệt nhau từng byte**, cùng lúc, cùng trận, cùng tỉ số `4-4`, cùng
`predicted_same_count: 44`:

| | `entry_id` | Kết quả |
|---|---|---|
| Request A | `6a8577aa804d4ef8e667f92c` | `Gửi dự đoán thành công` |
| Request B | `6a8577aa804d4ef8e667f92a` | `Gửi dự đoán thành công` |

Sổ lượt: **7 → 5**. Hai `entry_id` khác nhau. `my_entries` sau đó cho thấy **hai bản ghi
`4 - 4` riêng biệt**, cách nhau 1 ms.

**Server không khử trùng lặp ở bất kỳ tầng nào.** Đây là bằng chứng cứng cho quy tắc
"không bao giờ auto-retry" ở §13B: một request bị timeout mà ta gửi lại thì rất có thể
mất **hai** lượt cho cùng một kèo.

### Hệ quả: kèo trùng là lãng phí thuần tuý

Gửi lại một tỉ số đã đặt trên cùng site + cùng trận **không** thay thế lượt cũ, chỉ tốn
thêm một lượt. Vì vậy tool:

- Cảnh báo ngay ở ô nhập khi có tỉ số bị gõ lặp.
- **Mặc định bỏ qua** kèo mà `my_entries` của site đó đã có, kèm ô tick để ghi đè.
- Đối chiếu **theo tỉ số**, vì `my_entries` chỉ trả về tỉ số, không có `predicted_same_count`.

Lưu ý: `my_entries` là **riêng từng site**. Cùng một kèo có thể đã đặt ở site này mà chưa
đặt ở site kia — đã kiểm: `1-0` bị bỏ qua trên site đã có, vẫn gửi bình thường sang site chưa có.

### Số request cho một loạt n kèo trên một site

| Thiết kế | GET | POST |
|---|:--:|:--:|
| kiểm trước từng POST (cũ) | n | n |
| **kiểm 1 lần cho cả loạt + chốt sổ 1 lần (mới)** | **2** | n |

`getMatch` trả về `is_locked` và `my_entries` trong cùng một lời gọi, nên một lần kiểm
là đủ cho cả loạt. Trận không tự khoá trong vài trăm mili giây; mà nếu có thì POST cũng
chỉ hỏng vô hại.
