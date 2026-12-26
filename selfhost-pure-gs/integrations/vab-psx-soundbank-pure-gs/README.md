# vab-psx-soundbank-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for PlayStation 1 (`.vab`) 32-byte sound bank headers and program attribute table bounds.

## Guarantees
- Strict linear `s:ints` state threading (no recursion, no nested `iterate`, no signed i32 bit-31 shifts).
- Exact framing: `buf_len >= 32`, ASCII magic `"pBAV"` (`70 42 41 56`), LE32 `version` in `[5, 7]` (bit-31 clear).
- Bounds & anti-bomb guards: `vab_id` bit-31 clear, `waveform_size` bit-31 clear (and `<= buf_len` in full-file mode), `programs` in `[1, 128]`, `tones` in `[1, 256]`, `vags <= 254`, `master_vol <= 127`, `master_pan <= 127`.
- Optional 128-entry program attribute table check: `32 + 128 * 16 <= buf_len` (`2080`).

## Artifacts
- `vab_psx_soundbank_pure_gs_gate.gs` — Pure-GS gate source (44 test vectors).
- `vab_psx_soundbank_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`11,114` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — checksums for `README.md`, `vab_psx_soundbank_pure_gs_gate.gs`, `vab_psx_soundbank_pure_gs_gate.elf`.

## Verification
- Compile command: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile vab_psx_soundbank_pure_gs_gate.gs vab_psx_soundbank_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 SHA-256: `e83e0b48282fde76f41384190cf940ab510acd1777b258656dc58268a4910ea3`
- Runtime (`env -i PATH=""`): `PASS=44/44 FAIL=0 ALL_OK=1`, 2-run stdout SHA-256 parity `c3d54b536d5529c8bb6cf99c61f7c033f92e6cc24b98a0b2de097269f8c13edc`.
