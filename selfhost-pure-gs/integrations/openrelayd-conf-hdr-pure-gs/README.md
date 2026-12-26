# openrelayd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for OpenBSD OpenRelayd `relayd.conf` load balancer / proxy configuration headers.

## Allowlisted Directives
`prefork` (scalar bit 1, required arg), `timeout` (scalar bit 2), `table` (block), `redirect` (block), `relay` (block), `protocol` (block), `listen`, `forward`, `match`, `pass`, `block`, `log`.

Supports `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection via staged pending slot (`s[8009]` -> `s[8002]`), non-empty directive enforcement, and control-byte rejection.

## Build
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/openrelayd-conf-hdr-pure-gs/openrelayd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/openrelayd-conf-hdr-pure-gs/openrelayd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Self-test vectors: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`.
- Result header at index `7936`: `(1, 44, 44, -1, 1, 1, 1, 1330791473)` (`"ORL1"`).
- Per-case results at indices `7944..7987`: all `1`.
