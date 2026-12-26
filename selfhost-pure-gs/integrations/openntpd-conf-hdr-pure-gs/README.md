# openntpd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for OpenBSD OpenNTPD `ntpd.conf` daemon configuration headers.

## Allowlisted Directives
`listen` (scalar bit 1, required arg), `rtable` (scalar bit 2), `query`, `sensor`, `server`, `servers`, `constraint` (block), `constraints` (block), `include`, `weight`, `trusted`, `correction`.

Supports `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection via staged pending slot (`s[8009]` -> `s[8002]`), non-empty directive enforcement, and control-byte rejection.

## Build
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/openntpd-conf-hdr-pure-gs/openntpd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/openntpd-conf-hdr-pure-gs/openntpd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Self-test vectors: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`.
- Result header at index `7936`: `(1, 44, 44, -1, 1, 1, 1, 1330533425)` (`"ONT1"`).
- Per-case results at indices `7944..7987`: all `1`.
