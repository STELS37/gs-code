# vsf-vice-snap-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for VICE Snapshot File (`.vsf`) 37-byte headers and flat module-block directories.

## Checks
- Buffer length bounds: `37 <= buf_len <= 4000`.
- Exact 19-byte signature `"VICE Snapshot File\x1a"`.
- `major_ver` in `1..3`, `minor_ver` in `0..9`.
- 16-byte machine name (`0x15..0x24`): non-empty printable ASCII (`0x20..0x7E`) padded with trailing NULs (`0x00`).
- Flat `iterate(...)` walk over up to `16` snapshot modules (no nested `iterate`):
  - 22-byte module header (`pos + 22 <= buf_len`).
  - 16-byte module name: printable ASCII or NUL.
  - LE32 `mod_size`: rejects bit-31 overflow, requires `mod_size >= 22`, overflow-safe `mod_size <= buf_len - pos`.
  - Exact EOF alignment (`pos == buf_len`).

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `op=1` validate with `word[1]=buf_len` and `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1448300081`, `OK`, `ERR`, `VAL`, `POS/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
