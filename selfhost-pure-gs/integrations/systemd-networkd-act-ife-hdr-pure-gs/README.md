# systemd-networkd-act-ife-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 INI validator for Linux `tc-ife(8)` `[IfeAct]` Inter-FE metadata traffic control actions.

## Scope

- Allowlisted section: `[IfeAct]` (magic `0x49464541` / `"IFEA"`)
- Allowlisted keys (12): `Parent`, `Index`, `Action`, `Direction`, `Type`, `DstMac`, `SrcMac`, `AllowMark`, `AllowHash`, `AllowPrio`, `SkipHW`, `SkipSW`
- Supports `#`/`;` comments, `LF`/`CRLF` line endings, duplicate section and duplicate key rejection via staged pending slot (`2072`), and control/DEL/non-ASCII/bare-CR byte rejection
- Built with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic build (`DET=true`), 56/56 embedded self-tests PASS
