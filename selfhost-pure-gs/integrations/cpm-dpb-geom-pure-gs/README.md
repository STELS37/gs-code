# cpm-dpb-geom-pure-gs

Pure-GS static zero-libc ELF64 validator for CP/M 2.2 (15-byte) and CP/M 3.0 (17-byte) Disk Parameter Blocks (DPB).

## Validated invariants
- Length guard: `>= 15` bytes (CP/M 2.2) or `>= 17` bytes (CP/M 3.0).
- LE16 `spt` in `8..1024` (128-byte logical records per track).
- `bsh` in `3..7` (1K..16K block size) with exact `blm == (1 << bsh) - 1`.
- `exm` in `{0, 1, 3, 7, 15}`.
- LE16 `dsm` in `1..65534`, LE16 `drm` in `15..4095`.
- `al0`/`al1` directory allocation bitmap popcount `>= 1` and `>= ceil(((drm + 1) * 32) / block_size)`.
- LE16 `cks` parsed, LE16 `off` in `0..64`.
- CP/M 3.0 mode: `psh` in `0..5` with exact `phm == (1 << psh) - 1`.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `cpm_dpb_geom_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x43504d33`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``
