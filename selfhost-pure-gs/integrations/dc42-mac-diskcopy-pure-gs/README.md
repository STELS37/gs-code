# dc42-mac-diskcopy-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for Apple DiskCopy 4.2 (`.dc42`) 84-byte floppy disk image headers.

## Checks
- Buffer length check: `buf_len >= 84`.
- `name_len` (`0x00`) in `1..63`, Pascal string `image_name` (`0x01..0x3F`) printable ASCII (`0x20..0x7E`) in first `name_len` bytes via flat `iterate(...)`.
- BE32 `data_size` (`0x40..0x43`) & `tag_size` (`0x44..0x47`): reject bit-31 overflow; `data_size >= 512` and multiple of `512`; `tag_size == 0` or `(data_size / 512) * 12`.
- `disk_encoding` (`0x50`) in `0..3`; `format_byte` (`0x51`) in `{0x02, 0x12, 0x22, 0x24}`.
- Exact BE16 `magic == 0x0100` (`0x52..0x53`).
- Overflow-safe exact image length match: `(buf_len - 84 - data_size) == tag_size`.

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `op=1` validate with `word[1]=buf_len` and `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1145254962`, `OK`, `ERR`, `VAL`, `DATA_SIZE/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
