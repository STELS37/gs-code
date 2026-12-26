# systemd-networkd-cls-route-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-route(8)` / `[RouteCls]` traffic control realm/route classifier INI configuration.

## Allowlisted Section & Keys
- Section: `[RouteCls]`
- Keys: `Parent`, `Handle`, `Priority`, `SkipHW`, `SkipSW`, `From`, `To`, `FromIf`, `ClassID`, `Police`
- Features: `#`/`;` comments, `LF`/`CRLF` line endings, strict duplicate section/key rejection via staged pending slot (`2072`) flushed into seen mask (`2053`), control-byte / DEL / non-ASCII / bare-CR rejection.

## Build & Verify
```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-cls-route-hdr-pure-gs/systemd_networkd_cls_route_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-cls-route-hdr-pure-gs/systemd_networkd_cls_route_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

Output slots `0..4`: `[magic=0x5254434C ("RTCL"), pass_count=54, total_tests=54, ok_flag=1, err_flag=0]`.
