# sony-psv-mcr-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Sony PlayStation 1 `.mcr`/`.mcd` 128-byte Memory Card header frames and following directory frames.

## Validation Rules
- Header frame (`0x00..0x7F`, minimum length `>= 128`):
  - Magic `"MC"` (`0x4D 0x43`) at `0x00..0x01`
  - Reserved bytes `0x02..0x7E` all `0x00`
  - XOR checksum byte `0x7F == xor(0x00..0x7E)` (`0x0E` for valid header)
- Optional directory frames (flat walk of up to 3 frames following the header):
  - `alloc_state` low byte in `{0x51, 0x52, 0x53, 0xA0, 0xA1, 0xA2, 0xA3, 0xFF}`
  - Non-negative LE32 `file_size` (bit 31 clear when `alloc_state != 0xFF`)
  - Frame XOR checksum byte `0x7F == xor(0x00..0x7E)`

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sony-psv-mcr-hdr-pure-gs/sony_psv_mcr_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sony-psv-mcr-hdr-pure-gs/sony_psv_mcr_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/sony-psv-mcr-hdr-pure-gs/SHA256SUMS
```

## Results
- Binary: `sony_psv_mcr_hdr_pure_gs_gate.elf` (`13210` B, `sha256: e218974634ced73ca4dac3cd5f463a45fa9653d03c5f250e8f715f5979fb308d`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`
- Self-test (`env -i PATH=""`): `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity: `b017acfa812df0a2f97ed3246b729a90f1d43360faa3a1a9c634626bd3341298`
