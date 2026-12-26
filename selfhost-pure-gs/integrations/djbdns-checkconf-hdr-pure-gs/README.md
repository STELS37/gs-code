# djbdns-checkconf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 djbdns (`dnscache`/`tinydns`) config validator gate.

- **Allowlisted directives (12):** `root`, `ip`, `ipsend`, `cachesize`, `forwardonly`, `hidettl`, `cachenote`, `uid`, `gid`, `seed`, `logdir`, `datapath`
- **Syntax rules:** `#` comments (`;` rejected), `LF`/`CRLF` line endings (bare `CR` rejected), duplicate singleton rejection via staged pending slot (`root`, `ipsend`), control-byte rejection, underscore-safe keyword scanner, empty/comment-only configs rejected.
- **Magic:** `1145717553` (`"DJC1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile djbdns_checkconf_hdr_pure_gs_gate.gs djbdns_checkconf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `35706` bytes, SHA-256 `eb207a16b5c56a7050c6ec68e43b423b4cbc67676a963c0baf65581acad44d58`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
