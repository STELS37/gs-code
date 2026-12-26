# stubby-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Stubby DNS-over-TLS resolver config validator gate.

- **Allowlisted directives (12):** `resolution_type`, `dns_transport_list`, `tls_authentication`, `tls_query_padding_blocksize`, `edns_client_subnet_private`, `round_robin_upstreams`, `idle_timeout`, `listen_addresses`, `upstream_recursive_servers`, `appdata_dir`, `dnssec`, `tls_ca_file`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`resolution_type`, `tls_authentication`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1398030897` (`"STB1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile stubby_checkconf_hdr_pure_gs_gate.gs stubby_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `51674` bytes, SHA-256 `4d27b3d3d1a6149b24a4516a297d9eaf881517a0430be60bcb85da914c61a1ca`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
