# dicom-part10-hdr-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for DICOM Part 10 128-byte preamble, `"DICM"` magic (`0x80..0x83`), and explicit-VR File Meta group `0x0002` element stream.

## Checks

- Minimum length `132` bytes (`0x00..0x7F` preamble + `0x80..0x83` `"DICM"`).
- Flat iterative walk of explicit-VR File Meta group `0x0002` elements:
  - LE16 `group == 0x0002`.
  - Short 16-bit length VRs: `UL`, `UI`, `SH`, `AE`, `CS`, `US`, `PN`, `LO`.
  - Long 32-bit length VRs: `OB`, `OW`, `UN`, `UT`, `SQ` (requires 2 zero reserved bytes `0x00 0x00` and rejects high-word overflow).
  - Exact value fit within `buf_len`.

## Build & Self-Test

```sh
DRV=selfhost-pure-gs/bin/gs_driver_p3.elf
DIR=selfhost-pure-gs/integrations/dicom-part10-hdr-pure-gs
"$DRV" --det-compile "$DIR/dicom_part10_hdr_pure_gs_gate.gs" "$DIR/dicom_part10_hdr_pure_gs_gate.elf" --geo 16384,0,0 --region-result
```

Runtime expects `<Q` header (`16384`) followed by `16384 * 4` zero bytes on stdin under `env -i PATH=""`. Summary slots at `s[16000..16006]` report `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x444943` (`"DIC"`).
