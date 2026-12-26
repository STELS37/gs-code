# systemd-networkd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `/etc/systemd/networkd.conf` (`networkd.conf(5)`).

## Rules Verified

- Sections restricted strictly to `[Network]`, `[DHCPv4]`, and `[DHCPv6]` (no duplicates, at least one section required).
- `[Network]` keys: booleans `SpeedMeter`, `ManageForeignRoutingPolicyRules`, `ManageForeignRoutes`, `ManageForeignNextHops`, `IPv4Forwarding`, `IPv6Forwarding`; non-empty values `SpeedMeterIntervalSec`, `RouteTable`.
- `[DHCPv4]` keys: `DUIDType` (`vendor|link-layer-time|link-layer|uuid`), `ClientIdentifier` (`mac|duid|duid-only`).
- `[DHCPv6]` keys: `DUIDType` (`vendor|link-layer-time|link-layer|uuid`).
- Booleans strictly match `yes`/`no`/`true`/`false`/`on`/`off`/`1`/`0`.
- Supports `#` and `;` comments, blank lines, and `LF`/`CRLF` line endings (bare `CR` rejected).
- Rejects keys before section, unknown/misplaced keys, missing `=`, empty values, control bytes, and empty/oversized (`> 256` bytes) inputs.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/systemd-networkd-conf-hdr-pure-gs/systemd_networkd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-conf-hdr-pure-gs/systemd_networkd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x4E574443` (`"NWDC"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: ``
