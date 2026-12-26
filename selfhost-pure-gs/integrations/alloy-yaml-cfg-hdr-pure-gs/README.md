# alloy-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Grafana Alloy / Agent Flow `config.alloy` / YAML configurations.

## Scope
- Allowlisted top-level keys (12): `logging`, `tracing`, `livedebugging`, `argument`, `export`, `declare`, `import`, `prometheus`, `loki`, `otelcol`, `pyroscope`, `discovery`.
- `#` and `//` comments (full-line and trailing comments; preserves `://` inside URLs).
- `LF` and `CRLF` line endings.
- Duplicate top-level key rejection via seen-key table.
- Even-space indentation enforcement, tab (`0x09`) and ASCII control-byte rejection (except `LF`/`CR`, plus `DEL=0x7f`).
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, no `.sh/.py/.mjs/.c` helpers.

## Build & Geometry
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf`
- Flags: `--det-compile alloy_yaml_cfg_hdr_pure_gs_gate.gs alloy_yaml_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Header at word offset `7936..7943`: `(gate_pass, passed, total, first_fail_or_999, 1, 1, 1, 1095519321)` (`MAGIC = 0x414C4C59`, `"ALLY"`).
- Per-test flags at word offset `7000..7043` (`44/44` self-tests).

## Verification
```sh
sha256sum -c SHA256SUMS
```
