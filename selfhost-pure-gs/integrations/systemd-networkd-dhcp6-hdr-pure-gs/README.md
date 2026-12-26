# systemd-networkd-dhcp6-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[DHCPv6]` client INI configuration sections.

## Validated Rules
- `[DHCPv6]` (required, >=1 key): `UseAddress`, `UseDelegatedPrefix`, `UseDNS`, `UseNTP`, `UseHostname`, `RapidCommit`, `SendRelease` (`yes|no|true|false|1|0`), `UseDomains` (bool or `route`), `WithoutRA` (`no|solicit|information-request`), `PrefixDelegationHint` (`[0-9a-fA-F:/]{1..43}`), `RouteMetric` (0..65535), `SendOption` (`[0-9a-zA-Z:._-]{1..32}`), `DUIDType` (`vendor|uuid|link-layer-time|link-layer`), `DUIDRawData` (`[0-9a-fA-F:]{1..48}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_dhcp6_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_dhcp6_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity ``
