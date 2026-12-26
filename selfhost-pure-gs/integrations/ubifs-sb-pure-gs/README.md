# ubifs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc Linux UBIFS common node header and superblock node security verifier gate.

## Artifacts

- `ubifs_sb_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `ubifs_sb_pure_gs_gate.elf` — deterministic static ELF64 gate (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **Common header & SB framing**: exact LE magic `0x06101831` (`31 18 10 06`), `node_type == 6` (`UBIFS_SB_NODE`), `group_type == 0`, `len >= 160 && len <= buf_len`, power-of-2 `min_io_size` (`512..16384`), `leb_size >= min_io_size` and multiple of `min_io_size`.
- **Geometry & security guards**: `leb_cnt >= 17`, `max_leb_cnt >= leb_cnt`, `log_lebs >= 2`, `lpt_lebs >= 2`, `orph_lebs >= 1`, `jhead_cnt >= 1`, `fmt_version` in `{4, 5}`, `key_hash` allowlist (`0` R5, `1` test), `default_compr` allowlist (`0` none, `1` lzo, `2` zlib, `3` zstd), non-zero 16-byte `uuid`, bit-31 overflow rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ubifs-sb-pure-gs/ubifs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ubifs-sb-pure-gs/ubifs_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `` bytes
- ELF64 SHA-256: ``
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: ``
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1430407494)` (magic `0x55424946` = `UBIF`)
