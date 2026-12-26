# psx-memcard-mcd-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for PlayStation 1 `.mcd`/`.mcr` Memory Card headers (128-byte `"MC"` frame) and 15 directory-slot frames (2048-byte header+directory slice / 131072-byte full card size).

## Scope & Validation Rules

Two flat, non-nested `iterate(...)` passes validate the 2048-byte header + directory region:

- **Header frame (`0x00..0x7F`)**: `"MC"` magic at `0x00..0x01`, zero padding across `0x02..0x7E`, and XOR checksum byte at `0x7F` over `0x00..0x7E`.
- **15 Directory frames (`0x80..0x7FF`, 128 bytes each)**:
  - `alloc_state` LE32 in `{0x51, 0x52, 0x53, 0xA0, 0xA1, 0xA2, 0xA3, 0xFFFFFFFF}`.
  - For used slots (`0x51`, `0x52`, `0x53`): LE32 `file_size <= 122880` and `file_size % 8192 == 0`; LE16 `next_block` in `0..14` or `0xFFFF`.
  - 20-byte ASCII/NUL filename (`0x0A..0x1D`): byte must be `0x00` or printable ASCII `0x20..0x7E`.
  - XOR checksum byte at `0x7F` over `0x00..0x7E`.
- Supports both `2048`-byte slice mode and `131072`-byte full-card declared size; rejects truncation, invalid declared size, bad `"MC"` magic, non-zero header padding, bad header/directory XOR checksum, invalid `alloc_state`, non-multiple-of-8192 / oversized / bit-31 `file_size`, invalid `next_block`, and invalid filename bytes.

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf`
- Flags: `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output ELF: `psx_memcard_mcd_pure_gs_gate.elf` (18,058 bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF SHA-256: `7f2a6d562498786e58b34646c128d964ba72df0b311383670cf40d922bba6cfd`
- Self-test: `44/44 PASS`, summary `(1, 44, 44, 0, 1, 1, 1, 1296253993)` (`"MCD1"`)
- 2-run output SHA-256 parity under `env -i PATH=""`: `dff169bc9e2d5107ddd57d8b138873fdf0320aa7531ced3ee9a48b449e882176`
- Pure-GS constraints: strictly linear `s:ints`, zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c` helper scripts.
