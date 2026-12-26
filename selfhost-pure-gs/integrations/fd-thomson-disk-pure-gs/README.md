# fd-thomson-disk-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for Thomson MO5/TO7/TO8 `.fd` floppy disk image geometry and track 20 FAT/directory entries.

## Checks
- Full disk mode (`mode=1`): size in `{81920, 163840, 327680, 655360}`.
- Compact track-20 slice mode (`mode=0`): `256 <= buf_len <= 4000`, `256 + dir_cnt * 32 <= buf_len`.
- FAT sector (`fat_len` in `1..160`): `byte[0] == 0xFF` reserved; remaining entries in `0x00..0x4F` or `0xC0..0xFF`.
- Flat `iterate(...)` walk over up to `8` 32-byte directory entries (unused/deleted `0x00`/`0xFF` skipped): 8B name + 3B ext printable ASCII (`0x20..0x7E`), `file_type` in `0..3`, `data_flag` in `{0x00, 0xFF}`, `first_block` in `0..159`, `last_sector_bytes` in `0..255`.

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `word[1]=buf_len`, `word[2]=mode`, `word[3]=fat_len`, `word[4]=dir_cnt`, `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1178883121`, `OK`, `ERR`, `VAL`, `DCNT/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
