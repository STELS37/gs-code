# sap-thomson-disk-pure-gs

Standalone deterministic Pure-GS zero-libc Thomson MO5/TO7 `.sap` (`"SYSTEME D'ARCHIVAGE PUKALL"`) 66-byte header and sector descriptor validator gate (`BL-051`).

## Coverage

- 66-byte header (`0x00..0x41`): `buf_len >= 66` (`err=1`), `version` in `{1, 2}` (`err=2`), exact 65-byte signature `"SYSTEME D'ARCHIVAGE PUKALL S.A.P. (c) Alexandre PUKALL Avril 1998"` (`0x01..0x41`, `err=3`).
- Flat iterative walk of up to 16 sector records: `format` in `{0, 1, 2, 4}` (`err=5`), `protection <= 1` (`err=6`), `track` in `0..83` (`err=7`), `sector` in `1..16` (`err=8`), payload (`256` B for format `0/1/4`, `128` B for format `2`), 2-byte CRC16 slot, truncation guard (`err=4`), and exact `pos == buf_len` with zero trailing garbage (`err=9`).
- Strict single-use linear `s:ints`, flat `iterate`, zero recursion, zero libc dependencies, `44/44` self-test vectors.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sap-thomson-disk-pure-gs/sap_thomson_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sap-thomson-disk-pure-gs/sap_thomson_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x53415054)`.
2-run SHA-256 output parity: `3dbc699250e90164652eb44335a5454d331bee867921dc561bf8b9f5ba12e354`.
