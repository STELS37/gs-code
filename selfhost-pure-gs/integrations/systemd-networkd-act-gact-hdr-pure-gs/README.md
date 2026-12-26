# systemd-networkd-act-gact-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-gact(8)` / `[GactAct]` traffic control generic action INI configuration.

## Allowlisted Section & Keys
- Section: `[GactAct]`
- Keys: `Parent`, `Index`, `Action`, `Control`, `RandomType`, `RandomVal`, `RandomAction`, `SkipHW`, `SkipSW`, `Cookie`
- Features: `#`/`;` comments, `LF`/`CRLF` line endings, strict duplicate section/key rejection via staged pending slot (`2072`) flushed into seen mask (`2053`), control-byte / DEL / non-ASCII / bare-CR rejection.

## Build & Verify
```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-act-gact-hdr-pure-gs/systemd_networkd_act_gact_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-act-gact-hdr-pure-gs/systemd_networkd_act_gact_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

Output slots `0..4`: `[magic=0x47414354 ("GACT"), pass_count=54, total_tests=54, ok_flag=1, err_flag=0]`.
