# mzf-sharp-mz-pure-gs

Deterministic Pure-GS zero-libc validator for Sharp MZ-700/800 (`.mzf`/`.mzt`) 128-byte cassette tape headers.

## Constraints
- Static zero-libc ELF64 compiled via `gs_driver_p3.elf --det-compile` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- Strict linear `s:ints`, flat `iterate(...)` (no nested `iterate`, no recursion), no bit-31 signed `i32` shifts.
- Zero `.sh`, `.py`, `.mjs`, or `.c` helper/test/gate files.

## Validated Format Rules (`0x00..0x7F`)
1. `buf_len >= 128` (`<= 65536` bounded).
2. `file_type` (`0x00`) in `{0x01, 0x02, 0x03, 0x04, 0x05}` (machine code, MZ-80 BASIC, data, MZ-700 data, S-BASIC).
3. 17-byte filename (`0x01..0x11`): printable ASCII (`32..126`), required `0x0D` (CR) terminator, remaining bytes padded only with `0x0D` or `0x00`.
4. LE16 `file_size` (`0x12..0x13`): `>= 1` and `128 + file_size <= buf_len`.
5. LE16 `load_addr` (`0x14..0x15`): no 16-bit wraparound (`file_size <= 65536 - load_addr`).
6. LE16 `exec_addr` (`0x16..0x17`): for `file_type == 0x01`, `load_addr <= exec_addr <= load_addr + file_size - 1`.

## Result Header (`s[7936..7943]`)
- `s[7936]`: `all_ok`
- `s[7937]`: `passed` (44)
- `s[7938]`: `total` (44)
- `s[7939]`: `first_fail_1based` (0)
- `s[7940]`: `det` (1)
- `s[7941]`: `zero_libc` (1)
- `s[7942]`: `ver` (1)
- `s[7943]`: `magic` (`0x4D5A4601` = `1297761793`)

Per-check flags (`1`/`0`) are written to `s[7944..7987]`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mzf-sharp-mz-pure-gs/mzf_sharp_mz_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mzf-sharp-mz-pure-gs/mzf_sharp_mz_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
