# json-patch-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing:

- **RFC 6901 JSON Pointer**: `/` token parsing, single-pass `~0` (`~`) / `~1` (`/`) unescaping (`~01` -> `~1`), invalid `~2`/trailing `~` rejection, canonical array index validation (rejects leading zeros `01`, out-of-bounds, and `-` on read).
- **RFC 6902 JSON Patch**: `add` (including array `-` append and indexed insert), `remove`, `replace`, `move`, `copy`, and `test` with full **transactional snapshot rollback** (`DOC <-> SNAP`) on any step error (including failed `test` and cycle `move` into self/descendant).
- **RFC 7396 JSON Merge Patch**: iterative explicit-stack merge (object recursive merge, `null` key deletion, non-object root replacement).
- **Security Guards**: rejects `__proto__`, `constructor`, and `prototype` (prototype pollution), enforces max depth and max ops limits, and detects/rejects duplicate object keys.

All functions follow strict linear `s:ints` discipline (no recursion, single-use `ints` bindings, pure `iterate(...)`).

## Artifacts

- `json_patch_pure_gs_gate.gs` — Pure-GS implementation and deterministic 40-check self-test & negative-tamper/rollback gate.
- `json_patch_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 binary (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for the subsystem files.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/json-patch-pure-gs/json_patch_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/json-patch-pure-gs/json_patch_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `env -i PATH=""` with an `8192`-word (`32768`-byte LE) region input header (`<Q 8192` + zero-filled payload).

## Region ABI (`s[7936..7983]`)

- `s[7936]`: `overall_ok` (`1` = PASS)
- `s[7937]`: `passed` (`40`)
- `s[7938]`: `total` (`40`)
- `s[7939]`: `last_fail` (`0` when all pass)
- `s[7940]`: `ptr_ok` (`1` = PASS)
- `s[7941]`: `patch_ok` (`1` = PASS)
- `s[7942]`: `abi_ver` (`1`)
- `s[7943]`: `magic` (`1246773588` / `0x4A504154`, `"JPAT"`)
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`).
