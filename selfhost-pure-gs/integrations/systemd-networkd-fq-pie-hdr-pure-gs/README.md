# systemd-networkd-fq-pie-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for `systemd.network(5)` `[FQPIE]` qdisc INI configuration.

## Allowlisted Keys
- `Parent` (`root`, `ingress`, `clsact`, `egress`, or `major:minor` hex handle)
- `Handle` (`major:minor` hex handle)
- `PacketLimit` (non-negative integer)
- `TargetDelaySec` (non-negative integer)
- `Flows` (non-negative integer)
- `QuantumBytes` (non-negative integer)
- `MemoryLimitBytes` (non-negative integer)

## Validation Rules
- `#` and `;` line comments, `LF` and `CRLF` line endings
- Rejects control bytes, bare/trailing CR, malformed/unknown/duplicate sections
- Rejects missing `=`, invalid/unknown/duplicate keys, empty/invalid values, missing section/keys

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-fq-pie-hdr-pure-gs/systemd_networkd_fq_pie_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-fq-pie-hdr-pure-gs/systemd_networkd_fq_pie_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Output Region (`0..4`)
`[0x46515049 ("FQPI"), pass_count, 52, ok_flag, err_flag]`
