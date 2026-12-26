# systemd-networkd-taprio-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for `systemd.network(5)` `[TimeAwareShaper]` (TAPRIO) qdisc INI configuration.

## Allowlisted Keys
- `Parent` (`root`, `ingress`, `clsact`, `egress`, or `major:minor` hex handle)
- `Handle` (`major:minor` hex handle)
- `BaseTimeSec` (non-negative integer)
- `Clock` (`tai`, `monotonic`, `boottime`, `realtime`)
- `TrafficClass` (non-negative integer)
- `PriorityMap` (non-negative integer)
- `Flags` (non-negative integer)

## Validation Rules
- `#` and `;` line comments, `LF` and `CRLF` line endings
- Rejects control bytes, bare/trailing CR, malformed/unknown/duplicate sections
- Rejects missing `=`, invalid/unknown/duplicate keys, empty/invalid values, missing section/keys

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-taprio-hdr-pure-gs/systemd_networkd_taprio_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-taprio-hdr-pure-gs/systemd_networkd_taprio_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Output Region (`0..4`)
`[0x54415052 ("TAPR"), pass_count, 52, ok_flag, err_flag]`
