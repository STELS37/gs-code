# `https-json-client-pure-gs/loopback-parity`

Deterministic Pure-GS zero-libc shadow/parity gate (`https_json_loopback_parity_gate.{gs,elf}`) extending `../https_json_client_gate.{gs,elf}` (`06427eff`) to full scenario parity with production `gs_https_fetch`.

Reuses without duplication or modification:
- `std/{binary,url,json,sha256,hmac,hkdf,chacha20,poly1305}`
- `../../http-json-rest-pure-gs/http_json_rest_codec.gs`
- `../../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs`
- `../../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs`

## Build & Verification

```text
gs_driver_p3.elf --det-compile https_json_loopback_parity_gate.gs https_json_loopback_parity_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

- Binary: `https_json_loopback_parity_gate.elf` (`323002` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Build SHA-256 (2-compile parity): `a29bc634465adb1c82c11c890db1f5c06ade08cdd6fba7478535287bbd49c99a`
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): `1c6f246fd681bad200b74a6c28734e52ee5bf71e223468acba806599902c84ce`
- Integrity: `sha256sum -c SHA256SUMS`

## Wire ABI (`--region-result`)

- Stdin: 8-byte header (`[16384 u32 LE, 0 u32 LE]`) + `16384` signed 32-bit LE ints (`65536` bytes).
- Stdout: raw `16384` signed 32-bit LE ints (`65536` bytes).
- Summary slots `s[10240..10249]`:
  `[ok=1, passed=30, total=30, first_fail=0, api_ok=1, redir_ok=1, sec_tls_ok=1, ef_mask=72, retry_after=42, auth_strip=1]`.

## Covered Scenarios (`30/30 PASS`)

1. Seccomp-BPF mask contract (`EF_NET_TCP | EF_TIME = 72`; rejects `EF_PROC = 256`).
2. Full X25519 TLS 1.3 1-RTT client handshake SM (`init -> CH -> SH -> EE -> Cert -> CV -> SFin`).
3. Encrypted Telegram/REST `POST` JSON API roundtrip (`api.telegram.org`, `/bot/sendMessage`).
4. HTTP status parity: `200`, `201`, `204` (empty body), `400`, `404`, `429` (`Retry-After: 42`), `500` (`Retry-After: 5`).
5. Redirect chains `301`/`302`/`307` (method conversion POST->GET on 301/302, preserve POST on 307, loop limit `5`).
6. Origin check: preserves `Authorization` on same-origin, strips on cross-origin (`auth_strip=1`).
7. Chunked TE response, zero-length chunk (`0\r\n\r\n`), strict trailer validator (accepts valid `tchar` trailer, rejects bare-LF smuggling).
8. Timeout enforcement (`4999ms < 5000ms` OK; `>= 5000ms` refused).
9. Negative security vectors: CRLF injection in host/path/auth, `Content-Length` + `Transfer-Encoding: chunked` smuggling, non-empty `204` body, oversized response, invalid JSON, TLS 1.3 downgrade sentinel refusal, TLS 1.3 AEAD record tamper refusal.
