# systemd-networkd-act-trap-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-trap(8)` / `[TrapAct]` traffic control action INI configurations.

- **Section:** `[TrapAct]`
- **Magic:** `0x54524150` (`1414676816`, `"TRAP"`)
- **Allowlisted keys (12):** `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `TrapGroup`, `HwStats`, `Order`
- **Syntax & hygiene:** `#`/`;` comments, `LF`/`CRLF`, duplicate section and key rejection via staged pending slot (`2072`), control-byte and bare-CR rejection.
- **Build:** deterministic double-compile via `gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`).
- **Self-tests:** `56/56 PASS` (`env -i PATH=""` 2-run parity verified).
