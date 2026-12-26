# nodemon-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Nodemon `nodemon.json` watcher configuration files.

## Rules Verified
- Strict root JSON object (`>= 1` top-level key, balanced `{}`/`[]`, depth `<= 16`, trailing-comma rejection, raw control-byte `< 0x20` rejection).
- Allowlisted top-level keys with 11-bit duplicate key mask:
  - `restartable` (non-empty string or `false`)
  - `ignore` (array of non-empty strings)
  - `verbose` (boolean)
  - `execMap` (object mapping non-empty keys to non-empty strings)
  - `events` (object mapping non-empty keys to non-empty strings)
  - `watch` (array of non-empty strings)
  - `env` (object mapping non-empty keys to strings)
  - `ext` (non-empty string)
  - `delay` (integer `0..600000`)
  - `legacyWatch` (boolean)
  - `signal` (non-empty string)

## Build & Verify
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile` (`geo=8192`, `--regions 1 --scalars 0 --region-result`)
- Binary: `nodemon_json_cfg_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `48/48 PASS` (20 valid, 28 invalid) under `env -i PATH=""`
