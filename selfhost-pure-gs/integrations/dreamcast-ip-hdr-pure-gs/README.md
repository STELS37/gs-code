# dreamcast-ip-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Sega Dreamcast `IP.BIN` 256-byte GD-ROM boot headers (`0x00..0xFF`), distinct from `gdi-dreamcast-toc-pure-gs/`.

## Validation Rules
- Minimum length `>= 256` bytes
- Hardware ID (`0x00..0x0F`): exact `"SEGA SEGAKATANA "`
- Maker ID (`0x10..0x1F`), Device info (`0x20..0x2F`): printable ASCII (`0x20..0x7E`)
- Area symbols (`0x30..0x37`): `J`, `U`, `E`, or space
- Peripherals hex (`0x38..0x3F`): `0-9`, `A-F`, `a-f`, or space
- Product number (`0x40..0x49`), Version (`0x4A..0x4F`): printable ASCII
- Release date (`0x50..0x5F`): leading 8 bytes `YYYYMMDD` ASCII digits, remaining 8 bytes printable ASCII
- Boot filename (`0x60..0x6F`): printable ASCII
- Company name (`0x70..0x7F`): printable ASCII
- Software name (`0x80..0xFF`): printable ASCII

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dreamcast-ip-hdr-pure-gs/dreamcast_ip_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dreamcast-ip-hdr-pure-gs/dreamcast_ip_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/dreamcast-ip-hdr-pure-gs/SHA256SUMS
```

## Results
- Binary: `dreamcast_ip_hdr_pure_gs_gate.elf` (`20682` B, `sha256: 56a000ae5eeffa69862e40414405686dbf14faa1873b6c16692765add053266d`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`
- Self-test (`env -i PATH=""`): `44/44 PASS` (10 positive, 34 negative)
- 2-run stdout SHA-256 parity: `31ddfa751f8380c32293a421737c2799f7acd397f71f56233de7cc6574ef8e57`
