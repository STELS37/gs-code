# systemd-networkd-wireguard-hdr-pure-gs

Standalone zero-libc pure-GS ELF64 validator for `systemd.netdev(5)` WireGuard configuration files (`[NetDev]` + `[WireGuard]` + optional `[WireGuardPeer]` INI sections).

## Scope
- Required sections: `[NetDev]`, `[WireGuard]`
- Optional section: `[WireGuardPeer]`
- Duplicate section and duplicate key rejection
- `[NetDev]` allowlisted keys:
  - `Name` (required, `1..15` chars `[A-Za-z0-9_.-]`)
  - `Kind` (required, must be `wireguard`)
  - `MTUBytes` (`68..65535`)
  - `Description` (printable ASCII, `1..128` chars)
- `[WireGuard]` allowlisted keys:
  - `PrivateKey` (44-char base64 `[A-Za-z0-9+/=]`)
  - `ListenPort` (`1..65535`)
  - `FirewallMark` (`0..1000000`)
- `[WireGuardPeer]` allowlisted keys:
  - `PublicKey` (44-char base64 `[A-Za-z0-9+/=]`)
  - `PresharedKey` (44-char base64 `[A-Za-z0-9+/=]`)
  - `AllowedIPs` (`3..64` chars `[A-Za-z0-9.:/,-]`)
  - `Endpoint` (`3..64` chars `[A-Za-z0-9.:-\[\]]`)
  - `PersistentKeepalive` (`0..65535`)
- Syntax: `#` and `;` comments, `LF` and `CRLF` line endings, control-byte rejection.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-wireguard-hdr-pure-gs/systemd_networkd_wireguard_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-wireguard-hdr-pure-gs/systemd_networkd_wireguard_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Stdin: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`
- Stdout: `32768` bytes (`8192` little-endian `i32`)
- Header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x57473031)`
- Per-check flags at `s[7944..7987]` (44 deterministic tests: `0..24` valid, `25..43` invalid)
