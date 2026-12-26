# vtysh-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for FRRouting `vtysh.conf` unified CLI shell configuration headers.

## Scope

- Allowlisted directives: `hostname`, `password`, `log`, `service`, `username`, `frr`, `line`, `vty`, `ip`, `ipv6`, `no`, `end`.
- Supports `#` and `!` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`hostname`, `password`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vtysh_conf_hdr_pure_gs_gate.gs vtysh_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary: `vtysh_conf_hdr_pure_gs_gate.elf` (28,954 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS`, magic `1448368433` (`"VTY1"`)
- 2-run `env -i PATH=""` output SHA-256 parity: `49a67f938c541b5fb4a669e45bcde83d04ef5f0ba5d780bad1856f88a24b4165`
