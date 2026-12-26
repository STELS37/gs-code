# mdl-quake1-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for id Software Quake 1 Alias Model (`.mdl`) 84-byte LE headers.

## Guarantees
- Strict linear `s:ints` state threading (no recursion, no nested `iterate`, no signed i32 bit-31 shifts).
- Exact framing: `buf_len >= 84`, ASCII magic `"IDPO"` (`49 44 50 4F`), LE32 `version == 6`, `synctype` in `{0, 1}`.
- Anti-bomb bounds (bit-31 rejected on all LE32 fields): `numskins` in `[1, 64]`, `skinwidth` in `[1, 1024]`, `skinheight` in `[1, 1024]`, `numverts` in `[3, 2048]`, `numtris` in `[1, 4096]`, `numframes` in `[1, 1024]`.
- Minimum single-skin body size check: `84 + numskins * (4 + skinwidth * skinheight) <= buf_len`.

## Artifacts
- `mdl_quake1_hdr_pure_gs_gate.gs` — Pure-GS gate source (44 test vectors).
- `mdl_quake1_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`13,274` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — checksums for `README.md`, `mdl_quake1_hdr_pure_gs_gate.gs`, `mdl_quake1_hdr_pure_gs_gate.elf`.

## Verification
- Compile command: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile mdl_quake1_hdr_pure_gs_gate.gs mdl_quake1_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 SHA-256: `52475d98b4b7cea8e068b00c8034084acb8f63a269463f24e0749f40d7440533`
- Runtime (`env -i PATH=""`): `PASS=44/44 FAIL=0 ALL_OK=1`, 2-run stdout SHA-256 parity `3794e2c32fccb975640dfbd22cc75154a044d21b2e4a6a877ab9a0339b6844a0`.
