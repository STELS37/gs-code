# oxlintrc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Oxlint `.oxlintrc.json` configuration files.

## Rules Verified
- Strict root JSON object (`>= 1` top-level key, balanced `{}`/`[]`, depth `<= 16`, trailing-comma rejection, raw control-byte `< 0x20` rejection).
- Allowlisted top-level keys with 7-bit duplicate key mask:
  - `$schema` (non-empty string)
  - `plugins` (array of non-empty strings)
  - `categories` (object mapping `correctness`/`suspicious`/`pedantic`/`perf`/`style`/`restriction`/`nursery` to `"off"|"warn"|"error"|"deny"|"allow"`)
  - `rules` (object)
  - `env` (object mapping keys to booleans)
  - `globals` (object)
  - `ignorePatterns` (array of non-empty strings)

## Build & Verify
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile` (`geo=8192`, `--regions 1 --scalars 0 --region-result`)
- Binary: `oxlintrc_json_cfg_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `48/48 PASS` (20 valid, 28 invalid) under `env -i PATH=""`
