# systemd-networkd-kind-tun-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Tun]` (`Kind=tun`) INI configuration files.

## Validated Rules
- `[NetDev]` (required): `Name` (1..15 chars, `[A-Za-z0-9_.-]`), `Kind=tun` (required), `MTUBytes` (68..65535), `Description` (printable ASCII).
- `[Tun]` (optional): `OneQueue`, `MultiQueue`, `PacketInfo`, `VNetHeader`, `KeepCarrier` (`yes|no|true|false|1|0`), `User` (1..32 chars), `Group` (1..32 chars).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown/misplaced key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_kind_tun_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_kind_tun_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `59/59 PASS`, 2-run `env -i PATH=""` stdout parity ``
