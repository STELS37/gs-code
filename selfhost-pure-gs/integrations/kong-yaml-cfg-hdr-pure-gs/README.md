# kong-yaml-cfg-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Kong declarative `kong.yml` DB-less API gateway configurations.

## Allowlisted Top-Level Keys (12)
- `_format_version`
- `_transform`
- `services`
- `routes`
- `plugins`
- `consumers`
- `certificates`
- `ca_certificates`
- `snis`
- `upstreams`
- `targets`
- `vaults`

## Validated Constructs & Rejections
- `#` comments (line-start and trailing), blank lines, `LF` and `CRLF` line endings (bare `\r` rejected).
- Duplicate top-level key rejection via fixed linear slots `7850..7861`.
- Tab (`\t`), control-byte, and non-ASCII rejection; input length bounds `1..4096`.
- Requires at least one allowlisted top-level key; indented lines require a prior top-level key.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kong-yaml-cfg-hdr-pure-gs/kong_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kong-yaml-cfg-hdr-pure-gs/kong_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`8192` LE32 words).
Output tuple (`vals[7936..7943]`): magic `0x4B4F4E47` (`"KONG"` = `1263488583`), `passed=48`, `total=48`, `failed=0`, `ok_all=1`.
2-run stdout parity SHA-256 (`env -i PATH=""`): `58c2642b4b374cf8bde19707e4230b9959fdf0b33029cef542baf93072b72241`.
