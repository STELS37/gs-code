# systemd-integritytab-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `integritytab(5)` `/etc/integritytab` dm-integrity table files.

## Coverage

- 3 required whitespace-separated fields: `volume-name`, `device` (absolute path, `UUID=`, or `PARTUUID=`), `key-file` (`-`, `none`, or absolute path), plus optional comma-separated `options`.
- Allowlisted options: `integrity=` (`crc32|crc32c|sha1|sha256|hmac-sha256|hmac-sha512`), `block-size=`, `journal-watermark=` (`0..100`), `sectors-per-bit=`, `journal-commit-time=`, `data-device=`, `allow-discards`, `fix-padding`, `no-journal`, `no-journal-crypt`, `no-journal-mac`, `bitmap`.
- Duplicate `volume-name` rejection via dual rolling hash (flat single `iterate`, no nested loops).
- Comments (`#`), blank lines, `LF`/`CRLF` line endings (bare `CR` and control bytes rejected), extra field rejection (5+).

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_integritytab_hdr_pure_gs_gate.gs systemd_integritytab_hdr_pure_gs_gate.elf \
  --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **46/46 PASS** (`magic=0x494E5447`, `pass=46`, `fail=0`, `total=46`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `63274` bytes.
- SHA-256: `9660d7cfcf9eb2fa5bb633876081aeed70dbd1f2266d508c6b9d4565c562a6f6`.
