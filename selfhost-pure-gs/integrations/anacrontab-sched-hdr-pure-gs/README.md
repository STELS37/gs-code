# anacrontab-sched-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Linux `/etc/anacrontab` scheduler validator.

## Validation Scope

- ASCII line framing (`LF` / `CRLF`), blank lines, `#` comment lines, and at least 1 valid job row.
- Oversized input rejection (`len > 512`) and disallowed control-byte rejection (`NUL`, non-tab/LF/CRLF control bytes, `DEL`, bare `CR`).
- Environment assignments (`NAME=VALUE`): validates `SHELL`, `PATH`, `MAILTO`, `RANDOM_DELAY` (`0..1440`), and `START_HOURS_RANGE` (`H1-H2` with `0 <= H1 < H2 <= 24`).
- Job rows: `<period> <delay> <job-id> <command>` where `period` is `1..3650` or `@daily`/`@weekly`/`@monthly`, `delay` is `0..1440`, `job-id` matches `[A-Za-z0-9._-]+` (unique across rows), and `command` is non-empty printable ASCII.
- Duplicate `job-id` detection via 3 independent 31-bit polynomial hashes + length (up to 32 jobs).

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/anacrontab-sched-hdr-pure-gs/anacrontab_sched_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/anacrontab-sched-hdr-pure-gs/anacrontab_sched_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Region ABI

- Geometry: `8192` `i32` words (`32768` bytes LE), stdin `u64(8192) + 32768B`.
- `s[7936..7943]`: `(overall_ok, passed=44, total=44, last_fail=999, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=0x414E4352)`.
- `s[7944..7987]`: 44 per-check PASS(1)/FAIL(0) flags.
