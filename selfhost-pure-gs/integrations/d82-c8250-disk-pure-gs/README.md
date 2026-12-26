# d82-c8250-disk-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Commodore 8250 `.d82` double-sided 1 MB disk image geometry and CBM DOS 2.7 track-39/sector-0 header blocks.

## Scope & Checks

- **Header block (`256` bytes, track 39 / sector 0)**:
  - Exact length `256` (rejects truncation `< 256` and overflow `> 256`), strict byte range `0..255`.
  - `0x00`: `first_bam_track == 38`.
  - `0x01`: `first_bam_sector == 0`.
  - `0x02`: `dos_version == 0x43` (`'C'`).
  - `0x03`: `unused_03 == 0x00`.
  - `0x06..0x15` (16 bytes): `disk_name` (printable ASCII/PETSCII `0x20..0x7E` or `0xA0` filler).
  - `0x16..0x17`: `0xA0` filler bytes.
  - `0x18..0x19` (2 bytes): `disk_id` (printable `0x20..0x7E` or `0xA0`).
  - `0x1A`: `0xA0` filler byte.
  - `0x1B..0x1C`: `dos_type == "2C"`.
  - `0x1D..0x20`: `0xA0` filler bytes.
- **Optional full-image size check**: `0` (header-only), `1066496` bytes (`4166 * 256` standard `.d82`), or `1070662` bytes (`4166 * 257` with error map).
- `44` self-test vectors (magic `0x44383247` `"D82G"`).

## Artifacts

- `d82_c8250_disk_pure_gs_gate.gs` — Pure-GS S1 linear `s:ints` source (`44/44` self-test vectors).
- `d82_c8250_disk_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 built with `gs_driver_p3.elf --det-compile`.
- `SHA256SUMS` — Integrity manifest for `README.md`, `.gs`, and `.elf`.

## Verification

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  d82_c8250_disk_pure_gs_gate.gs d82_c8250_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
env -i PATH="" ./d82_c8250_disk_pure_gs_gate.elf < in.bin > out.bin
sha256sum -c SHA256SUMS
```
