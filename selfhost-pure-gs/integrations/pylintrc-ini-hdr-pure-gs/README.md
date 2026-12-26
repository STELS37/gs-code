# pylintrc-ini-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python Pylint `.pylintrc` INI configuration files.

## Scope

- Allowlisted sections (12): `MAIN`, `MASTER`, `MESSAGES CONTROL`, `REPORTS`, `BASIC`, `FORMAT`, `LOGGING`, `TYPECHECK`, `VARIABLES`, `DESIGN`, `CLASSES`, `IMPORTS`
- Allowlisted keys (12): `max-line-length`, `disable`, `enable`, `fail-under`, `jobs`, `ignore`, `extension-pkg-whitelist`, `good-names`, `output-format`, `reports`, `load-plugins`, `py-version`
- Boolean validation (`true`/`false`/`True`/`False`/`yes`/`no`/`1`/`0`) for `reports`
- Integer bounds validation for `max-line-length` (`1..1000`) and `jobs` (`0..256`)
- `#` and `;` comments, `LF` and `CRLF` line endings, bare `\r` rejection
- Duplicate section rejection (global 12-bit mask) and duplicate key rejection (per-section 12-bit mask)
- Control-byte rejection (`< 0x20` except `\t`, `\n`, `\r`; plus `0x7f`)
- Built-in deterministic self-test suite: **51/51 PASS** (`FAIL_COUNT=0`)

## Build & Verification

- Driver: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile pylintrc_ini_hdr_pure_gs_gate.gs pylintrc_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `pylintrc_ini_hdr_pure_gs_gate.elf` (`96634` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`)
- SHA-256: `a7aeca23f5fac8e485d2b4f0dc8136613bc85ec18ad9803d637aeeaf51bfbc20`
- 2-run `env -i PATH=""` parity SHA-256: `0fa25fad0d39071a4d466a51a49d074a9123d33992f146165f3942ad7fc14bc0`
- Output header (`inp[0..7]`): `(1347898450, 1, 0, 51, 51, 51, 4, 16)`
