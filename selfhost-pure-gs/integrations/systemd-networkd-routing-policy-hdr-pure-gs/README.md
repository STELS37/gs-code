# systemd-networkd-routing-policy-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[RoutingPolicyRule]` INI configuration sections.

## Validated Rules
- `[RoutingPolicyRule]` (required, >=1 key): `TypeOfService` (0..255), `From`/`To` (IP/prefix chars `[0-9a-fA-F.:/]`, 1..43 chars), `FirewallMark` (1..65535), `Table` (`main|local|default|unspec` or 1..65535), `Priority` (0..65535), `IncomingInterface`/`OutgoingInterface` (1..15 chars), `SourcePort`/`DestinationPort` (1..65535), `IPProtocol` (`tcp|udp|icmp|icmpv6|gre|esp|ah|sctp` or 1..255), `InvertRule` (`yes|no|true|false|1|0`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_routing_policy_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_routing_policy_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `63/63 PASS`, 2-run `env -i PATH=""` stdout parity ``
