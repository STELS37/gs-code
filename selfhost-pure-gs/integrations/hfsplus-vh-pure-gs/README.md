# hfsplus-vh-pure-gs

Standalone deterministic Pure-GS zero-libc Apple HFS+ Volume Header and fork/extent security verifier.

## Artifacts
- `hfsplus_vh_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no bit-31 signed shifts, no `std/` modifications).
- `hfsplus_vh_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`18826` bytes, SHA-256 `d05dd9b66266f231c777bec05b0fa313fb163812ef98ff3e23fd71a7d80ecf37`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — checksums for `hfsplus_vh_pure_gs_gate.gs`, `hfsplus_vh_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Checks (42/42 PASS)
- BE signature `"H+"` (`0x482B`) with `version == 4` or `"HX"` (`0x4858`) with `version == 5` (`err=1`, `err=2`).
- `blockSize`: power-of-2 in `512..1048576` (`err=3`).
- `totalBlocks > 0` (`err=4`) and `freeBlocks <= totalBlocks` (`err=5`).
- `rsrcClumpSize` and `dataClumpSize`: non-negative multiples of `blockSize` (`err=6`).
- `allocationFile`, `extentsFile`, `catalogFile` (required `clumpSize > 0`) and `attributesFile` (`clumpSize > 0` when non-empty): `clumpSize % blockSize == 0` (`err=7`).
- Fork `logicalSize` anti-overflow: high32 == 0 and `ceil(logicalSize / blockSize) <= totalBlocks` (`err=8`).
- Zero-block non-empty fork rejection and `sum(extent.blockCount) == fork.totalBlocks` (`err=9`).
- Extent descriptor bounds (`<= 8` per fork): `startBlock + blockCount <= totalBlocks` with bit-31 overflow guard (`err=10`).
- Global non-overlapping extent check across all 4 forks (max 32 extents, intra-fork & cross-fork, `err=11`).

## Verification
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hfsplus-vh-pure-gs/hfsplus_vh_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hfsplus-vh-pure-gs/hfsplus_vh_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `SUMMARY`: `(1, 42, 42, 0, 1, 1, 1, 1212568363)` (`0x4846532B` = `"HFS+"`).
- `env -i PATH=""` 2-run output SHA-256 parity: `cf35250d0a9a29ea0473ea7c8584d91fc834d78631c8e03bb96682765454f313` (`PARITY=true`).
