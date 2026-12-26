# systemd-networkd-act-nat-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 INI validator for Linux `tc-nat(8)` `[NatAct]` stateless NAT traffic control actions.

## Scope

- Allowlisted section: `[NatAct]` (magic `0x4E415441` / `"NATA"`)
- Allowlisted keys (12): `Parent`, `Index`, `Direction`, `OldAddr`, `NewAddr`, `Action`, `SkipHW`, `SkipSW`, `Cookie`, `Control`, `Mode`, `Flags`
- Supports `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section and duplicate key rejection via staged pending slot (`2072`), and control/DEL/non-ASCII/bare-CR byte rejection
- Built with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic build (`DET=true`), 56/56 embedded self-tests PASS
