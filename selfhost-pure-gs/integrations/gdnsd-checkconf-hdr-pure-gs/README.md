# gdnsd-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 gdnsd authoritative/geographic DNS server `checkconf` validator gate.

- **Allowlisted directives (12):** `listen`, `dns_port`, `tcp_timeout`, `zones_dir`, `run_dir`, `state_dir`, `include_optional_ns`, `max_edns_response`, `log_stats`, `http_listen`, `http_port`, `lock_mem`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`listen`, `tcp_timeout`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1195655985` (`"GDC1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile gdnsd_checkconf_hdr_pure_gs_gate.gs gdnsd_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `38666` bytes, SHA-256 `8b968389b389023c4658d422187d2e1cae020287f9566da20bb23764197bca96`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
