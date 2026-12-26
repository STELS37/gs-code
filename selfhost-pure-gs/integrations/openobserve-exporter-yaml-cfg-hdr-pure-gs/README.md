# openobserve-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 OpenObserve observability YAML config validator.

- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Properties: `DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `46/46 PASS` (23 valid, 23 invalid) under `env -i PATH=""`
- Features: allowlisted top-level YAML keys (`server`, `storage`, `ingest`, `query`, `alerts`, `metrics`, `logs`, `traces`, `auth`, `limits`, `global`), `#` comments, `LF`/`CRLF`, duplicate top-level key rejection via staged pending slot, tab/control-byte rejection
