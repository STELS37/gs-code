# pak-quake-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the idTech Quake PAK archive header and directory table.

## Checks Covered (44/44)
- **Header framing**: `buf_len >= 12`, exact 4-byte ASCII magic `"PACK"`, `dir_offset >= 12` (bit-31 rejected), `dir_size >= 64` and `dir_size % 64 == 0`, anti-bomb cap `dir_size / 64 <= 32`, overflow-free fit `dir_offset + dir_size <= buf_len`.
- **Directory bounds**: 64-byte entries (`name[56]`, LE32 `file_pos`, LE32 `file_size`), overflow-free non-overlap check (`file_pos >= 12` and `file_size <= dir_offset - file_pos` for non-empty files; `file_pos == 0` or `12 <= file_pos <= dir_offset` for zero-size entries), bit-31 negative-like rejection.
- **Path-traversal & name guards**: non-empty printable ASCII (`32..126`), reject leading `'/'` or `'\\'`, reject `".."` path traversal anywhere in path, reject control bytes and high-bit bytes, strict NUL-padding (no trailing garbage after first NUL).

## Gate ABI
- Input: `u64(8192) + 8192 × i32(0)` (`32,776` B) on stdin.
- Output: `8192` LE `i32` words (`32,768` B) on stdout.
  - `words[7936:7944]`: `[magic=0x50414B34 ("PAK4"), overall_ok, pc, tc=44, hdr_ok, dir_ok, sec_ok, reserved=1]`
  - `words[7944:7988]`: per-test pass flags (`1` = PASS).
- Deterministic compile: `gs_driver_p3.elf --det-compile` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
