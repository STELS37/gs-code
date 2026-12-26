# ps2-psu-ems-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PlayStation 2 EMS `.psu` save container 512-byte root directory entry headers (`0x00..0x1FF`).

## Checks Performed
- Header & container truncation (`hdr_len >= 512`, `buf_len >= 512`)
- LE16 `mode` flag allowlist (`0x8427` directory / `0x8497` file)
- LE32 `length` bounds & bit-31 overflow guard (dir: `2..64` entries; file: `<= buf_len`)
- 8-byte `created` (`0x08..0x0F`) and `modified` (`0x18..0x1F`) timestamp validation (`sec<=59`, `min<=59`, `hour<=23`, `day 1..31`, `month 1..12`)
- LE32 `cluster` (`0x10..0x13`) & `dir_entry` (`0x14..0x17`) non-overflow check (`b3 < 128`)
- 32-byte NUL-terminated printable ASCII name (`0x40..0x5F`): rejects empty name, non-printable ASCII, trailing bytes after NUL, missing NUL terminator, and `/`, `\`, `..` path traversal

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  ps2_psu_ems_pure_gs_gate.gs ps2_psu_ems_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verification Summary
- Artifact: `ps2_psu_ems_pure_gs_gate.elf` (`18,618 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-tests: `44/44 PASS` under `env -i PATH=""`
- Output summary: `(1, 44, 44, 0, 1, 1, 1, 1347638577)` (`"PSU1"`)
- 2-run stdout SHA-256 parity: `89f5a1cac572b47aa3b182f441a5d013c71de03448c6f8416613431eefc13245`
- Helper scripts added: `0` (`.sh`/`.py`/`.mjs`/`.c`)
