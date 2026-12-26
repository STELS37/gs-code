# refurb-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `refurb` TOML configuration (`[tool.refurb]`).

- Pivoted from `autoflake-toml-hdr-pure-gs/` (already present on `origin/main` along with `eradicate-toml-hdr-pure-gs/` and `pyupgrade-toml-hdr-pure-gs/`).
- Allowlisted keys (12): `enable_all`, `ignore`, `enable`, `load`, `disable`, `quiet`, `explain`, `sort_by`, `python_version`, `mypy_args`, `generate_dot_file`, `no_mypy`.
- Boolean keys (5): `enable_all`, `quiet`, `explain`, `generate_dot_file`, `no_mypy`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `refurb_toml_hdr_pure_gs_gate.elf` (`131642` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `RFBR` / `1380336210`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `a5bca51f2babecf36d043fe6d25b9e0d1cf48000e7b078c021bc061709027370`.
