# ngc-gci-memcard-pure-gs

Deterministic Pure-GS zero-libc validator for Nintendo GameCube (`.gci`) 64-byte memory-card save headers.

## Constraints
- Static zero-libc ELF64 compiled via `gs_driver_p3.elf --det-compile` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- Strict linear `s:ints`, flat `iterate(...)` (no nested `iterate`, no recursion), no bit-31 signed `i32` shifts.
- Zero `.sh`, `.py`, `.mjs`, or `.c` helper/test/gate files.

## Validated Format Rules (`0x00..0x3F`)
1. `buf_len >= 64` (`<= 16777216` bounded).
2. `game_code` (`0x00..0x03`): 4-byte uppercase ASCII alphanumeric (`0-9`, `A-Z`).
3. `maker_code` (`0x04..0x05`): 2-byte ASCII alphanumeric (`0-9`, `A-Z`, `a-z`).
4. `unused_06` (`0x06`) `== 0xFF`.
5. `banner_flags` (`0x07`) in `0..3` (bits `0..1` only).
6. `filename` (`0x08..0x27`, 32 bytes): printable ASCII (`32..126`) or NUL (`0`).
7. BE32 `image_offset` (`0x2C..0x2F`): bit-31 clear.
8. `permissions` (`0x34`): only mask `0x04 | 0x08 | 0x10` allowed.
9. BE16 `first_block` (`0x36..0x37`): `0x0000` (header-only) or `>= 5`.
10. BE16 `block_count` (`0x38..0x39`): `1..2043`.
11. BE32 `comments_addr` (`0x3C..0x3F`): bit-31 clear and `< block_count * 8192`.

## Result Header (`s[7936..7943]`)
- `s[7936]`: `all_ok`
- `s[7937]`: `passed` (44)
- `s[7938]`: `total` (44)
- `s[7939]`: `first_fail_1based` (0)
- `s[7940]`: `det` (1)
- `s[7941]`: `zero_libc` (1)
- `s[7942]`: `ver` (1)
- `s[7943]`: `magic` (`0x47434901` = `1195591937`)

Per-check flags (`1`/`0`) are written to `s[7944..7987]`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ngc-gci-memcard-pure-gs/ngc_gci_memcard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ngc-gci-memcard-pure-gs/ngc_gci_memcard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
