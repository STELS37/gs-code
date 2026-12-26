# iff-smus-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for EA IFF-85 SMUS (Simple Musical Score) containers.

## Guarantees
- Strict linear `s:ints` state threading (no recursion, no nested `iterate`, no signed i32 bit-31 shifts).
- Exact IFF framing: `buf_len >= 12`, `"FORM"` + BE32 `form_size` (`8 + form_size == buf_len`, bit-31 clear) + `"SMUS"`.
- Chunk walker: printable ASCII 4CC IDs, even-byte padding (`size + (size & 1)`), chunk cap `<= 24`, rejection of truncation, trailing garbage, and size overflow/bit-31.
- Mandatory unique `"SHDR"` (`size == 4`): BE16 `tempo > 0`, `volume <= 127`, `ctrack` in `[1, 16]`.
- Exact `"TRAK"` count `== ctrack`, each `"TRAK"` chunk size multiple of 2.

## Artifacts
- `iff_smus_hdr_pure_gs_gate.gs` — Pure-GS gate source (44 test vectors).
- `iff_smus_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`29,626` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — checksums for `README.md`, `iff_smus_hdr_pure_gs_gate.gs`, `iff_smus_hdr_pure_gs_gate.elf`.

## Verification
- Compile command: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile iff_smus_hdr_pure_gs_gate.gs iff_smus_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 SHA-256: `7bd0d6e0ec4442e2cb4ba02e81aa2636c55d388987fffbcd65ad7d3420851bd8`
- Runtime (`env -i PATH=""`): `PASS=44/44 FAIL=0 ALL_OK=1`, 2-run stdout SHA-256 parity `74e053bf0d37e0bfc5af93e4c90f29e6f03e44503bcc4642f7d4c3c7bc858ddf`.
