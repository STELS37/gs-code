# `wss-client-pure-gs`

Deterministic Pure-GS zero-libc `wss://` (RFC 6455 over TLS 1.3 X25519 1-RTT) client gate (`wss_client_pure_gs_gate.{gs,elf}`).

Reuses read-only without duplication or modification:
- `std/{binary,sha1,base64,sha256,hmac,hkdf,chacha20,poly1305}`
- `../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs`
- `../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs`
- Seccomp-BPF contract synced with `effect_seccomp_plan.gs` (`EF_NET_TCP | EF_TIME = 72`)

## Build & Verification

```text
gs_driver_p3.elf --det-compile wss_client_pure_gs_gate.gs wss_client_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

- Binary: `wss_client_pure_gs_gate.elf` (`329594` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Build SHA-256 (2-compile parity): `25ad7a74c594273184a4574a28d1c954d3e7d7b4ebe432b946af2c5c20608cd9`
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): `5d3aca38ee18f58fb16643026bdaa5c6d315dd6b03a13a55a17a82520a1b02e4`
- Integrity: `sha256sum -c SHA256SUMS`

## Wire ABI (`--region-result`)

- Stdin: 8-byte header (`[16384 u32 LE, 0 u32 LE]`) + `16384` signed 32-bit LE ints (`65536` bytes).
- Stdout: raw `16384` signed 32-bit LE ints (`65536` bytes).
- Summary slots `s[10240..10247]`:
  `[ok=1, passed=24, total=24, first_fail=0, handshake_ok=1, frame_codec_ok=1, tls13_sec_ok=1, seccomp_mask=72]`.

## Covered Checks (`24/24 PASS`)

1. Seccomp-BPF contract: `EF_NET_TCP (64) | EF_TIME (8) = 72`, allows `socket`/`clock_gettime`, rejects `openat`/`execve` and invalid masks.
2. RFC 6455 §1.3 `Sec-WebSocket-Accept` (`std/sha1` + `std/base64`): `dGhlIHNhbXBsZSBub25jZQ==` -> `s3pPLMBiTxaQ9kYGzzhZRbK+xOo=`.
3. HTTP/1.1 Upgrade request builder (`GET /ws HTTP/1.1`, `Upgrade: websocket`, `Connection: Upgrade`, `Sec-WebSocket-Version: 13`, `Sec-WebSocket-Key:`).
4. Valid `HTTP/1.1 101 Switching Protocols` response accepted.
5. Neg: Non-101 upgrade (`200`) rejected (`err=1`).
6. Neg: Bad `Sec-WebSocket-Accept` hash rejected (`err=2`).
7. Neg: Missing `Upgrade: websocket` rejected (`err=3`).
8. Client-to-server masked `text` frame (`"Hello"`, RFC 6455 §5.7 wire bytes + unmask round-trip).
9. Client-to-server masked `binary` frame (8B round-trip).
10. Server-to-client unmasked `text` frame (`"Hello"`).
11. Extended 16-bit payload length (`len=126`).
12. Extended 64-bit payload length (`force64=1`, `len=200`).
13. Control `ping` (`0x9`) -> `pong` (`0xA`) payload echo (`"hi"`).
14. Control `close` (`0x8`) valid codes `1000` & `1002`.
15. Fragmented `text` + `continuation` reassembly (`"Hel"` + `"lo "` + `"WS"` -> `"Hello WS"`).
16. Neg: Masked server-to-client frame rejected (`err=11`).
17. Neg: Non-zero RSV bits (`RSV1=1`, `0xC1`) rejected (`err=12`).
18. Neg: Fragmented control frame (`ping`, `FIN=0`) rejected (`err=13`).
19. Neg: Control frame payload > 125 bytes rejected (`err=14`).
20. Neg: Invalid close status code (`1005`) rejected (`err=15`).
21. Full TLS 1.3 X25519 1-RTT client handshake (`START -> CONNECTED`, `keys_mode=2`).
22. WSS over TLS 1.3 1-RTT record seal/open + masked WS frame decode round-trip.
23. Neg: TLS 1.3 downgrade sentinel (`DOWNGRD\x01`) rejected (`state=8`, `err=4`).
24. Neg: TLS 1.3 AEAD ciphertext tamper (1-bit flip) rejected (`open_ok=0`).
