# crontab-vixie-sched-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 Vixie/POSIX crontab 5-field schedule expression and `@macro` header validator gate.

## Validated Rules
- ASCII printable framing (`0x20..0x7E`), `LF` / `CRLF` line endings, `#` comments, and `KEY=VALUE` environment assignments (requires `>= 1` job line).
- 5-field numeric cron (`min` `0..59`, `hr` `0..23`, `dom` `1..31`, `mon` `1..12`, `dow` `0..7`) supporting `*`, `n`, `a-b` (`a <= b`), `*/s` (`s >= 1`), `n/s`, `a-b/s`, and comma lists.
- Special macros: `@reboot`, `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`, `@midnight`, `@hourly`, each followed by whitespace and a non-empty command string.
- Rejects out-of-range field values, reversed ranges, zero/missing step `/0`, trailing commas, missing command, unknown `@macro`, malformed env assignments, control bytes, `DEL`, and lone `CR`.

## Verification
- Build: `env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/crontab-vixie-sched-hdr-pure-gs/crontab_vixie_sched_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/crontab-vixie-sched-hdr-pure-gs/crontab_vixie_sched_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF: `515290` bytes, `SHA-256: ee7f388c3414133b01c1dd2622f294f1b3983e0be8685dc2ae3348c73712f43b`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (`magic=0x43524f4e`, `"CRON"`), 2-run parity under `env -i PATH=""`: `ac372d8aefff4335ee1de6267b97edca66ae427d21c0741a4b0033ac1458c10c`
