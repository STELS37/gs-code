# quickwit-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Quickwit OpenTelemetry log exporter YAML configs.

## Files
- `quickwit_exporter_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`46` deterministic self-tests: 23 valid, 23 invalid)
- `quickwit_exporter_yaml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`113754` B, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums (`3/3 OK`)

## Allowlisted Keys (12)
`endpoint`, `index_id`, `api_key`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `cert_file`, `key_file`, `compression`

## Guarantees
- `#` comment lines and blank lines accepted
- `LF` and `CRLF` line endings accepted
- Duplicate singleton key rejection via staged pending slot
- Unknown key, tab, and control-byte rejection
- Verification: `46/46 PASS`, `MAGIC=0x58515749` (`1481725769`), `HDR=(1481725769, 46, 0, 46, 1)`
- 2-run runtime parity SHA-256 (`env -i PATH=""`): `d46fe6a76ee27d00f6b54c875bcf6534419af42f74a3aceab57eb8b09fcf3283`
