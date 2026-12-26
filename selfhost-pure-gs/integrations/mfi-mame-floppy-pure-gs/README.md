# mfi-mame-floppy-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **MAME Floppy Image (`.mfi`)** headers and 16-byte track descriptor tables.

## Checks Enforced

- 28-byte header (`0x00..0x1B`, little-endian):
  - Exact 16-byte ASCII signature `"MAMEFLOPPYIMAGE\x00"`.
  - `cyl_field` (LE32): `cylinders` in `1..84` (low 16 bits), `b18 == 0`, resolution byte `b19` in `{0, 64}` (bit-31 clear).
  - `heads` (LE32): `1..2` (`b23 < 128`).
  - `form_factor` (LE32): allowlist `0..6` (`b27 < 128`).
- Bounded flat walk of `min(cylinders * heads, 16)` 16-byte track descriptors starting at offset `28`:
  - `offset`, `compressed_size`, `uncompressed_size`, `write_splice` all have high bit clear (`b3 < 128`).
  - Empty slot (`offset == 0 && compressed_size == 0`) requires `uncompressed_size == 0`.
  - Non-zero slot requires `offset >= table_end`, `compressed_size >= 1`, `offset + compressed_size <= buf_len` (overflow-safe subtraction), and `uncompressed_size >= compressed_size`.
- Anti-bomb buffer cap: `buf_len <= 4096`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mfi-mame-floppy-pure-gs/mfi_mame_floppy_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mfi-mame-floppy-pure-gs/mfi_mame_floppy_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/mfi-mame-floppy-pure-gs/mfi_mame_floppy_pure_gs_gate.elf > out.bin
```

- Binary: `mfi_mame_floppy_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x4D464921` / `1296451873`, `all_ok=1`)
