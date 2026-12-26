# pydoclint-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `pydoclint` TOML configuration (`[tool.pydoclint]`).

- Allowlisted keys (12): `style`, `arg-type-hints-in-docstring`, `arg-type-hints-in-signature`, `check-arg-defaults`, `check-return-types`, `check-yield-types`, `check-class-attributes`, `allow-init-docstring`, `skip-checking-raises`, `skip-checking-short-docstrings`, `quiet`, `baseline`.
- Boolean keys (10): `arg-type-hints-in-docstring`, `arg-type-hints-in-signature`, `check-arg-defaults`, `check-return-types`, `check-yield-types`, `check-class-attributes`, `allow-init-docstring`, `skip-checking-raises`, `skip-checking-short-docstrings`, `quiet`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `pydoclint_toml_hdr_pure_gs_gate.elf` (`144570` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `PYDL` / `1348027468`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `8fbdae6964beb471c70fbc0a4986b65efa14f509bf744e703e7dc25ed023c0de`.
