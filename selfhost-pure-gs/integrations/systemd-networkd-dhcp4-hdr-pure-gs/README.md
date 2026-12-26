# systemd-networkd-dhcp4-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[DHCPv4]` client INI configuration sections.

## Validated Rules
- `[DHCPv4]` (required, >=1 key): `UseDNS`, `UseNTP`, `UseMTU`, `UseRoutes`, `UseGateway`, `UseHostname`, `SendHostname`, `RequestBroadcast`, `Anonymize`, `CriticalConnection` (`yes|no|true|false|1|0`), `UseDomains` (bool or `route`), `Hostname` (`[A-Za-z0-9.-]`, 1..63 chars), `ClientIdentifier` (`mac|duid|duid-only`), `RouteMetric` (0..65535), `RouteTable` (`main|local|default|unspec` or 1..65535).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_dhcp4_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_dhcp4_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity ``
