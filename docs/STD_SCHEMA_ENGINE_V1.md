# `std/schema.gs` — Generalized Declarative Config Schema Engine (v1)

`std/schema.gs` replaces the class of single-use `*-hdr-pure-gs` config validators with one deterministic, zero-libc, pure-GS module covering 5 configuration formats under a single fail-closed ABI.

## Supported Formats & Limits

| Format | ID | `max_bytes` | `max_depth` | `max_keys` | Primary Structural Invariant |
|---|---:|---:|---:|---:|---|
| INI | `1` | `65536` | `2` | `4096` | Balanced `[section]`, valid `key=value`, no orphan header |
| JSON | `2` | `1048576` | `32` | `16384` | Balanced `{}`/`[]`, colon separator, no trailing comma |
| YAML | `3` | `262144` | `16` | `8192` | Space-only indentation (no tab indent), valid mapping |
| TOML | `4` | `262144` | `8` | `4096` | Valid `[table]`, closed quotes, typed value |
| ENV (`key=value`) | `5` | `65536` | `1` | `1024` | POSIX key chars, `=` present, no raw CR/NUL |

## Error Codes (Fail-Closed)

- `0`: valid
- `101`: unknown `format_id` (outside `1..5`)
- `102`: invalid length / truncated buffer (`nbytes <= 0`, `nbytes > avail`, or `nbytes > max_bytes`)
- `103`: invalid key count (`keys < min_keys` or `keys > max_keys`)
- `104`: invalid nesting depth (`depth < 0` or `depth > max_depth`)
- `105`: format-specific structural invariant violation
- `106`: forbidden security/control flag (NUL, duplicate key, unclosed quote, etc.)
- `107`: scalar range/bounds violation (`val < lo` or `val > hi`)
- `201`: unknown CLI opcode

## CLI / ABI v1 (`main(op, a, b, c, d, e)`, `<=6` args per function)

- `op=0`: `std_schema_validate(fmt, nbytes, avail, keys, depth=e/1000, flags_and_err=e%1000)` (`flags_and_err = forbidden*2 + struct_err`)
- `op=1`: `std_schema_max_bytes(fmt)`
- `op=2`: `std_schema_max_depth(fmt)`
- `op=3`: `std_schema_max_keys(fmt)`
- `op=4`: `std_schema_check_range(val, lo, hi)`
- `op=5`: `std_schema_check_keys(keys, min_keys, max_keys)`

## Verification (Zero Derived `.elf` in Git)

Run `python3 scripts/test-std-schema.py`: compiles `std/schema.gs` into `/tmp/gs_schema_test.elf`, verifies `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, runs positive and fail-closed negative checks across all 5 formats, checks `0` duplicate function names and `<=6` arguments per function, and deletes `/tmp/gs_schema_test.elf` upon exit.
