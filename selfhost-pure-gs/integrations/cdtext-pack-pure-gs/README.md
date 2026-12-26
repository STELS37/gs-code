# cdtext-pack-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **Red Book CD-TEXT** 18-byte pack streams.

## Checks Enforced

- Stream alignment and bounds: `buf_len % 18 == 0`, `18 <= buf_len <= 576` (up to 32 packs).
- `pack_type` allowlist: `0x80..0x8F` (Title, Performer, Songwriter, Composer, Arranger, Message, Disc ID, Genre, TOC, TOC2, Size Info).
- `track_num`: `0..99`.
- `seq_num`: strictly incrementing `0..pack_count - 1`.
- `char_pos_block`: `block_num <= 7` (single-byte `DBCC == 0`), `char_pos <= 15`.
- 12-byte payload: printable ASCII (`32..126`) or `NUL` (`0`) enforced for text packs `0x80..0x85`; raw byte bounds (`0..255`) for binary packs `0x86..0x8F`.
- 2-byte big-endian **CRC-16-CCITT** (`poly 0x1021`, init `0x0000`, inverted output `65535 - crc`) over bytes `0..15`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cdtext-pack-pure-gs/cdtext_pack_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cdtext-pack-pure-gs/cdtext_pack_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/cdtext-pack-pure-gs/cdtext_pack_pure_gs_gate.elf > out.bin
```

- Binary: `cdtext_pack_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x43445421` / `1128551457`, `all_ok=1`)
