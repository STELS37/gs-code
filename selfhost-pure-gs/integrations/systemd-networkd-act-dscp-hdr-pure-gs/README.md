# systemd-networkd-act-dscp-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-dscp` / `[DscpAct]` traffic control DSCP marking action INI configurations.

- **Section:** `[DscpAct]`
- **Magic:** `0x44534350` (`1146307408`, `"DSCP"`)
- **Allowlisted keys (12):** `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Value`, `HwStats`, `Order`
- **Syntax & hygiene:** `#`/`;` comments, `LF`/`CRLF`, duplicate section and key rejection via staged pending slot (`2072`), control-byte and bare-CR rejection, DSCP numeric `0..63` / `0x..` / DiffServ PHB words (`ef`, `cs0`..`cs7`, `af11`..`af41`, `va`).
- **Build:** deterministic double-compile via `gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`).
- **Self-tests:** `56/56 PASS` (`env -i PATH=""` 2-run parity verified).
