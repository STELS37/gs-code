# nsd-checkconf-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for NLnet Labs NSD `nsd-checkconf` configuration directives.

- **Allowlisted directives (12):** `server-count` (singleton), `ip-address`, `port` (singleton), `pidfile`, `database`, `username`, `chroot`, `zonesdir`, `logfile`, `verbosity`, `hide-version`, `do-ip4`
- **Syntax checks:** `#` comments, `LF`/`CRLF` (bare `CR` rejected), duplicate singleton rejection via staged pending slot, control-byte rejection
- **Magic:** `1314079793` (`"NSD1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <GS> <ELF> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
- **Zero-libc ELF64:** `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`

## Files
- `nsd_checkconf_hdr_pure_gs_gate.gs`
- `nsd_checkconf_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
