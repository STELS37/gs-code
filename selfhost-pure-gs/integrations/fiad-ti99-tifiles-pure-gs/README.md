# `fiad-ti99-tifiles-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for TI-99/4A `TIFILES` 128-byte FIAD headers (`0x00..0x7F`).

## Validated Rules
- Buffer length in `128..512` (rejects truncation and oversized buffers).
- Exact 8-byte signature `"\x07TIFILES"` (`0x00..0x07`).
- BE16 `total_sectors >= 1` (`0x08..0x09`).
- `flags` (`0x0A`) allowlist `0x8B` (`0x01` PROGRAM, `0x02` INTERNAL, `0x08` PROTECTED, `0x80` VARIABLE); rejects reserved bits (`0x74`) and conflicting `PROGRAM | VARIABLE`.
- `records_per_sector` (`0x0B`), `rec_len` (`0x0D`), and BE16 `level3_records` (`0x0E..0x0F`) consistency with `total_sectors` and file type:
  - `PROGRAM`: `rps == 0`, `rec_len == 0`, `level3_records == 0`.
  - `FIXED`: `rec_len >= 1`, `rps >= 1`, `rps * rec_len <= 255`, `level3_records <= total_sectors * rps`.
  - `VARIABLE`: `rec_len >= 1`, `level3_records <= total_sectors` (when `rps == 0`) or `level3_records <= total_sectors * rps` (when `rps >= 1`).
- Optional 10-byte printable ASCII filename (`0x10..0x19`): all zeros allowed; if any byte is non-zero, all 10 bytes must be printable ASCII (`32..126`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/fiad-ti99-tifiles-pure-gs/fiad_ti99_tifiles_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fiad-ti99-tifiles-pure-gs/fiad_ti99_tifiles_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/fiad-ti99-tifiles-pure-gs/fiad_ti99_tifiles_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x54494621` `"TIF!"` / `1414088225`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.
