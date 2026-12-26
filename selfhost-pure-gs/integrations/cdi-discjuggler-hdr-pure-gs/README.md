# cdi-discjuggler-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for Padus DiscJuggler (`.cdi`) v2.0 / v3.0 / v3.5 8-byte footer descriptors and session/track header blocks.

## Checks
- Image length bounds: `12 <= buf_len <= 4000` (must fit 4-byte header block + 8-byte footer).
- Exact byte-by-byte LE32 footer version tags:
  - `0x80000004` (`[0x04, 0x00, 0x00, 0x80]`) — v2.0 (`20`)
  - `0x80000005` (`[0x05, 0x00, 0x00, 0x80]`) — v3.0 (`30`)
  - `0x80000006` (`[0x06, 0x00, 0x00, 0x80]`) — v3.5 (`35`)
- LE32 `header_offset` validation: rejects bit-31 overflow (`b3 >= 128`), rejects `0`, enforces `header_offset < buf_len` and non-overlapping header block before footer for v2/v3, and `12 <= header_offset <= buf_len - 8` (offset-from-EOF) for v3.5.
- Located header block LE16 `session_count` (`1..99`) and `track_count` (`1..99`).

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `op=1` validate with `word[1]=buf_len` and `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1128548657`, `OK`, `ERR`, `VAL`, `EXTRA0`, `SESS`, `TRK`, `OFF`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
