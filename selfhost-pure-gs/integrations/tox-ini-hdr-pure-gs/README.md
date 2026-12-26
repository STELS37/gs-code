# tox-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Python `tox` `tox.ini` INI configuration files.

## Validated Rules
- Required `[tox]` section header, plus optional `[testenv]` and `[testenv:<name>]` sections (rejects missing `[tox]`, unknown sections, empty `[testenv:]`, unclosed brackets, trailing garbage, duplicate sections including duplicate named `[testenv:<name>]`).
- Allowlisted keys: `envlist`, `skipsdist`, `isolated_build`, `minversion`, `requires`, `deps`, `commands`, `passenv`, `setenv`, `description`, `skip_install`, `usedevelop`, `basepython`, `ignore_errors`.
- Value checks: `skipsdist`/`isolated_build`/`skip_install`/`usedevelop`/`ignore_errors` (`true|false|yes|no|1|0`).
- Comments (`#`, `;`), `LF`/`CRLF` line endings (bare `CR` rejected), per-section duplicate key rejection via bitmask, control-byte rejection (`<0x20` except HT/LF/CR, and `0x7F`).

## Build & Verify
```sh
gs_driver_p3.elf --det-compile tox_ini_hdr_pure_gs_gate.gs tox_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts & Checks
- ELF64 size: `104810` bytes, SHA-256: `60e41bbad35bb0b01e9fd77d9d94bbeb2baca3dc6f839cf72b041193a7b5ca1d`
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `46/46 PASS` (`HDR=(1414486099, 1, 0, 46, 46, 46, 4, 16)`)
- 2-run parity under `env -i PATH=""`: `093246f9e87cc34fd244b00764598102705e5a710a7cbf03d8280acae09276e1`
