# nyc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Istanbul/nyc `.nycrc.json` coverage configuration files.

## Rules Verified
- Strict root JSON object (`>= 1` top-level key, balanced `{}`/`[]`, depth `<= 16`, trailing-comma rejection, raw control-byte `< 0x20` rejection).
- Allowlisted top-level keys with 13-bit duplicate key mask:
  - `all`, `check-coverage` (booleans)
  - `branches`, `lines`, `functions`, `statements` (integers `0..100`)
  - `include`, `exclude`, `extension` (arrays of non-empty strings)
  - `reporter` (non-empty string or array of non-empty strings)
  - `report-dir`, `temp-dir` (non-empty strings)
  - `watermarks` (object mapping metric names to integer arrays `0..100`)

## Build & Verify
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile` (`geo=8192`, `--regions 1 --scalars 0 --region-result`)
- Binary: `nyc_json_cfg_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `48/48 PASS` (20 valid, 28 invalid) under `env -i PATH=""`
