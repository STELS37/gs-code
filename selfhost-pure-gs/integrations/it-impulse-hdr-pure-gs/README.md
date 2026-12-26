# it-impulse-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Impulse Tracker (`.it`) 192-byte module headers.

## Guarantees
- Strict linear `s:ints` state threading (no recursion, no nested `iterate`, no signed i32 bit-31 shifts).
- Exact 4-byte ASCII magic `"IMPM"` (`49 4D 50 4D`) and 26-byte printable ASCII / NUL song name check.
- Bounds checks: `buf_len >= 192`, `ord_num` in `[1, 256]`, `ins_num <= 99`, `smp_num <= 99`, `pat_num <= 200`, `cwt >= 0x0200`, `cmwt >= 0x0200`.
- Mixing/playback guards: `global_vol <= 128`, `mix_vol <= 128`, `init_speed` in `[1, 255]`, `init_tempo` in `[32, 255]`, `sep <= 128`.
- Exact table fit: `192 + ord_num + (ins_num + smp_num + pat_num) * 4 <= buf_len`.
- Order list validation: every entry `< pat_num` or marker `254`/`255`.

## Artifacts
- `it_impulse_hdr_pure_gs_gate.gs` — Pure-GS gate source (44 test vectors).
- `it_impulse_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`15,546` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — checksums for `README.md`, `it_impulse_hdr_pure_gs_gate.gs`, `it_impulse_hdr_pure_gs_gate.elf`.

## Verification
- Compile command: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile it_impulse_hdr_pure_gs_gate.gs it_impulse_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 SHA-256: `4c25447389e9fa84eaf06822629506bc02ee71169de1964bfefc4a93e10db2b0`
- Runtime (`env -i PATH=""`): `PASS=44/44 FAIL=0 ALL_OK=1`, 2-run stdout SHA-256 parity `8d4114a6e3b9abba76ac12ff645230a5676ff31bbb2e1089d6c5028876f36788`.
