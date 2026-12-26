# bind-rndc-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for ISC BIND9 `rndc.conf` remote-control configuration directives.

- **Allowlisted directives (12):** `default-key` (singleton), `default-server` (singleton), `default-port`, `default-source-address`, `key`, `algorithm`, `secret`, `server`, `source-address`, `addresses`, `options`, `include`
- **Syntax checks:** `#` comments, `LF`/`CRLF` (bare `CR` rejected), duplicate singleton rejection via staged pending slot, control-byte rejection
- **Magic:** `1380860977` (`"RND1"`)
- **Build:** `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <GS> <ELF> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **Self-tests:** `44/44 PASS` under `timeout 3s env -i PATH=""`
- **Zero-libc ELF64:** `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`

## Files
- `bind_rndc_conf_hdr_pure_gs_gate.gs`
- `bind_rndc_conf_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
