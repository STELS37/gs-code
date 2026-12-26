# cramfs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc Linux CramFS superblock parser and security verifier gate.

## Artifacts

- `cramfs_sb_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `cramfs_sb_pure_gs_gate.elf` — deterministic static ELF64 gate (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **Superblock framing**: 76-byte LE superblock length check, exact magic `0x28CD3D45` (`45 3D CD 28`), exact 16-byte signature `"Compressed ROMFS"`, `size` bounds `76..256 MiB`, flags allowlist mask `0x00000F03` (reserved bits rejected), printable ASCII NUL-padded 16-byte volume name (rejecting control bytes and dirty bytes after NUL).
- **Root inode & security guards**: `fsid.blocks > 0`, `fsid.files >= 1`, root inode directory type check (`(mode & 0xF000) == 0x4000`), `root.offset` byte bounds (`76 <= offset < size`), bit-31 signed overflow rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cramfs-sb-pure-gs/cramfs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cramfs-sb-pure-gs/cramfs_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `` bytes
- ELF64 SHA-256: ``
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: ``
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1129464141)` (magic `0x4352414d` = `CRAM`)
