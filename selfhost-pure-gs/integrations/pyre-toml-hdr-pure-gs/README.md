# pyre-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Meta `Pyre` TOML configuration (`[tool.pyre]`).

- Allowlisted keys (12): `source_directories`, `search_path`, `exclude`, `ignore_all_errors`, `strict`, `taint_models_path`, `typeshed`, `site_package_search_strategy`, `binary`, `dot_pyre_directory`, `workers`, `enable_untyped_imports_errors`.
- Boolean keys (2): `strict`, `enable_untyped_imports_errors`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `pyre_toml_hdr_pure_gs_gate.elf` (`131034` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `PYRE` / `1348031045`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `8d5f9634dedec99fcf3cc3507d1c7576aa5d395488c62af5a8fc61f4aaa7c4d2`.
