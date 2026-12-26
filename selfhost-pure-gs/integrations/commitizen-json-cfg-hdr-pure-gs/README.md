# commitizen-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Commitizen `.cz.json` / `.czrc` configuration files.

## Rules Verified
- Strict root JSON object (`>= 1` top-level key, balanced `{}`/`[]`, depth `<= 16`, trailing-comma rejection, raw control-byte `< 0x20` rejection).
- Allowlisted top-level keys with 11-bit duplicate key mask:
  - `path`, `defaultType` (non-empty strings)
  - `defaultScope`, `defaultSubject`, `defaultBody`, `defaultIssues` (strings)
  - `maxHeaderWidth`, `maxLineWidth` (integers `1..500`)
  - `disableScopeLowerCase`, `disableSubjectLowerCase` (booleans)
  - `types` (object)

## Build & Verify
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile` (`geo=8192`, `--regions 1 --scalars 0 --region-result`)
- Binary: `commitizen_json_cfg_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `48/48 PASS` (20 valid, 28 invalid) under `env -i PATH=""`
