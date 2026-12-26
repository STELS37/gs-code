# next-macho32-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for the **NeXT / Darwin Mach-O 32-bit** (`0xFEEDFACE` BE / `0xCEFAEDFE` LE) 28-byte header and load-command walk.

Note: separate from `macho-64-hdr-pure-gs/` (64-bit Mach-O).

## Checks (`44/44` built-in self-tests)
- **Header & framing (16 tests):** `buf_len >= 28`, byte range `0..255`, BE/LE magic detection, non-zero `cputype`, `filetype` in `1..11`, `ncmds` in `1..64`.
- **Command region & framing (14 tests):** `sizeofcmds` bit-31 overflow check, `28 + sizeofcmds <= buf_len`, multi-command BE/LE walks, truncation and `cmdsize < 8` rejection.
- **Alignment & sum parity (14 tests):** 4-byte `cmdsize` alignment, load-command OOB check, exact summed `cmdsize == sizeofcmds`, parsed field readout.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/next-macho32-hdr-pure-gs/next_macho32_hdr_pure_gs_gate.gs \
  next_macho32_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
```

- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: ` B`
- ELF64 SHA-256: ``
- Result magic: `0x4d434833` (`"MCH3"`)
