# iff-maud-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Amiga MacroSystem MAUD (IFF) audio containers.

## Guarantees
- Strict linear `s:ints` state threading (no recursion, no nested `iterate`, no signed i32 bit-31 shifts).
- Exact IFF framing: `buf_len >= 12`, `"FORM"` + BE32 `form_size` (`8 + form_size == buf_len`, bit-31 clear) + `"MAUD"`.
- Chunk walker: printable ASCII 4CC IDs, even-byte padding (`size + (size & 1)`), chunk cap `<= 16`, rejection of truncation, trailing garbage, and size overflow/bit-31.
- Mandatory unique `"MHDR"` (`size == 32`): `samples > 0`, `sample_size_c` in `{8, 16, 24, 32}`, `rate_source > 0`, `rate_devide > 0`, `channel_info` in `{0, 1}`, `channels` in `{1, 2}`, `compression` in `{0, 1, 2, 3, 4}`.
- Mandatory unique non-empty `"MDAT"` chunk (`size > 0`).

## Artifacts
- `iff_maud_hdr_pure_gs_gate.gs` — Pure-GS gate source (45 test vectors).
- `iff_maud_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`32,714` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — checksums for `README.md`, `iff_maud_hdr_pure_gs_gate.gs`, `iff_maud_hdr_pure_gs_gate.elf`.

## Verification
- Compile command: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile iff_maud_hdr_pure_gs_gate.gs iff_maud_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 SHA-256: `3e0ef57bda770720970f8730c9f0919d3c722b99796351de2f747dd5b312f232`
- Runtime (`env -i PATH=""`): `PASS=45/45 FAIL=0 ALL_OK=1`, 2-run stdout SHA-256 parity `b9c33a576f6e653a9ce9313b5449a605247b4763793fd157e6a8c5803f962624`.
