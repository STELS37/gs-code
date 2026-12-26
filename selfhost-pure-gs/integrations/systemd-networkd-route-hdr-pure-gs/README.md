# systemd-networkd-route-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[Route]` static route INI configuration sections.

## Validated Rules
- `[Route]` (required, >=1 key): `Gateway`, `PreferredSource` (IPv4/IPv6 `[0-9a-fA-F.:]`, 1..39 chars), `GatewayOnLink` (`yes|no|true|false|1|0`), `Destination`, `Source` (IP/prefix `[0-9a-fA-F.:/]`, 1..43 chars), `Table` (`main|local|default|unspec` or 1..65535), `Metric` (0..65535), `Scope` (`global|link|host|site|nowhere`), `Protocol` (`boot|kernel|static|ra|dhcp|bgp|ospf|rip|isis|babel|unspec` or 0..255), `Type` (`unicast|local|broadcast|anycast|multicast|blackhole|unreachable|prohibit|throw|nat|xresolve`), `MTUBytes` (68..65535), `InitialCongestionWindow` (1..65535).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_route_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_route_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `63/63 PASS`, 2-run `env -i PATH=""` stdout parity ``
