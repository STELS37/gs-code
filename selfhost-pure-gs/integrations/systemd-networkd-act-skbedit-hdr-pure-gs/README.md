# systemd-networkd-act-skbedit-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-skbedit(8)` / `[SkbeditAct]` traffic control skb metadata edit action INI configuration.

## Allowlisted Section & Keys
- Section: `[SkbeditAct]`
- Keys: `Parent`, `Index`, `QueueMapping`, `Priority`, `Mark`, `Mask`, `Ptype`, `InheritDSField`, `Action`, `Control`, `SkipHW`, `SkipSW`
- Features: `#`/`;` comments, `LF`/`CRLF` line endings, strict duplicate section/key rejection via staged pending slot (`2072`) flushed into seen mask (`2053`), control-byte / DEL / non-ASCII / bare-CR rejection.

## Build & Verify
```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-act-skbedit-hdr-pure-gs/systemd_networkd_act_skbedit_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-act-skbedit-hdr-pure-gs/systemd_networkd_act_skbedit_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

Output slots `0..4`: `[magic=0x534B4245 ("SKBE"), pass_count=56, total_tests=56, ok_flag=1, err_flag=0]`.
