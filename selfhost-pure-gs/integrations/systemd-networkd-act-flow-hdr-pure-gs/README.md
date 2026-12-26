# systemd-networkd-act-flow-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux `tc` `flow` action `[FlowAct]` INI sections.

- **Section**: `[FlowAct]`
- **Allowlisted keys**: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Flow`, `HwStats`, `Order`
- **Features**: `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending key slot (`2072` flushed into seen bitmask `2053`), control-byte and bare-CR rejection.
- **Build**: `gs_driver_p3.elf --det-compile systemd_networkd_act_flow_hdr_pure_gs_gate.gs systemd_networkd_act_flow_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- **Magic**: `0x464C4F57` (`1179406167`, `"FLOW"`)
- **Geometry**: `nw=4096`, `16384` B zeroed payload after 8-byte LE word count header.
