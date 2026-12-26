# yadifa-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YADIFA authoritative DNS server config validator gate.

- **Allowlisted directives (12):** `datapath`, `pidfile`, `logpath`, `listen`, `uid`, `gid`, `daemon`, `max_tcp_queries`, `allow_query`, `allow_update`, `allow_transfer`, `dnssec_policy`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`datapath`, `logpath`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1497646641` (`"YDF1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile yadifa_checkconf_hdr_pure_gs_gate.gs yadifa_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `39786` bytes, SHA-256 `9747167a4ea9c153bdbde37d20e9f1eb043329ded8724529611f1f9ad182e7f8`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
