# systemd-networkd-ipv6sendra-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[IPv6SendRA]` INI configuration sections.

## Validated Rules
- `[IPv6SendRA]` (required, >=1 key): `Managed`, `OtherInformation`, `EmitDNS`, `EmitDomains`, `HomeAgent` (`yes|no|true|false|1|0`), `RouterLifetimeSec`, `DNSLifetimeSec`, `HomeAgentLifetimeSec`, `RetransmitSec` (duration `[0-9][0-9a-zA-Z]*`), `RouterPreference` (`low|medium|high|normal`), `DNS` (IPv4/IPv6 `[0-9a-fA-F.:]{3..45}`), `Domains` (`[a-zA-Z0-9._-]{1..63}`), `HomeAgentPreference` (u16 `0..65535`), `HopLimit` (u8 `0..255`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_ipv6sendra_hdr_pure_gs_gate.elf` (132362 B, sha256 `38d9634fe97b8dcb395d81738182143646f931a69e3e68316ffcb037d26dc460`)
- Source: `systemd_networkd_ipv6sendra_hdr_pure_gs_gate.gs` (sha256 `cc8b751bbf687070a6977eea1f141bd5fc9be3b85dbaf0798e43d9f45d566bb0`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity `831ac0e63d74f8b7a9ddbd861bd6e9878b4d8941f3113b08b27f7148a97d7f09`
