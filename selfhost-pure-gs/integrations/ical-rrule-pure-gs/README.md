# ical-rrule-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 5545 iCalendar parser/security validator (`VCALENDAR`/`VEVENT`, CRLF unfolding, text unescaping) and `RRULE` recurrence evaluator (`DAILY`/`WEEKLY`/`MONTHLY`/`YEARLY`, `INTERVAL`, `COUNT`, `UNTIL`, `BYDAY`, anti-DoS recurrence bomb limits).

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, single-use continuation helpers (`fn __l_N(...)`), pure `iterate` loops only.
- **RFC 5545 content-line parser & security guards**:
  - CRLF line unfolding (`\r\n ` and `\r\n\t`).
  - Text unescape (`\n`/`\N`, `\,`, `\;`, `\\`) with rejection of invalid escapes.
  - Rejection of bare `\r` / `\n` injection and truncated/non-CRLF framing.
  - Structural validation of required `BEGIN:VCALENDAR` / `END:VCALENDAR`, `BEGIN:VEVENT` / `END:VEVENT`, `UID`, and `DTSTART`.
- **RRULE evaluator & anti-DoS bounds**:
  - Exact integer calendar arithmetic (Gregorian leap years, month lengths, weekday calculation).
  - Supports `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY` with `INTERVAL`, `COUNT`, `UNTIL`, and `BYDAY`.
  - Anti-DoS cap on `COUNT` and iterations (`1..100`).
  - Fail-closed rejection of invalid `FREQ`, `INTERVAL <= 0`, simultaneous `COUNT` + `UNTIL`, invalid `BYDAY`, and unbounded rules lacking both `COUNT` and `UNTIL`.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  ical_rrule_pure_gs_gate.gs \
  ical_rrule_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- `s[16000..16007]`: `(overall_ok, passed, total=42, first_fail_id, fmt_ok, ical_ok, rrule_ok, magic=1229144396)` (`0x4943414C`, `"ICAL"`).
- `s[4096..4137]`: per-check pass flags (`1..42`).
- `s[4200..4299]`: expanded `YYYYMMDD` occurrences (count in `s[30]`).

## Latest Verification

- Binary: `ical_rrule_pure_gs_gate.elf` (`102666` bytes, SHA-256 `934fa475a1e6c106a0fd6a237056501c92510ff5a1c468b2db80e4a826c0870b`)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `42/42 PASS`, `SUMMARY=(1, 42, 42, 0, 1, 1, 1, 1229144396)`
- 2-run stdout SHA-256 parity: `3d88a71cc025289d2893646313abb6911ab7992b9400b33cfe116b02070f3772`
