# pce-pcengine-rom-pure-gs

Deterministic Pure-GS zero-libc validator for NEC PC Engine / TurboGrafx-16 (`.pce`) optional 512-byte copier headers and HuC6280 ROM vector tables.

## Constraints
- Static zero-libc ELF64 compiled via `gs_driver_p3.elf --det-compile` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- Strict linear `s:ints`, flat `iterate(...)` (no nested `iterate`, no recursion), no bit-31 signed `i32` shifts.
- Zero `.sh`, `.py`, `.mjs`, or `.c` helper/test/gate files.

## Validated Format Rules
1. `buf_len` in `1..2097664` (`256 * 8192 + 512`, no bit-31 overflow).
2. Alignment: `buf_len % 8192 == 0` (headerless) or `buf_len % 8192 == 512` (512-byte copier header).
3. ROM body size `>= 32768` bytes and a multiple of `8192`.
4. When a 512-byte copier header is present (`s[0..511]`):
   - LE16 `bank_count_8k` (`s[0..1]`) in `1..256` and equal to `rom_len / 8192`.
   - `rom_type` (`s[2]`): reserved upper bits `0xF0` must be `0`.
   - Strict zeroed padding across `s[3..511]` (509 bytes).
5. Final 10-byte HuC6280 vector table (`s[512..521]`: `IRQ2`, `IRQ1`, `TIMER`, `NMI`, `RESET` LE16):
   - `RESET` must fall within `0x8000..0xFFF5` (`32768..65525`).

## Result Header (`s[7936..7943]`)
- `s[7936]`: `all_ok`
- `s[7937]`: `passed` (46)
- `s[7938]`: `total` (46)
- `s[7939]`: `first_fail_1based` (0)
- `s[7940]`: `det` (1)
- `s[7941]`: `zero_libc` (1)
- `s[7942]`: `ver` (1)
- `s[7943]`: `magic` (`0x50434501` = `1346585857`)

Per-check flags (`1`/`0`) are written to `s[7944..7989]`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pce-pcengine-rom-pure-gs/pce_pcengine_rom_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pce-pcengine-rom-pure-gs/pce_pcengine_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
