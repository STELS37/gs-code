# deptry-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `deptry` TOML configuration (`[tool.deptry]`).

- Allowlisted keys (12): `exclude`, `extend_exclude`, `ignore`, `ignore_notebooks`, `ignore_obsolete`, `ignore_missing`, `ignore_transitive`, `ignore_misplaced_dev`, `known_first_party`, `root`, `requirements_files`, `json_output`.
- Boolean keys (1): `ignore_notebooks`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `deptry_toml_hdr_pure_gs_gate.elf` (`142666` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `DPTR` / `1146115154`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `d87ce2e27d2fc77f95c4d89cf5fd7ac70f9c8edd714b6087ea9483c40c4699a9`.
