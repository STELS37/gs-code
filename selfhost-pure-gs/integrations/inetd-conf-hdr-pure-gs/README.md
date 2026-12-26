# inetd-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Unix/BSD `/etc/inetd.conf` superserver configuration files.

## Validated Rules
- 6 mandatory fields + optional trailing args: `<service> <socktype> <proto> <wait|nowait>[.<max>] <user> <server_path> [args...]`
- Allowlisted `socktype`: `stream`, `dgram`, `raw`, `rdm`, `seqpacket`
- Allowlisted `proto`: `tcp`, `tcp4`, `tcp6`, `tcp46`, `udp`, `udp4`, `udp6`, `udp46`, `unix`, and `rpc/<name>`
- `wait` / `nowait` (optionally followed by `.<digits>`)
- `server_path`: absolute path starting with `/` (length >= 2) or exact `internal`
- `#` comment lines, blank/whitespace-only lines, `LF` and `CRLF` line endings
- Duplicate `(service, proto)` pair rejection (same service with different proto allowed)
- Control-byte, DEL, and bare `CR` rejection

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/inetd-conf-hdr-pure-gs/inetd_conf_hdr_pure.gs \
  selfhost-pure-gs/integrations/inetd-conf-hdr-pure-gs/inetd_conf_hdr_pure.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `122074` bytes (zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: `3e5697756f9eaff4dd07db2a701473637126866af7319f0b17a80ed6d0c8b986`
- Self-tests: `46/46 PASS` (`MAGIC=0x494E4554`)
- Runtime parity (`env -i PATH=""`): `a2ff0b10c294c78f074a2859f1328a7500f3c583f534d6fedec0cb3518cbf276`
