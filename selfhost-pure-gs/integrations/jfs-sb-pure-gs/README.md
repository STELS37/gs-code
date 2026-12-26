# JFS Superblock Pure-GS Security Verifier Gate (`jfs-sb-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the IBM JFS Superblock (`"JFS1"` magic, `struct jfs_superblock`).

## Checks Enforced (48 tests)
- Exact 4-byte magic `"JFS1"` (`0x4A 0x46 0x53 0x31`) at offset `0x00`.
- `s_version` in `{1, 2}` (32-bit LE, upper word `0`).
- `s_bsize` power-of-2 in `{512, 1024, 2048, 4096}` and `1 << s_l2bsize == s_bsize`.
- `s_pbsize` power-of-2 in `{512, 1024, 2048, 4096}`, `<= s_bsize`, and `1 << s_l2pbsize == s_pbsize`.
- `s_l2bfactor == s_l2bsize - s_l2pbsize` (`0..3`).
- `s_size` non-zero, anti-overflow cap, and aligned to `1 << s_l2bfactor`.
- `s_agsize` non-zero and bounded by aggregate block count (`s_size >> s_l2bfactor`).
- `s_state` allowlist: `0x0` (`FM_CLEAN`), `0x1` (`FM_MOUNT`), `0x2` (`FM_DIRTY`), `0x4` (`FM_LOGREDO`).
- Non-zero 16-byte `s_uuid` at offset `0x88`.
- Internal log (`JFS_INLINELOG` flag `0x8`): `s_logpxd` non-zero length/addr, bounded by aggregate block count, `s_logdev == 0`; external log: `s_logdev != 0`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile jfs_sb_pure_gs_gate.gs jfs_sb_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./jfs_sb_pure_gs_gate.elf > out.bin
sha256sum -c SHA256SUMS
```

## Constraints
- Strict linear `s:ints` (no recursion, no nested `iterate`, no linear binding reuse, no signed i32 bit-31 shifts).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, 2-run SHA-256 parity.
- Summary tuple at `s[7936..7943]` (byte offset `31744`): `(rc, pass, total, fail, fields, det_flag, 0x4A465331, zero_libc)`.
