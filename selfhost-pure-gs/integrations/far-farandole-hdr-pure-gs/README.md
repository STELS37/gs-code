# Farandole Composer (.far) Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for Farandole Composer (`.far`) 98-byte module headers (`selfhost-pure-gs/integrations/far-farandole-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts.
- **Header framing (`98` B)**: `buf_len >= 98`, exact 4-byte magic `"FAR\xFE"` (`46 41 52 FE`), 40-byte printable ASCII/NUL song name, exact 3-byte marker `0D 0A 1A` at offsets `44..46`, LE16 `header_len >= 98` and `header_len <= buf_len`.
- **Security & Bounds guards**: `on_off[0..15]` in `{0, 1}`, `pan[0..15]` in `0..15`, `default_tempo` in `1..15`, `98 + song_text_len <= header_len`.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/far-farandole-hdr-pure-gs/far_farandole_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/far-farandole-hdr-pure-gs/far_farandole_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1178686206)` (`"FAR\xFE"`).
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` for checks `1..42`.

## Verified Artifacts
- `far_farandole_hdr_pure_gs_gate.elf`: `17914` B, SHA-256 `7a09e210a757273bd6175043cc98ba3b014fcd789a9825f79e4d2b7d99d1cd34`
- Checks: `42/42 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `1cbdf7b90e79f68a123ec34176ff344c5d06382f0509f629f8f6ff85c9744a0c`
