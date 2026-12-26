# pyupgrade-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for pyupgrade Python syntax upgrader TOML configuration (`[tool.pyupgrade]` / `pyupgrade.toml`).

- Allowlisted keys (12): `py36-plus`, `py37-plus`, `py38-plus`, `py39-plus`, `py310-plus`, `py311-plus`, `py312-plus`, `keep-percent-format`, `keep-mock`, `keep-runtime-typing`, `exit-zero-even-if-changed`, `exclude`
- Boolean keys: `py36-plus`, `py37-plus`, `py38-plus`, `py39-plus`, `py310-plus`, `py311-plus`, `py312-plus`, `keep-percent-format`, `keep-mock`, `keep-runtime-typing`, `exit-zero-even-if-changed`
- Features: optional `[tool.pyupgrade]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `PYUP` (`1348031824`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
