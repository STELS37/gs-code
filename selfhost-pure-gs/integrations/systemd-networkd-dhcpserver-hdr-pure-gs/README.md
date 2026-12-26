# systemd-networkd-dhcpserver-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[DHCPServer]` INI configuration sections.

## Validated Rules
- `[DHCPServer]` (required, >=1 key): `PoolOffset` (u16 `0..65535`), `PoolSize` (u16 `1..65535`), `DefaultLeaseTimeSec`, `MaxLeaseTimeSec` (duration `[0-9][0-9a-zA-Z]*`), `UplinkInterface` (`[a-zA-Z0-9_.-]{1..15}`), `EmitDNS`, `EmitNTP`, `EmitSIP`, `EmitRouter`, `EmitTimezone` (`yes|no|true|false|1|0`), `DNS`, `NTP`, `Router` (IPv4/IPv6 `[0-9a-fA-F.:]{3..45}`), `Timezone` (`[a-zA-Z0-9/_+-]{1..63}`), `PersistLeases` (bool or `runtime`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_dhcpserver_hdr_pure_gs_gate.elf` (130602 B, sha256 `99daebd400f62bab60053fd2feaa9f1c3dfd44fa0e7b6cede502cbf2228c042c`)
- Source: `systemd_networkd_dhcpserver_hdr_pure_gs_gate.gs` (sha256 `4adcd4443b4047c3e45781cf15808ecd1b4ae4a49e5789955226979fb3b6905f`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity `6f00d5f1ebc19a2247869b51d4ee43243a33143bf2eb90202c4d815f6ac3e64f`
