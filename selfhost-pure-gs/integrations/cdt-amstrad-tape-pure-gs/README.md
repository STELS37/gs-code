# cdt-amstrad-tape-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Amstrad CPC `.cdt` (TZX-variant `ZXTape!`) cassette tape 10-byte headers and block framing.

## Checks
- 10-byte header (`0x00..0x09`): exact 7-byte ASCII magic `"ZXTape!"`, terminator `0x1A`, `major_ver == 1`, `minor_ver` (`0..20`).
- Flat iterative walk of `1..16` blocks: `0x10` (standard speed), `0x11` (turbo speed), `0x12` (pure tone), `0x13` (pulse sequence), `0x20` (pause), `0x30` (text description), `0x32` (archive info), `0x35` (custom info, bit-31 clear).
- Rejects unknown block IDs, truncation, OOB block lengths, and trailing garbage (`pos == buf_len`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  cdt_amstrad_tape_pure_gs_gate.gs cdt_amstrad_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
