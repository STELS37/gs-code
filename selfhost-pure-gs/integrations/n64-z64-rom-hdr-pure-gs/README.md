# n64-z64-rom-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Nintendo 64 (`.z64` / `.v64` / `.n64`) 64-byte ROM headers, endianness normalization, entry point bounds, title ASCII, and region codes.

## Specification
- Header (`0x00..0x3F`, 64 bytes):
  - Detects PI_BSB_DOM1 magic: `80 37 12 40` (`.z64` BE, `fmt=1`), `37 80 40 12` (`.v64` byte-swapped, `fmt=2`), `40 12 37 80` (`.n64` LE, `fmt=3`).
  - Normalizes byte reads according to detected format (`off`, `off ^ 1`, `off ^ 3`).
  - Rejects `clock_rate` with bit-31 set (`>= 0x80000000`), `entry_point` outside `0x80000000..0x807FFFFF`, non-printable ASCII in 20-byte `title` (`0x20..0x33`) or 4-byte `game_code` (`0x3B..0x3E`), and region byte outside `{E, J, P, D, F, I, S, U, X, Y, A}`.

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  n64_z64_rom_hdr_pure_gs_gate.gs \
  n64_z64_rom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`21` valid, `23` fail-closed negative).
- `op!=99`: validates raw 64-byte N64 header at word offset `64` with `buf_len` at word `1`.
- Output: `[0]=MAGIC (1312175176 / "N64H")`, `[1]=OK`, `[2]=ERR`, `[3]=VAL (fmt / pass)`, `[4]=TOTAL`.
