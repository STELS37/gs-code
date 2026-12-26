# `gdi-dreamcast-toc-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **Sega Dreamcast (`.gdi`)** text TOC and track table descriptors.

## Validated Contract
- Line 1: decimal `track_count` in `[1, 99]`.
- Exactly `track_count` lines, each with 6 space-separated fields:
  - `track_num`: strictly sequential `1..track_count`.
  - `lba`: non-negative decimal (`<= 600000`), non-decreasing across tracks.
  - `type`: in `{0, 4}` (audio / data).
  - `sector_size`: in `{2048, 2352}`.
  - `filename`: non-empty printable ASCII (`0x21..0x7E`), rejecting `/`, `\`, and `..` path traversal.
  - `offset`: exact decimal `0`.
- Rejects empty/truncated inputs, extra trailing tracks, lone CR, non-monotonic track numbers or LBAs, invalid types/sector sizes, path traversal, and non-zero offsets.
- 44/44 self-test vectors (`22` Group A + `22` Group B), strict linear single-use `s:ints`, flat single-level `iterate(...)`, zero recursion, no bit-31 signed `i32` shifts, no `std/` changes.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gdi-dreamcast-toc-pure-gs/gdi_dreamcast_toc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gdi-dreamcast-toc-pure-gs/gdi_dreamcast_toc_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Region summary at `s[16000..16006]`: `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x474449` (`"GDI"`).
