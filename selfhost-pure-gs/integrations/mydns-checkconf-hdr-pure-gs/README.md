# mydns-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 DNS config validator gate (pivoted from existing `knotd-checkconf-hdr-pure-gs`).

- **Magic:** `1296388913` (`"MDC1"`)
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot, control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile mydns_checkconf_hdr_pure_gs_gate.gs mydns_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `36490` bytes, SHA-256 `5041ad17787e9805db2646760f5a6dd262ca952265e78e5d0f1cf7487156f391`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
