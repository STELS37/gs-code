# oracle-db-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Oracle DB JSON configuration validator.

## Validation Rules
- Strict RFC 8259 top-level JSON object syntax
- Allowlisted keys (12): `host`, `port`, `service_name`, `sid`, `user`, `password`, `connect_timeout`, `pool_min`, `pool_max`, `ssl_verify`, `region`, `cluster_name`
- Duplicate top-level key rejection via staged pending bit slot `582` flushed to seen mask slot `580`
- 30-byte key buffer in slots `540..569`
- Trailing-comma rejection and control-byte / bare-CR rejection

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/oracle-db-json-cfg-hdr-pure-gs/oracle_db_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/oracle-db-json-cfg-hdr-pure-gs/oracle_db_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x4F52434C` (`ORCL`)
- Deterministic self-tests: `44/44 PASS` under `env -i PATH=""`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
