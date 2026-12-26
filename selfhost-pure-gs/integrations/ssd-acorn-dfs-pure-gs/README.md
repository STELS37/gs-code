# ssd-acorn-dfs-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for Acorn BBC Micro `.ssd` DFS 512-byte catalogue headers and file entry tables.

## Checks
- Catalogue length bounds: `512 <= buf_len <= 4000`.
- 12-byte disc title (`sector0[0..7]` + `sector1[0..3]`): printable ASCII (`0x20..0x7E`) or NUL (`0x00`).
- `last_entry_offset` (`sector1[5]`): multiple of 8 and `<= 248` (`0..31` active entries).
- `boot_option` (`(sector1[6] >> 4) & 3`) and 10-bit `total_sectors` (`((sector1[6] & 3) << 8) | sector1[7]`, in `10..800`).
- Flat `iterate(...)` walk over active entries `0..file_count-1`: 7-byte printable ASCII filename, printable ASCII directory byte (ignoring bit 7 lock flag), 18-bit file length, 10-bit `start_sector` in `[2, total_sectors - 1]`.

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `op=1` validate with `word[1]=buf_len` and `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1397965894`, `OK`, `ERR`, `VAL`, `TOTAL_SEC/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
