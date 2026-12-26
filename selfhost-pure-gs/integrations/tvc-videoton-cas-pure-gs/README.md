# tvc-videoton-cas-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and security validator for Videoton TVC `.cas` cassette image 128-byte UPM headers and program headers.

## Validated Layout (128-byte UPM header)
- `0x00`: `file_type` in `{0x01, 0x11}`
- `0x01`: `copy_protect` in `{0x00, 0x01}`
- `0x02..0x03`: LE16 `blocks_in_file >= 1`
- `0x04`: `last_block_bytes` (`0..255`)
- `0x05..0x10`: 12-byte printable ASCII / NUL-padded filename
- `0x11`: `prog_type` in `{0x00, 0x01}`
- `0x12..0x13`: LE16 `prog_length >= 1` (`<= buf_len - 128` in full mode)
- `0x14`: `autorun` in `{0x00, 0xFF}`
- `0x15`: `version` in `0..15`

## Self-Test Gate
- Binary: `tvc_videoton_cas_pure_gs_gate.elf` (` B`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- Vectors: `44/44 PASS` — `(1, 44, 44, 0, 16, 14, 14, 0x54564331)`
  - Group A (16): framing, `file_type`, `copy_protect`, `blocks_in_file`
  - Group B (14): filename bytes, `prog_type`, `prog_length`
  - Group C (14): full-mode `prog_length` overflow, `autorun`, `version`, edge cases
- 2-run SHA-256 parity (`env -i PATH=""`): ``
