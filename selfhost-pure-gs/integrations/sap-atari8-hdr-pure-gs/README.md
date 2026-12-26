# `sap-atari8-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **Atari 8-bit `.sap` (Slight Atari Player)** sound file headers and `0xFF 0xFF` binary payload boundaries.

## Validated Contract
- Exact 5-byte ASCII magic `"SAP\r\n"` (`0x53 0x41 0x50 0x0D 0x0A`).
- Strictly CRLF-terminated printable ASCII (`0x20..0x7E`) header tag lines:
  - `TYPE` (required): single character in `{'B', 'C', 'S', 'D'}`.
  - `AUTHOR`, `NAME`, `DATE` (optional): non-empty printable ASCII (length `1..64`).
  - `SONGS` (optional): decimal integer in `[1, 64]`.
  - `DEFSONG` (optional): decimal integer `< SONGS` (requires `SONGS`).
  - `FASTPLAY` (optional): decimal integer in `[1, 312]`.
  - `INIT`, `PLAYER`, `MUSIC` (optional): exact 4-digit hex address (`0000..FFFF`, case-insensitive).
- Header terminator: double-CRLF (`\r\n\r\n`) followed by `0xFF 0xFF`, or direct `0xFF 0xFF` at line start.
- Atari DOS binary load block header bounds (`start_addr <= end_addr`, no truncation/OOB).
- 44/44 self-test vectors (`22` Group A + `22` Group B), strict linear single-use `s:ints`, flat single-level `iterate(...)`, zero recursion, no bit-31 signed `i32` shifts, no `std/` changes.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sap-atari8-hdr-pure-gs/sap_atari8_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sap-atari8-hdr-pure-gs/sap_atari8_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Region summary at `s[16000..16006]`: `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x534150` (`"SAP"`).
