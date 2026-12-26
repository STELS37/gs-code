# splunk-metric-schema-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `metric_schema.conf` metric schema INI configuration files.

## Allowlisted Keys (12)

`METRIC-SCHEMA-MEASURES`, `METRIC-SCHEMA-BLACKLIST-DIMS`, `METRIC-SCHEMA-WHITELIST-DIMS`, `METRIC-SCHEMA-ALLOW-DIMS`, `METRIC-SCHEMA-DENY-DIMS`, `INDEX`, `SOURCETYPE`, `disabled`, `description`, `owner`, `app`, `sharing`

## Validation Rules

- Stanza headers `[name]` (unclosed `[` rejected with `err=4`, stanza with no keys rejected with `err=8`).
- `#` and `;` line comments, `LF` and `CRLF` endings.
- Duplicate key rejection across the payload via staged pending slot (`s[207]`) flushed into seen bitmask (`s[203]`) -> `err=6`.
- Control/NUL/DEL bytes -> `err=1`, tab -> `err=2`, empty key -> `err=3`, missing `=` / space in key -> `err=4`, unknown or wrong-case key -> `err=5`, bare CR -> `err=7`, comments-only / empty stanza -> `err=8`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile splunk_metric_schema_conf_hdr_pure_gs_gate.gs splunk_metric_schema_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

- Magic header: `0x53504D53` (`"SPMS"`, `1397771603`)
- Hardening: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS`
- Runtime parity (`env -i PATH=""`): ``
- Sizes: ELF `` B (``), GS `` B (``)
