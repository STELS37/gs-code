# systemd-system-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd-system.conf(5)` `/etc/systemd/system.conf` INI configuration files.

## Coverage

- Required section: `[Manager]` (missing, duplicate, unknown, and unclosed sections rejected).
- Keys: `LogLevel` (`emerg|alert|crit|err|warning|notice|info|debug`), `LogTarget` (`console|journal|kmsg|journal-or-kmsg|null`), `DefaultTimeoutStartSec`, `DefaultTimeoutStopSec`, `DefaultRestartSec`, `RuntimeWatchdogSec` (durations with `ms|s|min|m|h|d|w` or `infinity`; `off` also allowed for watchdog), `DefaultLimitNOFILE` (`1..1048576` or `infinity`), `DumpCore`, `CrashShell`, `ShowStatus` (booleans).
- Comments (`#` / `;` full-line and inline), blank lines, `LF`/`CRLF` line endings (bare `CR` and control bytes rejected), key-before-section, unknown/duplicate key, missing `=`, empty value, oversized (>256 B) rejection.

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_system_conf_hdr_pure_gs_gate.gs systemd_system_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **46/46 PASS** (`magic=0x53595343`, `pass=46`, `fail=0`, `total=46`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `` bytes.
- SHA-256: ``.
