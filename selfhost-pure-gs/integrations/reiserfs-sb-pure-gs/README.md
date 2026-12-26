# ReiserFS v3 Superblock Pure-GS Guard (`reiserfs-sb-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Linux ReiserFS v3 superblocks (`struct reiserfs_super_block`, 100 bytes).

## Scope
- Exact NUL-padded magic validation at offset 52: `ReIsErFs\0\0` (v1), `ReIsEr2Fs\0` (v2), `ReIsEr3Fs\0` (v3).
- Geometry bounds: `blocksize` power-of-2 in `512..8192`, `block_count > 0`, `free_blocks <= block_count`, `root_block < block_count`, `tree_height` in `2..7`.
- Journal & security guards: `jp_journal_1st_block < block_count`, `0 < jp_journal_size < block_count`, overflow-safe `jp_journal_1st_block + jp_journal_size <= block_count`, `hash_function_code` allowlist (`0` TEA, `1` Yura, `2` R5), `umount_state` in `{1, 2}`, non-zero 16-byte `uuid` for v2/v3, `oid_cursize <= oid_maxsize`.
- Strict linear `s:ints` discipline: zero recursion, zero nested `iterate`, zero multi-use linear bindings, no signed `i32` bit-31 shifts.

## Artifacts
- `reiserfs_sb_pure_gs_gate.gs` ( lines, SHA-256: ``)
- `reiserfs_sb_pure_gs_gate.elf` ( bytes, SHA-256: ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS`

## Verification
```sh
python3 -c 'import struct,sys; sys.stdout.buffer.write(struct.pack("<Q",8192)+bytes(8192*4))' \
  | env -i PATH="" ./reiserfs_sb_pure_gs_gate.elf
```
- Summary word magic: `1380332339` (`0x52465333`, `"RFS3"`)
- 2-run output SHA-256 parity: ``
