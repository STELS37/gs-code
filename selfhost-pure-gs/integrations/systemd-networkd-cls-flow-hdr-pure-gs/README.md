# systemd-networkd-cls-flow-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-flow(8)` / `[FlowCls]` traffic control flow classifier INI configuration.

## Allowlisted Section & Keys
- Section: `[FlowCls]`
- Keys: `Parent`, `Handle`, `Priority`, `SkipHW`, `SkipSW`, `ClassID`, `Police`, `BaseClass`, `Divisor`, `Perturb`
- Features: `#`/`;` comments, `LF`/`CRLF` line endings, strict duplicate section/key rejection via staged pending slot (`2072`) flushed into seen mask (`2053`), control-byte / DEL / non-ASCII / bare-CR rejection.

## Build & Verify
```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-cls-flow-hdr-pure-gs/systemd_networkd_cls_flow_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-cls-flow-hdr-pure-gs/systemd_networkd_cls_flow_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

Output slots `0..4`: `[magic=0x464C4F57 ("FLOW"), pass_count=54, total_tests=54, ok_flag=1, err_flag=0]`.
