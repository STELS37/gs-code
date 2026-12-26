# v9t9-ti99-file-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for TI-99/4A V9T9 128-byte FIAD file headers.

## Coverage
- Strict 128-byte header validation (`0x00..0x7F`):
  - `0x00..0x09`: 10-byte space-padded printable ASCII filename (`0x20..0x7E`, non-empty, no control bytes or trailing non-space after padding).
  - `0x0A..0x0B`: 2-byte reserved zeros.
  - `0x0C`: `file_status` flags (`0x01` PROGRAM, `0x02` INTERNAL, `0x08` PROTECTED, `0x80` VARIABLE); rejects unknown bits and `PROGRAM` conflicts with `INTERNAL`/`VARIABLE`.
  - `0x0E..0x0F`: BE16 `sectors_allocated` (`1..32767`, `128 + sectors * 256 <= blen`).
  - `0x11`: `rec_len` (`0` for `PROGRAM`, `>= 1` for non-`PROGRAM`).
  - `0x16..0x7F`: 106-byte reserved zero tail (strict mode).
- `44/44` self-test suite (14 positive + 30 negative).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/v9t9-ti99-file-pure-gs/v9t9_ti99_file_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/v9t9-ti99-file-pure-gs/v9t9_ti99_file_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
