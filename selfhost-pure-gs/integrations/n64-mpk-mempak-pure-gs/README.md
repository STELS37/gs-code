# n64-mpk-mempak-pure-gs

Deterministic Pure-GS zero-libc static ELF64 validator for Nintendo 64 Controller Pak (`.mpk`) 32KB index tables and note entry headers.

## Validated Rules
1. **Image size**: exact `32768` bytes (128 pages × 256 bytes); rejects truncation, unaligned, and oversized lengths.
2. **Page-0 ID block (`0x00..0x1F`)**: 14 BE16 words (`0x00..0x1B`), BE16 additive checksum (`0x1C..0x1D`), and BE16 inverted checksum (`0x1E..0x1F`, `(0xFFF2 - sum) & 0xFFFF`).
3. **128-entry Inode table (`0..127`)**:
   - System entries `0..4`: only `0x0000` (free) or `0x0003` (reserved).
   - Data entries `5..127`: only `0x0000` (free), `0x0001` (stop/EOF), or `0x0005..0x007F` (next page).
   - Rejects `0x0002`, `0x0004`, `0x0080..0xFFFF`, reserved corruption in data pages, and data pointers in system pages.
4. **Inode chain walker**: flat bounded `iterate` (max 123 steps) rejecting cycles, dangling free pages (`0x0000`), reserved hits (`0x0003`), and OOB pointers.
5. **32-byte Note entry header (`0x00..0x1F`)**:
   - `0x00..0x03`: 4-byte `game_code` (ASCII `0-9A-Z`, or all NUL if empty).
   - `0x04..0x05`: 2-byte `company_code` (ASCII `0-9A-Za-z`, or all NUL if empty).
   - `0x06..0x07`: BE16 `start_page` (`0x0000` empty, or `5..127`).
   - `0x08`: `status` bitmask (`(status & 0xFC) == 0`; occupied notes require `0x02`).
   - `0x09`: reserved byte must be `0x00`.
   - `0x0C..0x0F`: 4-byte `ext_name` (NUL or printable ASCII `0x20..0x7E`).
   - `0x10..0x1F`: 16-byte `note_name` (NUL or printable ASCII `0x20..0x7E`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/n64-mpk-mempak-pure-gs/n64_mpk_mempak_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/n64-mpk-mempak-pure-gs/n64_mpk_mempak_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at `s[7936..7943]`: `(all_ok, passed, total=44, first_fail_1based, det=1, zero_libc=1, ver=1, magic=0x4D504B01)`.
