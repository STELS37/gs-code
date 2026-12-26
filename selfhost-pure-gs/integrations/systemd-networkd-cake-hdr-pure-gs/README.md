# systemd-networkd-cake-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[CAKE]` queueing discipline INI configuration sections (pivoted from existing `systemd-networkd-bond-hdr-pure-gs`, `systemd-networkd-veth-hdr-pure-gs`, and `systemd-networkd-vlan-hdr-pure-gs`).

## Validated Rules
- `[CAKE]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `Bandwidth`, `OverheadBytes`, `MPUBytes` (`[0-9][0-9a-zA-Z]{0..15}`), `AutoRateIngress`, `NAT`, `SplitGSO` (bool), `CompensationMode` (`none|atm|ptm`), `FlowIsolationMode` (`none|src-host|dst-host|hosts|flows|dual-src-host|dual-dst-host|triple`), `PriorityQueueingPreset` (`besteffort|diffserv3|diffserv4|diffserv8`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_cake_hdr_pure_gs_gate.elf` (109370 B, sha256 `16c5cc2a202991fdff382e2db4407ee126ef6a03092062e12f17eb4108caa6d7`)
- Source: `systemd_networkd_cake_hdr_pure_gs_gate.gs` (sha256 `91e0458710be7b0cf101ead95706b0fdd748d9cc16b4d2a4bcb34eb5016908ac`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `e18fc994d313186c23110982b6c76e2e2873aff7014e3b0a33405d11e3ac0382`
