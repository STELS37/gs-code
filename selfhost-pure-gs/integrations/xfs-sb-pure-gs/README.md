# xfs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc Linux XFS superblock parser and security verifier gate.

## Artifacts

- `xfs_sb_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `xfs_sb_pure_gs_gate.elf` — deterministic static ELF64 gate (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **Superblock framing**: 512-byte BE superblock length check, exact magic `"XFSB"` (`0x58465342`), `versionnum & 0xF` in `{4, 5}`, power-of-2 `blocksize` (`512..65536`) matching `1 << blocklog`, power-of-2 `sectsize` (`512..32768`) matching `1 << sectlog`, power-of-2 `inodesize` (`256..2048`, v5 requires `>= 512`) matching `1 << inodelog`.
- **Geometry & security guards**: `dblocks > 0`, `agblocks > 0`, `agcount > 0`, overflow-safe AG coverage (`((dblocks - 1) / agblocks) + 1 == agcount`), exact `agblklog == ceil(log2(agblocks))`, `icount >= ifree`, `fdblocks <= dblocks`, non-zero 16-byte `uuid`, v5 CRC32C presence (`sb_crc != 0`).

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xfs-sb-pure-gs/xfs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xfs-sb-pure-gs/xfs_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `` bytes
- ELF64 SHA-256: ``
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: ``
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1481003842)` (magic `0x58465342` = `XFSB`)
