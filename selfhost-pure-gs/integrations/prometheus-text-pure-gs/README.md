# Prometheus Exposition 0.0.4 / OpenMetrics 1.0.0 Text Format Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/prometheus-text-pure-gs/` implementing:

- **Strict grammar parser**: metric names `[a-zA-Z_:][a-zA-Z0-9_:]*`, label names `[a-zA-Z_][a-zA-Z0-9_]*` (rejecting `:` in label names), label value escapes limited strictly to `\\`, `\"`, and `\n`, inline O(1)-per-byte float FSM (including `NaN`, `Inf`, `+Inf`, `-Inf`, scientific notation), bounded integer timestamps (`<= 13` digits), and `# HELP` / `# TYPE` / `# UNIT` / `# EOF` metadata lines.
- **`# TYPE` allowlist & conflict detection**: accepts only `counter`, `gauge`, `histogram`, `summary`, `untyped`; rejects unknown types and conflicting `# TYPE` declarations for the same metric name (allows identical duplicate declarations).
- **OpenMetrics 1.0.0 `# EOF` mode**: requires `# EOF` terminator when enabled and rejects trailing samples or non-whitespace after `# EOF`.
- **Security guards**: duplicate label rejection (unrolled 16-slot exact comparison), label count cap (`<= 16`), sample count cap, line count cap, line length cap (`<= 256` B), control byte / CR (`\r`) smuggling rejection, malformed float and negative timestamp rejection.

Implemented with strictly linear `s:ints` (per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, **zero nested `iterate`** (single flat state-machine loop across all 42 test cases), zero external imports, and zero modifications to `std/`.

## Build & Artifacts

Compile command:

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/prometheus-text-pure-gs/prometheus_text_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/prometheus-text-pure-gs/prometheus_text_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `prometheus_text_pure_gs_gate.gs` |  | `` |
| `prometheus_text_pure_gs_gate.elf` |  | `` |

ELF properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification

Executed twice under `env -i PATH=""` with 8192-int zeroed input region (`struct.pack('<Q', 8192) + bytes(32768)`):

- **Result**: `42/42 PASS` (`first_fail=0`)
- **Group 1 (checks 1–16)**: valid Prometheus 0.0.4 grammar, colons/underscores, labels, trailing comma, escapes, empty braces, `+Inf`/`-Inf`/`NaN`, scientific notation, timestamps, comments/blank lines — `g1_ok=1`
- **Group 2 (checks 17–28)**: `# HELP`, `# TYPE` allowlist (`counter`/`gauge`/`histogram`/`summary`/`untyped`), `# UNIT`, identical duplicate `# TYPE`, OpenMetrics `# EOF`, invalid `# TYPE`, conflicting `# TYPE`, missing `# EOF`, data after `# EOF` — `g2_ok=1`
- **Group 3 (checks 29–42)**: duplicate label, 17-label cap overflow, sample cap, line cap, CR smuggling, control byte `0x01`, invalid metric name, invalid label name (`:`), invalid escape (`\t`), unterminated quote, malformed floats (`12.34.56`, `1e+`), negative timestamp, invalid `# TYPE` metric name — `g3_ok=1`
- **Summary ABI** (`s[7936..7943]`): `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1347571540)`
- **Per-check flags**: `s[7944..7985]` (all `1`)
- **2-run output SHA-256 parity**: `626775de22b277e3d6e17042e568583d925d0b29567914981d3d789bee79487a` (`rc=[0, 0]`, `1.2–11.8 ms`)
