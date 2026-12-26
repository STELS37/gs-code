# pytest-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Python pytest `pytest.ini` (`[pytest]`) INI configuration files.

## Validated Rules
- Required `[pytest]` section header (rejects missing section, wrong section name, unclosed brackets, trailing garbage, duplicate `[pytest]`).
- Allowlisted keys: `minversion`, `addopts`, `testpaths`, `python_files`, `python_classes`, `python_functions`, `markers`, `filterwarnings`, `norecursedirs`, `xfail_strict`, `log_cli`, `log_cli_level`, `asyncio_mode`, `timeout`.
- Value checks: `xfail_strict`/`log_cli` (`true|false|yes|no|1|0`), `log_cli_level` (`DEBUG|INFO|WARNING|WARN|ERROR|CRITICAL|NOTSET`, upper/lower), `asyncio_mode` (`strict|auto`), `timeout` (`1..86400`).
- Comments (`#`, `;`), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate key rejection via bitmask, control-byte rejection (`<0x20` except HT/LF/CR, and `0x7F`).

## Build & Verify
```sh
gs_driver_p3.elf --det-compile pytest_ini_hdr_pure_gs_gate.gs pytest_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts & Checks
- ELF64 size: `93930` bytes, SHA-256: `20e20c20280bdc57e9ab0d298641f4f28d9f8b2cfae07a1f1ba8da2d21ba52dd`
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `46/46 PASS` (`HDR=(1347703636, 1, 0, 46, 46, 46, 4, 16)`)
- 2-run parity under `env -i PATH=""`: `46e1e9b81dafb7195df4f6a0af20fd5cc5b83ee5846e87c25db8577b9e92ff55`
