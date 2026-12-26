# Commodore 64 (.tap) Raw Tape Image Header Security Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for Commodore 64 `.tap` raw tape image 20-byte headers and v1/v2 `0x00` pulse-escape sequences under `selfhost-pure-gs/integrations/tap-c64-hdr-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Header framing: `buf_len >= 20`, exact 12-byte ASCII magic `"C64-TAPE-RAW"` at offset `0..11`.
- Version byte at offset `12`: strictly in `{0, 1, 2}`.
- Reserved bytes at offset `13..15`: must all be zero.
- LE32 `data_size` at offset `16..19`: no bit-31 overflow, `data_size >= 1`, exact framing `20 + data_size == buf_len`.
- For `version == 1` or `version == 2`: flat pulse-escape scanner verifies every `0x00` byte has 3 following bytes inside `buf_len` (`pos + 4 <= buf_len`) and advances by 4 bytes per escape.

## Gate Layout
- `tap_c64_hdr_pure_gs_gate.gs`: 44 deterministic test vectors (14 valid across v0/v1/v2, 30 rejection vectors covering truncation, magic, version, reserved bytes, `data_size`/bit-31/framing mismatches, and truncated v1/v2 `0x00` escapes).
- `tap_c64_hdr_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x54415031)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tap-c64-hdr-pure-gs/tap_c64_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tap-c64-hdr-pure-gs/tap_c64_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
