# systemd-networkd-act-ecn-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-ecn` / `[EcnAct]` traffic control ECN marking action INI configurations.

- **Section:** `[EcnAct]`
- **Magic:** `0x45434E41` (`1162038849`, `"ECNA"`)
- **Allowlisted keys (12):** `Parent`, `Index`, `Action`, `Bind`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Mode`, `HwStats`, `Order`
- **Syntax & hygiene:** `#`/`;` comments, `LF`/`CRLF`, duplicate section and key rejection via staged pending slot (`2072`), control-byte and bare-CR rejection.
- **Build:** deterministic double-compile via `gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`).
- **Self-tests:** `56/56 PASS` (`env -i PATH=""` 2-run parity verified).
