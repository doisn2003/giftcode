# Gift Code Collected API

## Overview

HTTP request/response capture for the Hotmatch gift-code API.

## Endpoint

**Method:** `GET`

**URL:**

```text
https://net88.wang/api/v1/hotmatch/giftcode?config_id=a2243212-7a74-4953-81e8-103896937400
```

**Status:** `200 OK`

**Remote Address:** `103.166.184.10:21324`

**Referrer Policy:** `strict-origin-when-cross-origin`

---

## Request

### Request Headers

| Header | Value |
|---|---|
| `:authority` | `net88.wang` |
| `:method` | `GET` |
| `:path` | `/api/v1/hotmatch/giftcode?config_id=a2243212-7a74-4953-81e8-103896937400` |
| `:scheme` | `https` |
| `accept` | `*/*` |
| `accept-encoding` | `gzip, deflate, br, zstd` |
| `accept-language` | `vi-VN,vi;q=0.9,fr-FR;q=0.8,fr;q=0.7,en-US;q=0.6,en;q=0.5` |
| `priority` | `u=1, i` |
| `referer` | `https://net88.wang/khuyen-mai/free-code-tran-dau-hot` |
| `sec-ch-ua` | `"Google Chrome";v="153", "Not_A Brand";v="8", "Chromium";v="153"` |
| `sec-ch-ua-mobile` | `?0` |
| `sec-ch-ua-platform` | `"Windows"` |
| `sec-fetch-dest` | `empty` |
| `sec-fetch-mode` | `cors` |
| `sec-fetch-site` | `same-origin` |
| `user-agent` | `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36` |

### Request Cookies

The capture contains cookies including:

- `_ga`
- `_fbp`
- `source`
- `os`
- `device`
- `warp_banner_notification_home`
- `popup-promotion`
- `is_login`
- `chat_token_AC183423`
- `ikowqewqezzzz`
- `amount`
- `gen_1078118_1000000`
- `recently_1078118_AC183423`
- `_ga_LBF6X85YX5`
- `user`

> **Security note:** The original capture contains authentication/session tokens and account-related data. These values are reproduced only because they are part of the supplied capture. Treat exposed tokens as sensitive credentials.

---

## Response Headers

| Header | Value |
|---|---|
| `access-control-allow-credentials` | `true` |
| `cf-cache-status` | `DYNAMIC` |
| `cf-ray` | `a3e3036a4d95853f-HKG` |
| `content-encoding` | `br` |
| `content-security-policy` | `frame-ancestors 'self'; base-uri 'self'; object-src 'none'` |
| `content-type` | `application/json; charset=utf-8` |
| `cross-origin-opener-policy` | `same-origin-allow-popups` |
| `date` | `Sun, 20 Sep 2026 18:50:07 GMT` |
| `etag` | `W/"f0-bf4GMtOR9JyZVy5EKIdcgYfeD6w"` |
| `permissions-policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `referrer-policy` | `strict-origin-when-cross-origin` |
| `server` | `cloudflare` |
| `vary` | `Origin` |
| `vary` | `accept-encoding` |
| `x-content-type-options` | `nosniff` |
| `x-frame-options` | `SAMEORIGIN` |
| `x-ratelimit-limit` | `30` |
| `x-ratelimit-remaining` | `29` |
| `x-ratelimit-reset` | `1789930202` |

---

## Response Body

The API returned the following JSON response:

```json
{
  "status": "OK",
  "code": 200,
  "message": "Receive gift code successfully",
  "received": true,
  "branch": "AC183423",
  "data": {
    "gift_code": "HOTMATCHWB5N",
    "match_name": "Trận 21/9 - 1",
    "config_id": "a2243212-7a74-4953-81e8-103896937400",
    "remain_code": 26
  }
}
```

## Response Fields

### Top-level

| Field | Value |
|---|---|
| `status` | `"OK"` |
| `code` | `200` |
| `message` | `"Receive gift code successfully"` |
| `received` | `true` |
| `branch` | `"AC183423"` |

### `data`

| Field | Value |
|---|---|
| `gift_code` | `"HOTMATCHWB5N"` |
| `match_name` | `"Trận 21/9 - 1"` |
| `config_id` | `"a2243212-7a74-4953-81e8-103896937400"` |
| `remain_code` | `26` |

---

## Browser Preview

The captured browser preview shows:

```text
status: "OK"
code: 200
message: "Receive gift code successfully"
received: true
branch: "AC183423"
data:
  gift_code: "HOTMATCHWB5N"
  match_name: "Trận 21/9 - 1"
  config_id: "a2243212-7a74-4953-81e8-103896937400"
  remain_code: 26
```

---

## Related Request Context

The request was made from:

```text
https://net88.wang/khuyen-mai/free-code-tran-dau-hot
```

The captured environment reported:

```text
OS: Windows 10
Device: PC
Browser: Chrome
```

---

## Rate Limiting

The response exposes the following rate-limit information:

```text
x-ratelimit-limit: 30
x-ratelimit-remaining: 29
x-ratelimit-reset: 1789930202
```

This capture therefore indicates a rate limit of **30 requests** and **29 requests remaining** at the time of the captured response.

---

## Example Request

```bash
curl 'https://net88.wang/api/v1/hotmatch/giftcode?config_id=a2243212-7a74-4953-81e8-103896937400'
```

> The original browser request included cookies/session information. The simplified example above intentionally omits those credentials.

---

## API Summary

| Property | Value |
|---|---|
| Protocol | HTTPS |
| Method | `GET` |
| Endpoint | `/api/v1/hotmatch/giftcode` |
| Parameter | `config_id` |
| Response format | JSON |
| Success status | `200 OK` |
| Purpose indicated by response | Receive a Hotmatch gift code |
| Gift code returned in capture | `HOTMATCHWB5N` |
| Remaining codes in capture | `26` |
