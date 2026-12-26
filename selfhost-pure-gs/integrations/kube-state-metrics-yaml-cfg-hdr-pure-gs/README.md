# kube-state-metrics-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Kubernetes `kube-state-metrics` YAML configuration files.

## Rules Verified
- Allowlisted top-level keys: `namespaces`, `resources`, `metric_labels_allowlist`, `metric_annotations_allowlist`, `metric_allowlist`, `metric_denylist`, `metric_opt_in_list`, `port`, `telemetry_port`, `host`, `tls_server_config`, `enable_gzip_encoding`
- At least one top-level key required
- Duplicate top-level key rejection across all 12 allowlisted keys
- Unknown top-level key rejection
- `#` full-line and inline comments
- `LF` and `CRLF` line endings; bare `CR` rejected
- Tab indentation rejected (at BOL and after leading spaces)
- Control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejected

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Magic: `1263749715` (`0x4B534D53`, `"KSMS"`)
- Self-tests: `46/46 PASS` (23 valid, 23 invalid)
- Runtime: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2-run SHA-256 parity under `env -i PATH=""`
