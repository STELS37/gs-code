# apache-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Prometheus Apache Exporter YAML configuration validator (pivoted from already-present `postgres-exporter`, `mysqld-exporter`, and `nginx-exporter`).

## Allowlisted top-level keys (12)
- `scrape_uri`
- `host_override`
- `insecure`
- `web.listen-address`
- `web.telemetry-path`
- `web.config.file`
- `log.level`
- `log.format`
- `metrics.namespace`
- `server_status`
- `timeout`
- `pid_file`

## Guarantees
- Rejects unknown top-level keys, duplicate top-level keys, tabs, bare CR, control bytes, missing colons, empty keys, and empty/comment-only configs.
- Supports `#` comments (full-line, indented, inline), `LF`/`CRLF` line endings, and indented nested blocks.
- Compiled deterministically via `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Built-in deterministic self-tests: **46/46 PASS** (23 valid, 23 invalid).
- Header magic: `1095779672` (`0x41504558` / `"APEX"`).
