# signalfx-exporter-yaml-cfg-hdr-pure-gs

Pure-GS zero-libc ELF64 deterministic validator gate for **SignalFx / Splunk Observability exporter** YAML configuration.

## Allowlisted Keys (12)
`access_token`, `realm`, `ingest_url`, `api_url`, `timeout`, `retry_on_failure`, `sending_queue`, `compression`, `tls_insecure`, `headers`, `batch_size`, `sync_host_metadata`

## Files
- `signalfx_exporter_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s: ints`, flat `iterate`, staged pending slot duplicate rejection, `#` comments, `LF`/`CRLF`, tab/control-byte rejection).
- `signalfx_exporter_yaml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`).
- `SHA256SUMS` — integrity manifest (`3/3 OK`).

## Verification
- 46 deterministic self-tests (`23` valid, `23` invalid) under `env -i PATH=""` (`timeout 3s`).
