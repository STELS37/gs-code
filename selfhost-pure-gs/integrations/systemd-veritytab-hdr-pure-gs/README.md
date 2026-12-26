# systemd-veritytab-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `veritytab(5)` `/etc/veritytab` dm-verity table files.

## Coverage

- 4 required whitespace-separated fields: `volume-name`, `data-device`, `hash-device`, `roothash`, plus optional comma-separated `options`.
- `data-device` / `hash-device`: absolute path (rejecting `..` traversal), `UUID=<hex-uuid>`, or `PARTUUID=<hex-uuid>`.
- `roothash`: even-length ASCII hex string (8–64 chars).
- Comments (`#`), blank lines, `LF`/`CRLF` line endings (bare `CR` and control bytes rejected), extra field rejection (6+).

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_veritytab_hdr_pure_gs_gate.gs systemd_veritytab_hdr_pure_gs_gate.elf \
  --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **46/46 PASS** (`magic=0x56525459`, `pass=46`, `fail=0`, `total=46`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `39786` bytes.
- SHA-256: `0ed1c1446e7ccecf04adf10f314c9c7686d50669597c1b5d092dbe9f1b12ece1`.
