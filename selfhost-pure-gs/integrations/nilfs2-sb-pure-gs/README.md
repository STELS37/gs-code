# NILFS2 Superblock Pure-GS Security Verifier Gate (`nilfs2-sb-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the Linux NILFS2 Superblock (`0x3434` LE16 magic, `struct nilfs_super_block`).

## Checks Enforced (48 tests)
- `s_rev_level == 2` (LE32) and `s_minor_rev_level == 0` (LE16).
- Exact LE16 `s_magic == 0x3434` at offset `0x06`.
- `s_bytes` in `1024..4096`.
- `s_log_block_size` in `0..6` (`1024..65536 B`).
- `s_nsegments > 0` (overflow-guarded), `s_dev_size > 0` (overflow-guarded), `s_blocks_per_segment >= 256`.
- `s_r_segments_percentage <= 50`.
- `s_first_data_block < s_nsegments * s_blocks_per_segment` (overflow-free comparison, no signed i32 bit-31 shifts).
- `s_state` allowlist: `1` (`VALID_FS`), `2` (`ERROR_FS`), `4` (`RESIZE_FS`).
- `s_errors` allowlist: `1`, `2`, `3`.
- Non-zero 16-byte `s_uuid` at offset `0x90`.
- 16-byte `s_volume_name` at offset `0xA0`: printable ASCII (`0x20..0x7E`) followed only by NUL padding (no control bytes, no trailing data after NUL).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile nilfs2_sb_pure_gs_gate.gs nilfs2_sb_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./nilfs2_sb_pure_gs_gate.elf > out.bin
sha256sum -c SHA256SUMS
```

## Constraints
- Strict linear `s:ints` (no recursion, no nested `iterate`, no linear binding reuse, no signed i32 bit-31 shifts).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, 2-run SHA-256 parity.
- Summary tuple at `s[7936..7943]` (byte offset `31744`): `(rc, pass, total, fail, fields, det_flag, 0x4E494C32, zero_libc)`.
