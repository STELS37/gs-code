# systemd-networkd-plug-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for `systemd.network(5)` `[Plug]` (`tc-plug`) qdisc INI configuration.

## Allowlisted Keys
- `Parent` (`root`, `ingress`, `clsact`, `egress`, or `major:minor` hex handle)
- `Handle` (`major:minor` hex handle)
- `LimitBytes` (non-negative integer)
- `Buffer` (`yes`, `no`, `true`, `false`, `1`, `0`, `on`, `off`)

## Validation Rules
- `#` and `;` line comments, `LF` and `CRLF` line endings
- Rejects control bytes, bare/trailing CR, malformed/unknown/duplicate sections
- Rejects missing `=`, invalid/unknown/duplicate keys, empty/invalid values, missing section/keys

## Build & Run
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-plug-hdr-pure-gs/systemd_networkd_plug_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-plug-hdr-pure-gs/systemd_networkd_plug_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Output Region (`0..4`)
`[0x504C5547 ("PLUG"), pass_count, 52, ok_flag, err_flag]`
