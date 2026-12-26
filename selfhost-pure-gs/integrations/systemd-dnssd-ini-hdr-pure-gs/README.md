# systemd-dnssd-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.dnssd(5)` `/etc/systemd/dnssd/*.dnssd` DNS-SD service advertisement INI files.

## Coverage

- Required section: `[Service]` (missing, duplicate, unknown, and unclosed sections rejected).
- Keys: `Name`, `Type` (`_<service>._tcp` / `_<service>._udp`, label 1–15 chars , no leading/trailing hyphen), `SubType` (`_<subtype>`), `Port` (`1..65535`, strict no leading zero), `Priority` (`0..65535`), `Weight` (`0..65535`), `TxtText` (repeatable).
- Comments (`#` / `;` full-line and inline), blank lines, `LF`/`CRLF` line endings (bare `CR` and control bytes rejected), key-before-section, unknown/duplicate key, missing `=`, empty value, oversized (>256 B) rejection.

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_dnssd_ini_hdr_pure_gs_gate.gs systemd_dnssd_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **46/46 PASS** (`magic=0x444E5353`, `pass=46`, `fail=0`, `total=46`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `` bytes.
- SHA-256: ``.
