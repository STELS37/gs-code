# logscale-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for CrowdStrike Falcon LogScale exporter YAML configs.

## Files
- `logscale_exporter_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (`46` deterministic self-tests: 23 valid, 23 invalid)
- `logscale_exporter_yaml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`115338` B, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums (`3/3 OK`)

## Allowlisted Keys (12)
`endpoint`, `api_token`, `repository`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `cert_file`, `key_file`, `compression`

## Guarantees
- `#` comment lines and blank lines accepted
- `LF` and `CRLF` line endings accepted
- Duplicate singleton key rejection via staged pending slot
- Unknown key, tab, and control-byte rejection
- Verification: `46/46 PASS`, `HDR=(1481395015, 46, 0, 46, 1)`
- 2-run runtime parity SHA-256 (`env -i PATH=""`): `880d95e4a80681d4681180bb17717d6afff3b1a8fb8ddd3f5aa6ba1970b31f78`
