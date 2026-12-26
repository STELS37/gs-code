# intv-intellivision-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Mattel Intellivision `.rom` (Intellicart / Cuttle Cart 3) headers and segment descriptor tables.

## Coverage
- 5-byte header validation:
  - `0x00`: magic (`0xA8` Intellicart or `0x61` CC3)
  - `0x01`: `inverted_magic` (`magic ^ 0xFF`)
  - `0x02`: `segment_count` (`1..32`)
  - `0x03`: `rom_adj` (`0..255`)
  - `0x04`: header checksum (`(b0 + b1 + b2 + b3) % 256`)
- Flat single-`iterate` segment descriptor walk (`{start_256, end_256}` in `0x00..0xFF`, `start_256 <= end_256`), verifying exact payload size `(end - start + 1) * 512` bytes (`256 * 2`) and trailing 2-byte CRC-16 slot.
- `44/44` self-test suite (14 positive + 30 negative).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/intv-intellivision-hdr-pure-gs/intv_intellivision_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/intv-intellivision-hdr-pure-gs/intv_intellivision_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
