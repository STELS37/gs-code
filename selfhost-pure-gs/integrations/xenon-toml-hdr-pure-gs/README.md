# xenon-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Xenon Python code complexity monitoring TOML configuration (`[tool.xenon]` / `xenon.toml`).

- Allowlisted keys (12): `max-absolute`, `max-modules`, `max-average`, `exclude`, `ignore`, `no-assert`, `show-complexity`, `sort`, `min`, `max`, `format`, `quiet`
- Boolean keys: `no-assert`, `show-complexity`, `quiet`
- Features: optional `[tool.xenon]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `XENO` (`1480937039`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
