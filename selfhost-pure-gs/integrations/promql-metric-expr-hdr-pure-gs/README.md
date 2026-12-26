# promql-metric-expr-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Prometheus PromQL metric selectors, label matchers (`=`, `!=`, `=~`, `!~`), range vector durations (`[5m]`, `[1h]`), balanced delimiters, and allowlisted aggregation/function calls.

## Validated Rules
- Printable ASCII (`0x20..0x7E`) plus `\t`, `\n`, `\r` (rejects control bytes and non-ASCII).
- Non-empty query expression.
- Metric identifier `[a-zA-Z_:][a-zA-Z0-9_:]*`.
- Label selectors `{name op "val", ...}` with label name `[a-zA-Z_][a-zA-Z0-9_]*`, operator in `{"=", "!=", "=~", "!~"}`, and properly terminated double-quoted values (with `\` escapes).
- Range vector durations `[<positive_int>(s|m|h|d|w|y)]` (rejects empty `[]`, zero `0s`, negative, overflow, invalid units).
- Balanced `()`, `{}`, `[]` delimiters (nesting depth `<= 16`).
- Allowlisted aggregation/function calls (`sum`, `avg`, `min`, `max`, `count`, `rate`, `irate`, `increase`, `histogram_quantile`) with optional `by (...)` / `without (...)`.

## Files
- `promql_metric_expr_hdr_pure_gs_gate.gs` — Pure-GS S1 validator & 44-vector self-test gate.
- `promql_metric_expr_hdr_pure_gs_gate.elf` — Deterministically compiled static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/promql-metric-expr-hdr-pure-gs/promql_metric_expr_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/promql-metric-expr-hdr-pure-gs/promql_metric_expr_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Runtime ABI: stdin is `u64le(8192)` + `32768` zero bytes; stdout is `32768` bytes (`8192 x int32le`).
- `slot[0]` = `0x50524f4d` (`"PROM"`)
- `slot[1]` = `PASS` (44)
- `slot[2]` = `FAIL` (0)
- `slot[3]` = `TOTAL` (44)
- `slot[4]` = `ALL_OK` (1)
- `slot[300..343]` = per-vector pass flags (sum = 44)
