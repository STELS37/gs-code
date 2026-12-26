# mongodb-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Prometheus MongoDB Exporter YAML configuration validator.

## Allowlisted top-level keys (12)
- `mongodb.uri`
- `mongodb.global-conn-pool`
- `mongodb.direct-connect`
- `mongodb.collstats-colls`
- `mongodb.indexstats-colls`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `metrics.namespace`
- `collector.diagnosticdata`
- `collector.replicasetstatus`

## Guarantees
- Rejects unknown top-level keys, duplicate top-level keys, tabs, bare CR, control bytes, missing colons, empty keys, and empty/comment-only configs.
- Supports `#` comments (full-line, indented, inline), `LF`/`CRLF` line endings, and indented nested blocks.
- Compiled deterministically via `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Built-in deterministic self-tests: **46/46 PASS** (23 valid, 23 invalid).
- Header magic: `1296516440` (`0x4D474558` / `"MGEX"`).
