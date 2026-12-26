# DjVu EA IFF85 Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for DjVu EA IFF85 container headers (`selfhost-pure-gs/integrations/djvu-iff-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts.
- **Framing checks**: exact 8-byte `"AT&TFORM"` prefix, BE32 `form_size == buf_len - 12`, form type allowlist (`DJVU`, `DJVM`, `PM44`, `BM44`).
- **Chunk walker**: 4-byte printable ASCII ID (`0x20..0x7E`), BE32 `chunk_size`, even-byte pad verification (must exist and equal `0x00`), chunk count cap `<= 32`, truncation/overflow/trailing-garbage rejection.
- **`INFO` chunk guards**: exact `chunk_size == 10`, duplicate `INFO` rejection, `1 <= width <= 16384`, `1 <= height <= 16384`, `minor_ver <= 26`, `25 <= dpi <= 6000`, `3 <= gamma <= 50`.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/djvu-iff-hdr-pure-gs/djvu_iff_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/djvu-iff-hdr-pure-gs/djvu_iff_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1145722453)` (`"DJVU"`).
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` for checks `1..42`.

## Verified Artifacts
- `djvu_iff_hdr_pure_gs_gate.elf`: `20810` B, SHA-256 `a3233c1bfdcaeee170c2ec21179dff4aa55277031b9fb6c0277ec844c488a287`
- Checks: `42/42 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `f3bca6059d810a8f595b0d5f6da1afe3497f1e451ec661771aa588d65e714d59`
