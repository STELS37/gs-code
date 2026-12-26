# woz-apple2-disk-pure-gs

Standalone deterministic Pure-GS zero-libc Apple II `.woz` v1/v2 flux disk image 12-byte header and chunk directory validator gate (`BL-051`).

## Coverage

- 12-byte header: `buf_len >= 12`, exact 4-byte ASCII magic `"WOZ1"` or `"WOZ2"`, high-bit/CRLF terminator bytes (`0xFF 0x0A 0x0D 0x0A`), LE32 CRC32 slot.
- Required `"INFO"` chunk first: `chunk_size >= 37`, bit-31 clear and within bounds, `version` in `{1, 2}`, `disk_type` in `{1, 2}`, `write_protected <= 1`, `synchronized <= 1`, `cleaned <= 1`, 32-byte printable ASCII `creator` (`0x20..0x7E`, flat `iterate`).
- Flat iterative chunk directory walk (`iterate`, max 8 additional chunks, zero nested `iterate`): allows only `INFO`, `TMAP`, `TRKS`, `FLUX`, `META`; enforces subtraction-safe `pos + 8 + chunk_size <= buf_len`, no bit-31 overflow, and exact `pos == buf_len`.
- Strict single-use linear `s:ints`, zero recursion, zero libc dependencies.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/woz-apple2-disk-pure-gs/woz_apple2_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/woz-apple2-disk-pure-gs/woz_apple2_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x574f5a31)`.
2-run SHA-256 output parity: `0ac263796e1f4fd2004f9845f2bd5398c8bf608a3ab928a516529474716a303b`.
