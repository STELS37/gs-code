# td0-teledisk-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for Sydex TeleDisk (`.td0`) 12-byte header and CRC-16 (`0xA097`).

## Checks
- Image length bounds: `12 <= buf_len <= 4000`.
- Exact 2-byte ASCII signature: `"TD"` (normal compression, mode `1`) or `"td"` (advanced compression, mode `2`).
- `sequence == 0` (first volume), `version` in `10..21`, `data_rate & 0x7F` in `0..3`, `drive_type` in `0..4`, `stepping & 0x7F` in `0..2`, `dos_alloc <= 1`, `sides` in `{1, 2}`.
- LE16 CRC-16 verification over bytes `0x00..0x09` (MSB-first poly `0xA097`, init `0x0000`) via a flat 80-step `iterate(...)` loop (no nested `iterate`).

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `op=1` validate with `word[1]=buf_len` and `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1413754928`, `OK`, `ERR`, `VAL`, `CRC16/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
