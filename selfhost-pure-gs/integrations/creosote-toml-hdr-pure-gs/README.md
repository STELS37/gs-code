# creosote-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `creosote` TOML configuration (`[tool.creosote]`).

- Allowlisted keys (12): `venvs`, `paths`, `deps-file`, `sections`, `exclude-deps`, `block-deps`, `default`, `format`, `features`, `no-color`, `verbose`, `quiet`.
- Boolean keys (4): `default`, `no-color`, `verbose`, `quiet`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `creosote_toml_hdr_pure_gs_gate.elf` (`133658` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `CREO` / `1129465167`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `e3ad50880f45256e5dc86154e79c9669ca468a1ee3e2a13a1cc8e7a885ca775f`.
