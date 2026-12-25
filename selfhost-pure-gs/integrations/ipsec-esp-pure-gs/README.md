# ipsec-esp-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing:

- **RFC 4303 ESP** framing (build & verify: SPI, Seq, payload, RFC 4303 §2.4 sequential padding `1, 2, ..., pad_len`, `pad_len`, `next_header` allowlist, trailing 16-byte `HMAC-SHA-256-128` ICV).
- **RFC 4302 AH** framing (build & verify: `next_header`, `payload_len=5`, `reserved=0x0000`, SPI, Seq, zeroed-ICV-in-place `HMAC-SHA-256-128` ICV, payload).
- **SPI / SA lookup guard**: rejects reserved SPI `0..255` (RFC 4303 §2.1), unknown/inactive SA, and ESP/AH protocol mismatch.
- **RFC 6479 Anti-Replay Sliding Window**: 64-packet 2-word bitmap window rejecting `seq=0`, `seq=0xFFFFFFFF` wrap, duplicates, and out-of-window packets while accepting out-of-order packets inside the window.
- **Constant-Time ICV Verify**: full-length XOR-OR accumulator with zero early exit over `HMAC-SHA-256-128` (RFC 2104 / RFC 4868), reusing `std/sha256.gs` read-only.

Strict single-use linear `s:ints` discipline (`__l_*` CPS helpers, zero recursion, pure `iterate(...)` loops) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `ipsec_esp_pure_gs_gate.gs` — Pure-GS implementation and 40-check deterministic self-test & negative-tamper/replay gate.
- `ipsec_esp_pure_gs_gate.elf` — Static zero-libc ELF64 binary (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for the subsystem files.

## Build & Verify

```sh
cat std/sha256.gs selfhost-pure-gs/integrations/ipsec-esp-pure-gs/ipsec_esp_pure_gs_gate.gs > /tmp/ipsec_combined.gs
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  /tmp/ipsec_combined.gs \
  selfhost-pure-gs/integrations/ipsec-esp-pure-gs/ipsec_esp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `env -i PATH=""` with stdin `<Q 8192` + `32768` zero bytes.

## Region Summary ABI (`s[7936..7983]`)

- `s[7936]`: `overall_ok` (`1` = PASS)
- `s[7937]`: `passed` (`40`)
- `s[7938]`: `total` (`40`)
- `s[7939]`: `last_fail` (`0`)
- `s[7940]`: `esp_ok` (`1`)
- `s[7941]`: `ah_ok` (`1`)
- `s[7942]`: `replay_ok` (`1`)
- `s[7943]`: `magic` (`1229996867` / `0x49505343`, `"IPSC"`)
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`).
