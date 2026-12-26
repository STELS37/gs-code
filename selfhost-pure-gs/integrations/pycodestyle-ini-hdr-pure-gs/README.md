# pycodestyle-ini-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python `pycodestyle` / `pep8` INI configuration files.

## Scope

- Allowlisted sections (2): `pycodestyle`, `pep8`
- Allowlisted keys (12): `count`, `exclude`, `filename`, `hang-closing`, `ignore`, `indent-size`, `max-doc-length`, `max-line-length`, `quiet`, `select`, `show-pep8`, `show-source`
- Boolean validation (`true`/`false`/`True`/`False`/`yes`/`no`/`1`/`0`) for `count`, `hang-closing`, `quiet`, `show-pep8`, `show-source`
- Integer bounds validation for `indent-size` (`1..16`), `max-doc-length` (`1..1000`), and `max-line-length` (`1..1000`)
- `#` and `;` comments, `LF` and `CRLF` line endings, bare `\r` rejection
- Duplicate section rejection (global 2-bit mask) and duplicate key rejection (per-section 12-bit mask)
- Control-byte rejection (`< 0x20` except `\t`, `\n`, `\r`; plus `0x7f`)
- Built-in deterministic self-test suite: **52/52 PASS** (`FAIL_COUNT=0`)

## Build & Verification

- Driver: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile pycodestyle_ini_hdr_pure_gs_gate.gs pycodestyle_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `pycodestyle_ini_hdr_pure_gs_gate.elf` (`103626` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`)
- SHA-256: `f0eb88a3add6e74d299d82a3c622b0324a3f72e2817ca108b8228e89090b9e79`
- 2-run `env -i PATH=""` parity SHA-256: `1fa4d59986cb2e4ff1a9b0cf5954df6f8601a0aecf9d332318d295bffdb265dd`
- Output header (`inp[0..7]`): `(1346589523, 1, 0, 52, 52, 52, 4, 16)`
