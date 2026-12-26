# logdna-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for LogDNA OTel exporter YAML configs.

## Files
- `logdna_exporter_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`46` deterministic self-tests: 23 valid, 23 invalid)
- `logdna_exporter_yaml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`114010` B, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums (`3/3 OK`)

## Allowlisted Keys (12)
`endpoint`, `ingestion_key`, `hostname`, `app`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `cert_file`, `compression`

## Guarantees
- `#` comment lines and blank lines accepted
- `LF` and `CRLF` line endings accepted
- Duplicate singleton key rejection via staged pending slot
- Unknown key, tab, and control-byte rejection
- Verification: `46/46 PASS`, `MAGIC=0x584C444E` (`1481393230`), `HDR=(1481393230, 46, 0, 46, 1)`
- 2-run runtime parity SHA-256 (`env -i PATH=""`): `7e362e9df0514fecbffba966622504f128980226998dd55277d7005f40ff3ba5`
