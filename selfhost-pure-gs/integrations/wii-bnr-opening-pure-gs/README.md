# wii-bnr-opening-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Nintendo Wii `opening.bnr` IMET (1536-byte) metadata header and channel title slots.

## Scope
- Accepts IMET block at offset `0x00`, `0x40`, or `0x80` (verifying all leading pad bytes are zero when offset > 0).
- Validates exact 4-byte ASCII magic `"IMET"` (`0x494D4554`), BE32 `hash_size == 0x00000600`, BE32 `unk == 3`, bounded component sizes (`icon_size`, `banner_size`, `sound_size`, combined total), and `flag1`.
- Validates 10 UTF-16BE title slots (42 code units / 84 bytes each starting at `imet_off + 0x1C`), requiring at least one non-empty slot, zero padding after NUL terminator, and no lone UTF-16 surrogates.
- Verifies trailing reserved padding (`imet_off + 0x364 .. imet_off + 0x5EF`) is all zero prior to the 16-byte MD5 field (`imet_off + 0x5F0`).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`env -i PATH=""`, 2x SHA-256 build parity).
- Zero-libc static ELF64: `` bytes, SHA-256 ``, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Self-tests: `44/44 PASS` (Group 1: 16 framing/pad/magic, Group 2: 14 header fields/sizes/flag1, Group 3: 14 title/UTF-16BE/reserved-pad).
- 2-run deterministic runtime parity (`env -i PATH=""`): ``.
