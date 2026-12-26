# posadis-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 DNS server config validator gate.

- **Allowlisted directives (12):** `listen`, `root`, `ip`, `ttl`, `user`, `group`, `log`, `cache`, `port`, `timeout`, `max_clients`, `axfr`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`listen`, `ip`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1347634225` (`"PSC1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile posadis_checkconf_hdr_pure_gs_gate.gs posadis_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `33754` bytes, SHA-256 `024540c794a3342639156b69e193ea907d84648ac88a96a3b25c22b548137334`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
