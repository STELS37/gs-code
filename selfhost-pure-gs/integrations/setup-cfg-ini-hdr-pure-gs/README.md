# setup-cfg-ini-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python packaging `setup.cfg` INI configuration files.

## Scope

- Allowlisted sections: `metadata`, `options`, `options.packages.find`, `options.extras_require`, `options.entry_points`, `bdist_wheel`
- Allowlisted keys: `name`, `version`, `description`, `license`, `python_requires`, `install_requires`, `packages`, `zip_safe`, `include_package_data`, `universal`
- Boolean validation (`true`/`false`/`True`/`False`/`yes`/`no`/`1`/`0`) for `zip_safe`, `include_package_data`, `universal`
- `#` and `;` comments, `LF` and `CRLF` line endings, bare `\r` rejection
- Duplicate section rejection (global 6-bit mask) and duplicate key rejection (per-section 10-bit mask)
- Control-byte rejection (`< 0x20` except `\t`, `\n`, `\r`; plus `0x7f`)
- Built-in deterministic self-test suite: **48/48 PASS** (`FAIL_COUNT=0`)

## Build & Verification

- Driver: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile setup_cfg_ini_hdr_pure_gs_gate.gs setup_cfg_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `setup_cfg_ini_hdr_pure_gs_gate.elf` (`97770` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`)
- SHA-256: `3ddfd3f5957e90060871e2cddbd629928c21266042b1b67938386ed8b41423a0`
- 2-run `env -i PATH=""` parity SHA-256: `703f062bb39c3a2339e996d18fd1aedbfc8d1e0e73b1223463020bc60e23addf`
- Output header (`inp[0..7]`): `(1397049159, 1, 0, 48, 48, 48, 4, 16)`
