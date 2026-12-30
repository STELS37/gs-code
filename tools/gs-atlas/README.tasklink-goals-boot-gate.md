# gs_tasklink_goals_boot_gate.gs

Zero-libc pure-GS 5-part agent boot gate + `roadmap<->tasks` link validator + `goals_count: u32` header check (`atlas.v2` `header[60..64)`).

## Build (Native O32, DET=2/2)

```sh
/usr/local/libexec/gs/gs_o32_backend.elf emit /tmp/abg-cache tools/gs-atlas/gs_tasklink_goals_boot_gate.gs
/usr/local/libexec/gs/gs_chunk_cache.elf link-verify /tmp/abg-cache /tmp/abg-cache/*.o32c /tmp/gs_tasklink_goals_boot_gate.elf
```

## Frame Layout (stdin, little-endian)

- Bytes `0..64`: 64-byte frame header (`mode`, `hdr_len`, `v2_len`, `c_len`, `p_len`, `m_len`, `exp_c`, `exp_p`, `exp_m`, `rm_max`, `t_cnt`, `exp_open`, `exp_goals`)
- Followed by `hdr`, `atlas.v2.bin`, `fn-cards`, `error-playbook`, `project-manifest.v2`, and `t_cnt` 8-byte `(rm_ref, status)` task link records.

## Invariants

- Strict arity: all `fn` params `<= 6`, all `iterate()` nargs `<= 6`.
- Zero-libc W^X (`RWE=0`, `INTERP=0`, `NEEDED=0`, `OPENS=0`, `STATS=0`, `BRKS=0`, `WRITES=1`).
- Fail-closed `RC=1` on `GOALS_COUNT_DRIFT`, `ORPHAN_TASK_REF`, `OPEN_TASK_MISMATCH`, `BAD_V2_HDR`, `INTERNAL_LEAK`, `MANIFEST_HASH_DRIFT`, and `MISSING_MANIFEST`.
