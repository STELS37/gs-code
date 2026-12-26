# systemd-networkd-neigh-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[Neighbor]` static ARP/NDP neighbor entry INI sections.

## Validated Rules
- `[Neighbor]` (required): `Address` (required, IPv4/IPv6 chars `[0-9a-fA-F.:]`, 1..39 chars), `LinkLayerAddress` (required, `xx:xx:xx:xx:xx:xx` 17-char hex MAC), optional `MACAddress` (17-char hex MAC), optional `State` (`permanent|reachable|stale|delay|probe|failed|noarp|incomplete`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown section/key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_neigh_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_neigh_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `54/54 PASS`, 2-run `env -i PATH=""` stdout parity ``
