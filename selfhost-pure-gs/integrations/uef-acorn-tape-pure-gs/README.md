# uef-acorn-tape-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Acorn BBC Micro / Electron `.uef`** Unified Emulator Format 12-byte header and chunk stream.

## Scope

- Header (`0x00..0x0B`):
  - Exact 10-byte signature `"UEF File!\x00"` (`55 45 46 20 46 69 6C 65 21 00`).
  - `minor_ver` at `0x0A` in `0..15`.
  - `major_ver` at `0x0B` equal to `0`.
- Flat iterative chunk stream walk (cap `<= 16` chunks, 6-byte header each):
  - LE16 `chunk_id` allowlist: `0x0000` (origin), `0x0001` (manual), `0x0005` (target machine), `0x0100` (implicit data), `0x0104` (defined tape data), `0x0110` (carrier tone), `0x0112` (integer gap), `0x0113` (baud rate), `0x0114` (security cycles), `0x0116` (floating gap).
  - LE32 `chunk_len`: bit-31 overflow guard (byte 3 `< 128`) and bounds check `chunk_len <= buf_len - pos - 6`.
  - Exact end-of-buffer framing (`pos == buf_len`, zero trailing garbage).

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid `.uef` header and chunk stream |
| `1` | Truncated header (`buf_len < 12`) |
| `2` | Bad magic (expected `"UEF File!\x00"`) |
| `3` | Bad version (`minor_ver > 15` or `major_ver != 0`) |
| `4` | Truncated chunk header (`0 < remaining < 6`) |
| `5` | Unknown `chunk_id` (not in allowlist) |
| `6` | Bit-31 overflow in LE32 `chunk_len` |
| `7` | Out-of-bounds `chunk_len` (`> remaining - 6`) |
| `8` | Chunk cap exceeded (`> 16` chunks) |
| `9` | Trailing garbage (`pos != buf_len`) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  uef_acorn_tape_pure_gs_gate.gs uef_acorn_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 uef_acorn_tape_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x55454630` (`1430603312`).
