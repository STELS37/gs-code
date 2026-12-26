# systemd-networkd-act-drop-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-drop` / `[DropAct]` traffic control packet drop action INI configurations.

- **Section:** `[DropAct]`
- **Magic:** `0x44524F50` (`1146244944`, `"DROP"`)
- **Allowlisted keys (12):** `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Reason`, `HwStats`, `Order`
- **Syntax & hygiene:** `#`/`;` comments, `LF`/`CRLF`, duplicate section and key rejection via staged pending slot (`2072`), control-byte and bare-CR rejection.
- **Build:** deterministic double-compile via `gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`).
- **Self-tests:** `56/56 PASS` (`env -i PATH=""` 2-run parity verified).
