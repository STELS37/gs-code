# OCFS2 Superblock Pure-GS Security Verifier Gate (`ocfs2-sb-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the Oracle OCFS2 Superblock dinode (`"OCFSV2"` 6-byte signature, `struct ocfs2_dinode` + `id2.i_super`).

## Checks Enforced (46 tests)
- Exact 6-byte signature `"OCFSV2"` (`0x4F 0x43 0x46 0x53 0x56 0x32`) + 2 NUL padding bytes at offset `0x00`.
- `i_flags` at offset `0x28`: requires `OCFS2_SUPER_BLOCK_FL` (`0x00000002`), rejects reserved upper bits.
- `s_major_rev_level == 0`, `s_minor_rev_level == 90`.
- `s_blocksize_bits` in `9..12` (`512..4096 B`), `s_clustersize_bits` in `12..20` (`4 KiB..1 MiB`) and `>= s_blocksize_bits`.
- `1 <= s_max_slots <= 255`.
- `s_root_blkno > 0`, `s_system_dir_blkno > 0`, `s_system_dir_blkno != s_root_blkno` (MSB-overflow-guarded).
- Non-zero 16-byte `s_uuid` at offset `0x148`.
- 64-byte `s_label` at offset `0x108`: printable ASCII (`0x20..0x7E`), NUL-padded (no control bytes, no trailing bytes after NUL).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ocfs2_sb_pure_gs_gate.gs ocfs2_sb_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./ocfs2_sb_pure_gs_gate.elf > out.bin
sha256sum -c SHA256SUMS
```

## Constraints
- Strict linear `s:ints` (no recursion, no nested `iterate`, no linear binding reuse, no signed i32 bit-31 shifts).
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true`, 2-run SHA-256 parity.
- Summary tuple at `s[7936..7943]` (byte offset `31744`): `(rc, pass, total, fail, fields, det_flag, 0x4F434653, zero_libc)`.
