# xbe-xbox-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Original Xbox (`.xbe`) 376-byte executable image header.

## Checks
- Exact 4-byte ASCII magic `"XBEH"` (`0x58 0x42 0x45 0x48`) and minimum header length (`>= 376` bytes).
- 256-byte signature slot (`0x004..0x103`).
- `base_addr` (`0x104`): non-zero, 4 KiB aligned, bit-31 clear.
- `size_of_headers` (`0x108`): `>= 376`, `<= size_of_image`, bit-31 clear.
- `size_of_image` (`0x10C`): `>= size_of_headers`, bit-31 clear.
- `size_of_image_header` (`0x110`): `>= 376`, `<= size_of_headers`, bit-31 clear.
- `num_sections` (`0x11C`): `1..64`, bit-31 clear.
- `init_flags` (`0x124`): bit-31 clear.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  xbe_xbox_hdr_pure_gs_gate.gs xbe_xbox_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
