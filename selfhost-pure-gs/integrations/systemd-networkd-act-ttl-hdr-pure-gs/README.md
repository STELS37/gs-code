# systemd-networkd-act-ttl-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux `tc` `ttl` action `[TtlAct]` INI sections.

- **Section**: `[TtlAct]`
- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Ttl`, `HwStats`, `Order`
- **Features**: `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot (`2072` flushed into seen bitmask `2053`), control-byte and bare-CR rejection.
- **Build**: `gs_driver_p3.elf --det-compile systemd_networkd_act_ttl_hdr_pure_gs_gate.gs systemd_networkd_act_ttl_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Magic**: `0x54544C41` (`1414810689`, `"TTLA"`)
- **Geometry**: `nw=4096`, `16384` B zeroed payload after 8-byte LE word count header.
