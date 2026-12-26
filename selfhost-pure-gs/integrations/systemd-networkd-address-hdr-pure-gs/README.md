# systemd-networkd-address-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[Address]` INI configuration sections.

## Validated Rules
- `[Address]` (required, >=1 key, no duplicates; keys before section and unknown sections rejected).
- Allowlisted keys (no duplicates): `Address`, `Peer` (IPv4/IPv6 CIDR `[0-9a-fA-F.:/]`, 3..43 chars, max 1 `/`), `Broadcast` (IPv4/IPv6 or `+`/`-`/`any`), `Label` (1..15 chars), `PreferredLifetime` (`forever` or `0..4294967295`), `HomeAddress`, `ManageTemporaryAddress`, `AddPrefixRoute`, `AutoJoin` (bool `yes|no|true|false|1|0|on|off`), `DuplicateAddressDetection` (`ipv4|ipv6|both|none`), `Scope` (`global|link|host|site|nowhere` or `0..255`), `RouteMetric` (`0..4294967295`).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x41444452` (`"ADDR"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_address_hdr_pure_gs_gate.elf` (91802 B, sha256 `6dc8b772f768e6286178550f9ff6dbdd051201f97fdbb0539f1f366d8465d25b`)
- Source: `systemd_networkd_address_hdr_pure_gs_gate.gs` (sha256 `576d508390aa759721ef9be8c3fd27da8fd457017a6f56014e3ef1ab11671f61`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` stdout parity `4bdde22e87a7b5bcaa734ef52115b10561d2931bc112e885a09c7f44e084a5e7`
