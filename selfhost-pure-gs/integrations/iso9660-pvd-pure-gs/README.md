# iso9660-pvd-pure-gs

Standalone deterministic Pure-GS zero-libc ISO 9660 / ECMA-119 Primary Volume Descriptor, Volume Descriptor Set Terminator, and Directory Record security verifier gate.

## Artifacts

- `iso9660_pvd_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `iso9660_pvd_pure_gs_gate.elf` — deterministic static ELF64 gate (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **PVD & Terminator framing**: exact `"CD001"` standard identifier, `version == 1`, `type == 1` (PVD) or `type == 255` (Terminator), byte-level both-endian (LSB == MSB) consistency checks for `volume_space_size`, `volume_set_size`, `volume_seq_num`, `logical_block_size == 2048`, and `path_table_size`, signed bit-31 overflow rejection.
- **Directory Record & security guards**: `record_len >= 34` (or `0` sector-end padding), both-endian `extent_lba` and `data_len` consistency inside `volume_space_size`, `file_id_len` bounds inside `record_len`, anti-traversal/control-byte (`..`, `/`, `\`, NUL/control `<0x20`/`0x7F`) rejection, record count cap `<= 32`, overlapping extent rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iso9660-pvd-pure-gs/iso9660_pvd_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iso9660-pvd-pure-gs/iso9660_pvd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `` bytes
- ELF64 SHA-256: ``
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: ``
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1229934385)` (magic `0x49534f31` = `ISO1`)
