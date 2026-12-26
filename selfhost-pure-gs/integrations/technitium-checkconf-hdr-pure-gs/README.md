# technitium-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Technitium DNS Server config validator gate.

- **Allowlisted directives (12):** `dns_server_domain`, `listen_endpoints`, `enable_dnssec`, `enable_recursion`, `forwarders`, `cache_maximum_entries`, `cache_minimum_ttl`, `cache_maximum_ttl`, `qpm_limit_requests`, `qpm_limit_sample_minutes`, `logging_type`, `log_folder`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`dns_server_domain`, `enable_dnssec`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1414415153` (`"TNC1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile technitium_checkconf_hdr_pure_gs_gate.gs technitium_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `49946` bytes, SHA-256 `6f38857bad7abb3ff051a31e605ec08e4107d52c2b956e515d60decc23911d6f`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
