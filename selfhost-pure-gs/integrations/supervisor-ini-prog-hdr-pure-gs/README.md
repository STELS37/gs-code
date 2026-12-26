# supervisor-ini-prog-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Supervisor `supervisord.conf` INI configurations.

## Scope

Single-pass printable ASCII (`LF` / `CRLF`) validator supporting blank lines and `;` / `#` comments:

- Requires at least one `[program:<name>]` section (`[A-Za-z0-9_.-]+`) with non-empty `command=`.
- Allows optional `[supervisord]` section.
- Rejects directives before the first section (`err=3`), unknown or malformed section headers (`err=4`), and duplicate `[program:<name>]` names (`err=5`).
- Validates `autostart` in `{true, false}` (`err=6`), `autorestart` in `{true, false, unexpected}` (`err=7`), `numprocs` in `1..128` (`err=8`), `priority` in `0..999` (`err=9`), `startsecs` in `0..3600` and `stopwaitsecs` in `1..3600` (`err=10`), and `user` matching `[a-z_][a-z0-9_-]*` (`err=11`).
- Rejects empty files (`err=1`), control/DEL/bare-CR bytes (`err=2`), empty `command=` or missing `=` (`err=11`), and missing `[program:<name>]` or missing `command=` (`err=12`).

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile supervisor_ini_prog_hdr_pure_gs_gate.gs supervisor_ini_prog_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Output: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic (`DET=true`)
- Binary size: `27,546` bytes
- Self-test vectors: `44/44 PASS` (`20` positive + `24` negative), magic `5461328` (`0x535550`) in `vals[16006]`
- 2-run `env -i PATH=""` stdout parity (`65,536` bytes): `52712b407761a8bc3b8fe8a4dd4164acdd92412a1d685b7ed4bbe347e9d975fc`
