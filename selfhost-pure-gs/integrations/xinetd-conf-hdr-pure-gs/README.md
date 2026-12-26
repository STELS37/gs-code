# xinetd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Linux `/etc/xinetd.conf` configuration validator gate.

## Contract
- 12 allowlisted directives: `defaults`, `instances`, `log_type`, `log_on_success`, `log_on_failure`, `cps`, `per_source`, `enabled`, `disabled`, `only_from`, `no_access`, `includedir`
- Supports `defaults { ... }` block braces, `key = value` entries, `includedir <path>`, `#` comments, blank lines, and `LF`/`CRLF` line endings
- Rejects unknown directives, duplicate directives, nested/unbalanced/stray braces, empty values, bare `CR`, and control bytes (`< 32` except HT/LF/CR, and DEL)

## Artifacts
- `xinetd_conf_hdr_pure_gs_gate.gs` (sha256: `5b99d6733045e0fc98661ac97cc180d62df9d8cada4bdf5b1c40d966fa0735a1`)
- `xinetd_conf_hdr_pure_gs_gate.elf` (75450 bytes, sha256: `b8d48cafa1459bff3c88150b869819ec492962a675e1fb307e4d4ae22974ed79`, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile xinetd_conf_hdr_pure_gs_gate.gs xinetd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Result: `MAGIC=0x58494E44` (`XIND`), `46/46 PASS`, 2-run `env -i PATH=""` parity `538de306b7d346aa713cb9622f9f7edb00fe9f9a1d5890789a2dbd044595f6b0`
