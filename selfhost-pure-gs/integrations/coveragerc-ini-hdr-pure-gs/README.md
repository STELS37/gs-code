# coveragerc-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Python `coverage.py` `.coveragerc` INI configuration files.

## Validated Rules
- Allowlisted sections: `run`, `report`, `html`, `xml`, `json`, `paths` (at least one required; rejects unknown sections, unclosed brackets, trailing garbage, duplicate sections).
- Allowlisted keys: `source`, `omit`, `include`, `branch`, `parallel`, `concurrency`, `data_file`, `fail_under`, `show_missing`, `skip_covered`, `exclude_lines`, `directory`, `output`.
- Value checks: `branch`/`parallel`/`show_missing`/`skip_covered` (`true|false|yes|no|1|0`), `concurrency` (`thread|multiprocessing|greenlet|eventlet|gevent`), `fail_under` (`0..100`).
- Comments (`#`, `;`), `LF`/`CRLF` line endings (bare `CR` rejected), per-section duplicate key rejection via bitmask, control-byte rejection (`<0x20` except HT/LF/CR, and `0x7F`).

## Build & Verify
```sh
gs_driver_p3.elf --det-compile coveragerc_ini_hdr_pure_gs_gate.gs coveragerc_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts & Checks
- ELF64 size: `92362` bytes, SHA-256: `747c2debc4eb049b6467d9bfedd621a0938170bcc50708757559dc6cc72a8749`
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `46/46 PASS` (`HDR=(1129272914, 1, 0, 46, 46, 46, 4, 16)`)
- 2-run parity under `env -i PATH=""`: `2fae90cd68be720deb3a754927994fca2c565a6b9645b80159b97f5376e24df5`
