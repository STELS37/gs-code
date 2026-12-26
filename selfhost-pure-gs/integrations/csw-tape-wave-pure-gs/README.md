# csw-tape-wave-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for CSW v1/v2 Compressed Square Wave tape image headers (32B / 52B).

## Validated Layout
- Common `0x00..0x18`: 22-byte ASCII `"Compressed Square Wave"`, terminator `0x1A`, `major` in `{1, 2}`, `minor <= 9`
- v1 (`32B`, `0x00..0x1F`): LE16 `sample_rate >= 1000`, `compression == 1` (RLE), `flags <= 1`, 3 zero reserved bytes
- v2 (`52B`, `0x00..0x33`): LE32 `sample_rate >= 1000` (no bit-31), LE32 `total_pulses >= 1` (no bit-31), `compression` in `{1, 2}`, `flags <= 1`, `hdr_ext_len` (`buf_len >= 52 + hdr_ext_len`), 16-byte printable ASCII encoding app string

## Self-Test Gate
- Binary: `csw_tape_wave_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x43535731)`
  - Group A (16): framing, signature, terminator, major/minor version
  - Group B (14): v1 `sample_rate`, `compression`, `flags`, reserved zeros
  - Group C (14): v2 `sample_rate`, `total_pulses`, `compression`, `flags`, `hdr_ext_len`, app string, bit-31
- 2-run SHA-256 parity (`env -i PATH=""`): ``
