# ty-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Astral `ty` TOML configuration (`[tool.ty]`).

- Pivoted from `pyright-toml-hdr-pure-gs/` (already present on `origin/main` along with `mypy-toml-hdr-pure-gs/`).
- Allowlisted keys (12): `python-version`, `python-platform`, `python`, `extra-paths`, `typeshed`, `include`, `exclude`, `respect-ignore-files`, `error-on-warning`, `output-format`, `watch`, `no-progress`.
- Boolean keys (4): `respect-ignore-files`, `error-on-warning`, `watch`, `no-progress`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `ty_toml_hdr_pure_gs_gate.elf` (`128650` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `TYTC` / `1415140419`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `fda1651692705def984267b0c51235d151f9a1276e884a43dd1b265d84cf07a0`.
