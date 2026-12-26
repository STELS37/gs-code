# serf-cfg-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Serf agent JSON configuration validator (`selfhost-pure-gs/integrations/serf-cfg-hdr-pure-gs/`).

## Scope

Validates strict RFC 8259 JSON root objects for HashiCorp Serf agent configuration:

- Allowlisted top-level keys with strict type checks:
  - Strings: `node_name`, `bind`, `advertise`, `rpc_addr`, `encrypt_key`, `log_level`, `retry_interval`, `snapshot_path`
  - Arrays: `event_handlers`, `retry_join`
  - Objects: `tags`
  - Numbers: `protocol`
  - Booleans: `rejoin_after_leave`, `leave_on_terminate`
- Duplicate top-level key rejection via linear bitmask (`seen_mask`, bits `0..13`)
- Unknown top-level key rejection
- Trailing-comma rejection in objects and arrays
- Control-byte rejection (strict inside strings, non-whitespace outside strings, `0x7F` everywhere)
- Valid JSON escapes (`\"`, `\\`, `\/`, `\b`, `\f`, `\n`, `\r`, `\t`, `\uXXXX`)
- Strict RFC 8259 numbers (no leading zeros), literals (`true`/`false`/`null`), and balanced `{ }` / `[ ]` nesting (stack depth 64)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/serf-cfg-hdr-pure-gs/serf_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/serf-cfg-hdr-pure-gs/serf_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`--det-compile`)
- 44/44 embedded self-tests passing under `env -i PATH=""` (`MAGIC=0x53455246`)
