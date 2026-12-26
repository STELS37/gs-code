# bandit-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Python Bandit `.bandit` (`[bandit]`) INI configuration files.

## Validated Rules
- Required `[bandit]` section header (rejects missing section, wrong section name, unclosed brackets, trailing garbage, duplicate `[bandit]`).
- Allowlisted keys: `targets`, `exclude`, `skips`, `tests`, `assert_used`, `hardcoded_tmp_directory`, `try_except_pass`, `try_except_continue`, `shell_injection`, `profile`, `recursive`, `aggregate`, `number`.
- Value checks: `recursive` (`true|false|yes|no|1|0`), `aggregate` (`file|vuln`), `number` (`1..100`), `skips`/`tests` (comma-separated Bandit IDs `B<digits>`).
- Comments (`#`, `;`), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate key rejection via bitmask, control-byte rejection (`<0x20` except HT/LF/CR, and `0x7F`).

## Build & Verify
```sh
gs_driver_p3.elf --det-compile bandit_ini_hdr_pure_gs_gate.gs bandit_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts & Checks
- ELF64 size: `89882` bytes, SHA-256: `d84e382c08c1bdd34d5be65ccaa3125e273acea858a84e1b200bae7efe4a6c0a`
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `46/46 PASS` (`HDR=(1112425556, 1, 0, 46, 46, 46, 4, 16)`)
- 2-run parity under `env -i PATH=""`: `7fc31067445a3901fd0bdc19c2702a5ec2fabd12393dc8ab983b4d41fe8bd373`
