# GFS2 Superblock Pure-GS Security Verifier Gate (`gfs2-sb-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the Red Hat GFS2 Superblock (BE32 `0x01161970` metadata header, `struct gfs2_sb`).

## Checks Enforced (48 tests)
- Exact BE32 `mh_magic == 0x01161970` at offset `0x00`.
- `mh_type == 1` (`GFS2_METATYPE_SB`), `mh_format == 100` (`GFS2_FORMAT_SB`), `mh_jid == 0`.
- `sb_fs_format` in `{1801, 1802}`, `sb_multihost_format == 1900`, zero padding words `__pad0`/`__pad1`.
- `sb_bsize` power-of-2 in `{512, 1024, 2048, 4096}` and `1 << sb_bsize_shift == sb_bsize`.
- Non-zero, MSB-overflow-free `sb_master_dir.no_addr` and `sb_root_dir.no_addr`.
- `sb_lockproto` allowlist (`"lock_nolock"` or `"lock_dlm"`, NUL-padded 64 B).
- `sb_locktable` 64 B printable ASCII (`0x20..0x7E`), NUL-padded (no control bytes, no trailing bytes after NUL).
- Non-zero 16-byte `sb_uuid` at offset `0xD0`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile gfs2_sb_pure_gs_gate.gs gfs2_sb_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./gfs2_sb_pure_gs_gate.elf > out.bin
sha256sum -c SHA256SUMS
```

## Constraints
- Strict linear `s:ints` (no recursion, no nested `iterate`, no linear binding reuse, no signed i32 bit-31 shifts).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, 2-run SHA-256 parity.
- Summary tuple at `s[7936..7943]` (byte offset `31744`): `(rc, pass, total, fail, fields, det_flag, 0x47465332, zero_libc)`.
