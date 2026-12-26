# imf-id-music-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for id Software AdLib IMF / WL6 (type-1) music streams.

## Guarantees
- Strict linear `s:ints` state threading (no recursion, no nested `iterate`, no signed i32 bit-31 shifts).
- Exact framing: `buf_len >= 6`, LE16 `data_len >= 4`, `data_len % 4 == 0`, `2 + data_len <= buf_len`.
- Anti-bomb cap: `cmd_count = data_len / 4 <= 64`.
- Iterative OPL2 command check across `{reg, val, delay_lo, delay_hi}`: register allowlist `0x01..0xF5` (`1..245`), rejecting `0x00` and `0xF6..0xFF`.

## Artifacts
- `imf_id_music_pure_gs_gate.gs` — Pure-GS gate source (42 test vectors).
- `imf_id_music_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`12,458` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — checksums for `README.md`, `imf_id_music_pure_gs_gate.gs`, `imf_id_music_pure_gs_gate.elf`.

## Verification
- Compile command: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile imf_id_music_pure_gs_gate.gs imf_id_music_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 SHA-256: `abe2eaecd582142670573e7c9e5516bd027a932e9cfe83d57c555d2f5e7a2ab3`
- Runtime (`env -i PATH=""`): `PASS=42/42 FAIL=0 ALL_OK=1`, 2-run stdout SHA-256 parity `5c74a01fe6d9b42b2dbeac291d8dd7bbb0b6cd3cdae25f4c422c2c0c3777f707`.
