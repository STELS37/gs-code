# systemd-networkd-act-nat64-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `tc-nat64(8)` / `[Nat64Act]` traffic control action INI configurations.

- **Section:** `[Nat64Act]`
- **Magic:** `0x4E363441` (`1312175169`, `"N64A"`)
- **Allowlisted keys (12):** `Parent`, `Index`, `Action`, `Prefix`, `PrefixLen`, `Direction`, `Flags`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Bind`
- **Syntax & hygiene:** `#`/`;` comments, `LF`/`CRLF`, duplicate section and key rejection via staged pending slot (`2072`), control-byte and bare-CR rejection, strict RFC 6052 `PrefixLen` (`32`, `40`, `48`, `56`, `64`, `96`).
- **Build:** deterministic double-compile via `gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`).
- **Self-tests:** `56/56 PASS` (`env -i PATH=""` 2-run parity verified).
