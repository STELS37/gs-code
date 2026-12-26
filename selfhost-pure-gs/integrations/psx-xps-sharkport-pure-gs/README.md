# psx-xps-sharkport-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PlayStation 2 X-Port / SharkPort `.xps` container `"SharkPortSave"` headers and length-prefixed ASCII metadata strings.

## Checks Performed
- Fixed header truncation (`buf_len >= 21`) and string/payload length prefix bounds
- LE32 `magic_len == 13` with bit-31 overflow guard
- Exact 13-byte ASCII magic `"SharkPortSave"`
- LE32 `unknown_flag` parsing
- Three length-prefixed printable ASCII (`0x20..0x7E`) metadata strings with strict `buf_len` bounds and bit-31 overflow guards:
  - `game_title` (`<= 128` bytes)
  - `save_date` (`<= 64` bytes)
  - `notes` (`<= 256` bytes)
- LE32 `payload_len` bit-31 overflow guard and OOB check (`pos + 4 + payload_len <= buf_len`)

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  psx_xps_sharkport_pure_gs_gate.gs psx_xps_sharkport_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verification Summary
- Artifact: `psx_xps_sharkport_pure_gs_gate.elf` (`21,642 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-tests: `44/44 PASS` under `env -i PATH=""`
- Output summary: `(1, 44, 44, 0, 1, 1, 1, 1481659185)` (`"XPS1"`)
- 2-run stdout SHA-256 parity: `db76727f06fc0ea5859fcb760e833cd477edbde8a859fc944e743ee7601864ac`
- Helper scripts added: `0` (`.sh`/`.py`/`.mjs`/`.c`)
