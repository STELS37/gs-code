# systemd-repart-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `repart.d(5)` `/etc/repart.d/*.conf` partition definition INI files.

## Coverage

- Required section: `[Partition]` (missing, duplicate, unknown, and unclosed sections rejected).
- All 16 allowlisted keys (duplicate rejected): `Type`, `Label`, `UUID`, `Priority`, `Weight`, `PaddingWeight`, `SizeMinBytes`, `SizeMaxBytes`, `PaddingMinBytes`, `PaddingMaxBytes`, `CopyFiles`, `ExcludeFiles`, `Format`, `Encrypt`, `FactoryReset`, `GrowFileSystem`.
- Comments (`#` / `;` full-line and inline), blank lines, `LF`/`CRLF` line endings (bare `CR` and control bytes rejected), key-before-section, unknown/duplicate key, missing `=`, empty value, oversized (>256 B) rejection.

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_repart_ini_hdr_pure_gs_gate.gs systemd_repart_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **46/46 PASS** (`magic=0x52505254`, `pass=46`, `fail=0`, `total=46`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `` bytes.
- SHA-256: ``.
