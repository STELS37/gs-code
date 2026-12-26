# dos-com-pif-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for **Microsoft DOS/Windows `.PIF`** 367-byte Program Information File base headers and optional `"MICROSOFT PIFEX\0"` extension block headers.

## Scope & Error Codes

Base header (`0x00..0x16E`, 367 bytes):
- `0x00`: `reserved_0 == 0x00`
- `0x01`: `checksum`
- `0x02..0x1F` (30 B): space/NUL-padded printable ASCII `title`
- `0x20..0x21`: LE16 `max_mem <= 640`
- `0x22..0x23`: LE16 `min_mem <= max_mem`
- `0x24..0x62` (63 B): printable ASCII/NUL `prog_filename`
- `0x63`: `ms_flags`, `0x64`: `default_drive`
- `0x65..0xA4` (64 B): printable ASCII/NUL `startup_dir`
- `0xA5..0xE4` (64 B): printable ASCII/NUL `cmd_params`
- Optional extension header at `0x16F..0x17E` (when `buf_len > 367`): exact `"MICROSOFT PIFEX\0"`

| Code | Meaning |
| --- | --- |
| `0` | Valid `.PIF` header |
| `1` | Truncated base header (`buf_len < 367`) |
| `2` | Non-zero `reserved_0` |
| `3` | `max_mem > 640` |
| `4` | `min_mem > max_mem` |
| `5` | Non-printable or non-contiguous `title` |
| `6` | Non-printable or non-contiguous `prog_filename` |
| `7` | Non-printable or non-contiguous `startup_dir` |
| `8` | Non-printable or non-contiguous `cmd_params` |
| `9` | Truncated extension header (`367 < buf_len < 383`) |
| `10` | Bad extension signature (expected `"MICROSOFT PIFEX\0"`) |

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dos-com-pif-hdr-pure-gs/dos_com_pif_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dos-com-pif-hdr-pure-gs/dos_com_pif_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + b"\x00" * 32768` under `env -i PATH=""`.
Output summary at `s[0..4]`: `(0x50494647, 44, 0, 44, 1)` (`"PIFG"`).
