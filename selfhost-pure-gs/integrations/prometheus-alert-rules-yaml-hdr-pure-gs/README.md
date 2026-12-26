# prometheus-alert-rules-yaml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Prometheus alerting & recording rules YAML files (pivoted from existing `grafana-ini-cfg-hdr-pure-gs` and `alertmanager-yml-cfg-hdr-pure-gs`).

- **Top-level key**: `groups:` (required, unique, only allowlisted top-level key)
- **Nested syntax**: list items (`- ...`) and mappings (`key: ...`), requires at least one list item under `groups:`
- **Hardening**: `#` comments, `LF`/`CRLF`, duplicate top-level key rejection, tab-indentation rejection, orphan nested line rejection, control-byte rejection
- **ABI**: Magic `1347568466` (`0x50524D52` `"PRMR"`), `HDR=(1347568466, 46, 0, 46, 1)`
- **Build**: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- **ELF**: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `28906` bytes, SHA-256 `b718a83db1ed8a134928f68fffeaeafc1f830f03b05aae20b379b30c60b1fc72`
- **Verification**: `46/46 PASS`, 2-run `env -i PATH=""` parity verified, `SHA256SUMS 3/3 OK`
