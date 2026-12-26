# hickory-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Hickory DNS (Trust-DNS) server config validator gate.

- **Allowlisted directives (12):** `listen_addrs_ipv4`, `listen_port`, `listen_addrs_ipv6`, `tcp_request_timeout`, `directory`, `zones`, `zone_type`, `file`, `enable_dnssec`, `allow_update`, `tls_cert_config`, `log_level`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`listen_addrs_ipv4`, `listen_addrs_ipv6`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1212891953` (`"HKC1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile hickory_checkconf_hdr_pure_gs_gate.gs hickory_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `45578` bytes, SHA-256 `909761653a3bbd95c25d51af7de4115e77b51600282fd5a21d17464885bb2c5c`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
