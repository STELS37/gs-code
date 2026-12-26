# monit-rc-cfg-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Monit `monitrc` process and service monitoring configurations.

## Scope

Single-pass printable ASCII (`LF` / `CRLF`) validator supporting `#` comments, blank lines, and quoted `"..."` command strings:

- `set daemon <N>` (`1..86400`)
- `set logfile <path>` and `set pidfile <path>` (absolute paths `[A-Za-z0-9_./-]+`)
- `check process <name> with pidfile <path>` (`name` in `[A-Za-z0-9_.-]+`, absolute path)
- `check host <name> with address <host>` (`name` and `host` in `[A-Za-z0-9_.-]+`)
- `check system <name>` (`name` in `[A-Za-z0-9_.-]+`)
- `start program = "<cmd>"` and `stop program = "<cmd>"` (requires an active `check` block and non-empty quoted command)
- Rejects empty/oversized inputs (`err=1`), control/DEL/bare-CR bytes (`err=2`), unknown directives (`err=3`), invalid `set`/`check`/`program` arguments (`err=4..10`), and unclosed quotes or extra tokens (`err=11`).

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile monit_rc_cfg_hdr_pure_gs_gate.gs monit_rc_cfg_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Output: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic (`DET=true`)
- Binary size: `23,626` bytes
- Self-test vectors: `44/44 PASS` (`20` positive + `24` negative), magic `5066574` (`0x4d4f4e`) in `vals[16006]`
- 2-run `env -i PATH=""` stdout parity (`65,536` bytes): `9e130537260868e9f74119ea9f8789d99166fda1e0713b8349c6b2c3ff791601`
