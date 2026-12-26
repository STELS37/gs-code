# crt-c64-cart-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Commodore 64 `.crt` cartridge** 64-byte headers and `CHIP` packet streams.

## Enforced Checks
- Framing: `buf_len >= 64`, exact 16-byte ASCII magic `"C64 CARTRIDGE   "`
- Header fields: BE32 `header_len >= 64 && <= buf_len` (no bit-31 overflow), BE16 `version` major `1`/`2`, BE16 `hw_type <= 85`, `exrom`/`game` in `{0, 1}`
- Cartridge name (32 B): printable ASCII (`32..126`), strict NUL-padding
- Flat iterative `CHIP` packet walk (cap `<= 16`): exact `"CHIP"` magic, BE32 `total_len >= 16` (no bit-31 overflow), `chip_type` in `0..2`, exact `16 + rom_size == total_len`, fits within `buf_len` with no trailing garbage

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (12 positive, 32 negative), summary magic `0x43525431` (`"CRT1"`)
