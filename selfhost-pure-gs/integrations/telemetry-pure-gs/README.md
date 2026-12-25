# Pure-GS Telemetry Subsystem (Prometheus/OpenMetrics + W3C TraceContext / OTLP)

Standalone deterministic zero-libc Pure-GS telemetry parser, encoder, and validator under `selfhost-pure-gs/integrations/telemetry-pure-gs/` (no changes to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`; zero `.sh`, `.py`, `.mjs`, or `.c` files).

## Artifacts

- `telemetry_pure_gs_gate.gs` — strict linear `s:ints` implementation (no recursion, no linear binding reuse) + 32-check deterministic self-test & negative-tamper gate.
- `telemetry_pure_gs_gate.elf` — compiled standalone ELF64 binary (`72794` bytes, `sha256: 5da48c89600388041f0b377bdba7f058ec6f78478e9a583efdd2497607745ba5`).
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/telemetry-pure-gs/telemetry_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/telemetry-pure-gs/telemetry_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Determinism: `DET=true` (2 independent compiles produce identical `72794`-byte ELF64)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""` with `<Q 8192` + 32,768 zero bytes on stdin:
  - Exit code: `0`
  - 2-run output SHA-256 parity: `eb51dfe509eaa7c8c6605d97bba38de11bbf530278373b2956fcb0ecdba71916` (`PARITY=True`)
  - Summary words `s[7936..7943]`: `(1, 32, 32, 0, 1, 1, 1, 1413827661)` (`magic = 0x54454C4D "TELM"`, `abi_ver = 1`)
  - Result: **`PASS=32/32`** (`prom_ok=1`, `otlp_ok=1`)

## Coverage (32 checks)

- **Prometheus / OpenMetrics (18 checks, `prom_ok=1`)**:
  - `# HELP` and `# TYPE` (`counter`, `gauge`, `histogram`, `summary`) parsing and invalid-type rejection
  - Metric name & label name validation (digit-start rejection, `:` and `_` allowed)
  - Label value escaping (`\"`, `\\`, `\n`) and rejection of invalid escapes (`\x`) and CRLF injection (`\r`/`\n`)
  - Duplicate label detection and limit enforcement
  - Numeric sample values, timestamps, `NaN`/`Inf` misuse rejection
  - Histogram bucket `le` ascending monotonicity and required `+Inf` terminal bucket
  - Deterministic Prometheus line encoder
- **W3C TraceContext & OTLP/JSON Envelope (14 checks, `otlp_ok=1`)**:
  - `traceparent` format `00-<32-hex-trace-id>-<16-hex-span-id>-<2-hex-flags>`
  - Reject all-zero `trace_id`/`span_id`, bad version `ff`/non-`00`, uppercase hex, trailing garbage
  - `tracestate` member parsing and duplicate/CRLF rejection
  - OTLP/JSON span/metric envelope validation (`startTime <= endTime`, attribute count cap, required fields)

## Region ABI (`8192` i32 words = `32768` bytes LE)

- `s[0..1023]`: Input byte buffer (1 byte per i32 word, masked `& 255`)
- `s[1024..1055]`: Parsed fields & error code (`s[1024]`: `0=OK`, `1..20` specific errors)
- `s[1536..1791]`: Scratch slots and key offset/length tables
- `s[2048..3071]`: Encoder output buffer
- `s[7936..7943]`: Summary tuple `(overall_ok, passed, total, last_fail, prom_ok, otlp_ok, abi_ver, magic)`
- `s[7944..7975]`: Per-check `PASS(1)/FAIL(0)` flags for checks `1..32`
