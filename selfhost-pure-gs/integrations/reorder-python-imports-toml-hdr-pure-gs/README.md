# reorder-python-imports-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `reorder-python-imports` TOML configuration (`[tool.reorder-python-imports]`).

- Allowlisted keys (12): `py36-plus`, `py37-plus`, `py38-plus`, `py39-plus`, `py310-plus`, `py311-plus`, `py312-plus`, `application-directories`, `unseparate`, `add-import`, `remove-import`, `replace-import`.
- Boolean keys (7): `py36-plus`..`py312-plus`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `reorder_python_imports_toml_hdr_pure_gs_gate.elf` (`164730` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `RPIT` / `1380993364`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `ce06d7c6f031fd7f1ad7b078141230ea9500c31e147edc83541df11e33690fbe`.
