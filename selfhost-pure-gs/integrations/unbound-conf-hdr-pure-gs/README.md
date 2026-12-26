# unbound-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Unbound DNS resolver `unbound.conf` configuration files.

## Supported Grammar & Checks
- Sections: `server:`, `forward-zone:`, `stub-zone:`, `remote-control:`
- `server:` directives: `interface:`, `port:` (`1..65535`), `access-control:` (`<IPv4>/<0..32> <allow|deny|refuse|allow_snoop|deny_non_local|refuse_non_local>`), `do-ip4:`, `do-ip6:`, `do-udp:`, `do-tcp:`, `prefetch:`, `qname-minimisation:` (`yes`/`no`)
- `forward-zone:` directives: `name:`, `forward-addr:` (`<IPv4>`)
- `stub-zone:` directives: `name:`, `stub-addr:` (`<IPv4>`)
- `remote-control:` directives: `control-enable:` (`yes`/`no`), `control-interface:` (`<IPv4>`), `control-port:` (`1..65535`)
- Framing: `#` full-line and inline comments, blank lines, `LF`/`CRLF`, ASCII-safe bytes, rejects empty/oversized (`>4096`), stray `\r`, unknown section/directive, wrong-section directive, directive outside section, bad IPv4/CIDR/action, bad port/boolean, and missing `:`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  unbound_conf_hdr_pure_gs_gate.gs unbound_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Magic: `0x554E4244` (`"UNBD"` = `1431192132`)
- Deterministic self-tests: `46/46 PASS`
