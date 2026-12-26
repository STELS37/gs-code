# nginx-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 NGINX Prometheus exporter YAML configuration validator.

## Allowlisted top-level keys (12)
- `nginx.scrape_uri`
- `web.listen-address`
- `web.telemetry-path`
- `nginx.retries`
- `nginx.retry-interval`
- `nginx.timeout`
- `nginx.ssl-verify`
- `nginx.plus`
- `log.level`
- `log.format`
- `metrics.namespace`
- `prometheus.const-labels`

## Guarantees
- Rejects unknown top-level keys, duplicate top-level keys, tabs, bare CR, control bytes, missing colons, empty keys, and empty/comment-only configs.
- Supports `#` comments (full-line, indented, inline), `LF`/`CRLF` line endings, and indented nested blocks.
- Compiled deterministically via `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Built-in deterministic self-tests: **46/46 PASS** (23 valid, 23 invalid).
- Header magic: `1313293656` (`0x4E474558` / `"NGEX"`).
