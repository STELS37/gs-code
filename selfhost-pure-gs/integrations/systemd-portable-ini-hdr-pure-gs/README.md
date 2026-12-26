# systemd-portable-ini-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for systemd `portablectl(1)` / `org.freedesktop.portable1` portable service profile INI files.

## Rules Verified
- Printable ASCII with `LF` or `CRLF` endings; rejects `NUL`, control bytes `< 32` (except `TAB`/`LF`/`CR`), `DEL`, and bare `CR` (error `2`).
- Document length bounds `1..512` bytes (error `1`); requires at least one section (error `9`).
- `#` and `;` comments and blank/whitespace-only lines allowed.
- Allowed sections: `[Exec]`, `[Files]`, `[Unit]`, `[Install]` (malformed `err=3`, unknown `err=4`, duplicate `err=5`).
- Key/value lines require an active section (`err=6`), `=` delimiter (`err=7`), allowlisted key (`err=8`), valid value (`err=10`), and no duplicate key within the same section (`err=11`).
- Allowlisted directives: `ReadOnly` (boolean `yes|no|true|false|1|0|on|off`), `Bind`/`BindReadOnly`/`TemporaryFileSystem`/`RootDirectory` (absolute path starting with `/`), `Environment` (contains `=` with non-empty key), `Capability`/`DropCapability` (non-empty token).

## Files
- `systemd_portable_ini_hdr_pure_gs_gate.gs` — pure-GS source (2-`iterate` single-pass architecture, linear `ints` state, zero libc)
- `systemd_portable_ini_hdr_pure_gs_gate.elf` — deterministically compiled static zero-libc ELF64 (`--geo 16384,0,0 --region-result`)
- `SHA256SUMS` — checksums for source, ELF64 binary, and README

## Verification
- Build: `env -i PATH="" ../../bin/gs_driver_p3.elf --det-compile systemd_portable_ini_hdr_pure_gs_gate.gs systemd_portable_ini_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Run: `(printf '\000\100\000\000\000\000\000\000'; dd if=/dev/zero bs=65536 count=1 2>/dev/null) | env -i PATH="" ./systemd_portable_ini_hdr_pure_gs_gate.elf`
- Self-tests: `44/44 PASS` (`20` positive + `24` negative) with `env -i PATH=""` 2-run stdout parity (`65,536` bytes).
- Summary magic at slot `16006`: `1347375682` (`"PRTB"`).
