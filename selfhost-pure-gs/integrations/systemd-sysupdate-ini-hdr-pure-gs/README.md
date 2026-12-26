# systemd-sysupdate-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `sysupdate.d(5)` atomic update transfer definitions.

## Scope

- Required sections: `[Transfer]`, `[Source]`, `[Target]` (any order).
- Allowlisted keys:
  - `[Transfer]`: `ProtectVersion` (non-empty), `Verify` (`yes|no|true|false|0|1`).
  - `[Source]`: `Type` (`regular-file|directory|partition|tar|url-file|url-tar`), `Path` (absolute `/...` or `http://`/`https://`), `MatchPattern` (non-empty).
  - `[Target]`: `Type` (`regular-file|directory|partition`), `Path` (absolute `/...`), `MatchPattern` (non-empty), `CurrentSymlink` (non-empty), `InstancesMax` (positive decimal integer), `RemoveTemporary` (`yes|no|true|false|0|1`), `Mode` (3 or 4 octal digits).
- Supports `#`/`;` comments, blank lines, tabs/spaces around `=`, and `LF`/`CRLF` line endings.
- Rejects empty or oversized (`> 512` B) input, missing required section, unknown/empty/unclosed sections, trailing garbage after `]`, keys before section, unknown/wrong-section keys, duplicate keys, missing `=`, empty key/value, invalid booleans/enums/paths/modes/counts, bare `CR`, and control bytes.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-sysupdate-ini-hdr-pure-gs/systemd_sysupdate_ini_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-sysupdate-ini-hdr-pure-gs/systemd_sysupdate_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x53595355` (`"SYSU"` / `1398362965`)
- Self-tests: `44/44 PASS` (22 valid + 22 invalid)
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
