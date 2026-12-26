# splunk-migration-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `migration.conf` INI configuration files.

## Allowlisted Keys (12)

`enable_migration`, `source_version`, `target_version`, `backup_dir`, `skip_apps`, `dry_run`, `log_level`, `timeout`, `disabled`, `description`, `owner`, `app`

## Validation Rules

- Stanza headers `[name]` (unclosed `[` rejected with `err=4`, stanza with no keys rejected with `err=8`).
- `#` and `;` line comments, `LF` and `CRLF` endings.
- Duplicate key rejection across the payload via staged pending slot (`s[207]`) flushed into seen bitmask (`s[203]`) -> `err=6`.
- Control/NUL/DEL bytes -> `err=1`, tab -> `err=2`, empty key -> `err=3`, missing `=` / space in key -> `err=4`, unknown or wrong-case key -> `err=5`, bare CR -> `err=7`, comments-only / empty stanza -> `err=8`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile splunk_migration_conf_hdr_pure_gs_gate.gs splunk_migration_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

- Magic header: `0x53504D49` (`"SPMI"`, `1397771593`)
- Hardening: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS`
- Runtime parity (`env -i PATH=""`): ``
- Sizes: ELF `` B (``), GS `` B (``)
