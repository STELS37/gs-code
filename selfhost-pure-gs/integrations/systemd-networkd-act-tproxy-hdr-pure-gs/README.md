# systemd-networkd-act-tproxy-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `tproxy` action (`[TproxyAct]`) INI configuration sections.

- Section: `[TproxyAct]`
- Allowlisted keys: `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Tproxy`, `HwStats`, `Order`
- Values: `Action=tproxy` / `Control=tproxy`
- Rules: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection via staged pending slot, control-byte/bare-CR rejection
- Build: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile systemd_networkd_act_tproxy_hdr_pure_gs_gate.gs systemd_networkd_act_tproxy_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x54505258` (`"TPRX"`)
