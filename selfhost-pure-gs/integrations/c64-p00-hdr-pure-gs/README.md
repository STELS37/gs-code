# c64-p00-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Commodore 64 PC64 container (`.p00`/`.s00`/`.u00`/`.r00`) 26-byte headers (`0x00..0x19`).

## Scope & Checks

- **Header layout (`0x00..0x19`)**:
  - Exact 8-byte signature `"C64File\x00"` (`43 36 34 46 69 6C 65 00`).
  - 16-byte original filename (`0x08..0x17`): non-empty, printable ASCII/PETSCII `0x20..0x7E` with trailing `0x00` padding only; rejects control bytes (`0x01..0x1F`), high/DEL bytes (`0x7F..0xFF`), empty names, and non-zero bytes after padding.
  - Byte `0x18`: mandatory `0x00` NUL terminator.
  - Byte `0x19`: `record_size` (`0` for PRG/SEQ/USR, or `1..254` for REL; rejects `255`).
- **Modes**:
  - Mode `0` (header-only): requires `buf_len >= 26`.
  - Mode `1` (full PRG payload): requires `buf_len >= 28` (header + 2-byte load address / data).
- Strict byte-range check (`0..255`), buffer cap (`<= 256`), `44` self-test vectors (magic `0x50303048` `"P00H"`).

## Artifacts

- `c64_p00_hdr_pure_gs_gate.gs` — Pure-GS S1 linear `s:ints` source (`44/44` self-test vectors).
- `c64_p00_hdr_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — Integrity manifest for `README.md`, `.gs`, and `.elf`.

## Verification

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  c64_p00_hdr_pure_gs_gate.gs c64_p00_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
env -i PATH="" ./c64_p00_hdr_pure_gs_gate.elf < in.bin > out.bin
sha256sum -c SHA256SUMS
```
