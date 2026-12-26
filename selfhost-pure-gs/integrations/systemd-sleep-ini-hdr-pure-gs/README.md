# systemd-sleep-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/systemd/sleep.conf` INI configuration files.

## Validated Rules
- Single `[Sleep]` section required; rejects unknown sections, malformed headers, trailing characters, and duplicate `[Sleep]` sections.
- Allowlisted keys (11): `AllowSuspend`, `AllowHibernation`, `AllowSuspendThenHibernate`, `AllowHybridSleep`, `SuspendMode`, `SuspendState`, `HibernateMode`, `HibernateState`, `HybridSleepMode`, `HybridSleepState`, `HibernateDelaySec`.
- Rejects keys outside `[Sleep]`, missing `=`, unknown keys, and duplicate keys.
- Boolean syntax (`Allow*`): `yes|no`, `true|false`, `0|1` (single token).
- Mode tokens (`*Mode`): space-separated `platform`, `shutdown`, `reboot`, `suspend`, `test_resume`.
- State tokens (`*State`): space-separated `mem`, `standby`, `freeze`, `disk`.
- Duration syntax (`HibernateDelaySec`): non-empty digits with optional unit (`s`, `sec`, `m`, `min`, `h`, `hr`, `d`, `day`, `days`, `ms`, `us`, `w`, `week`).
- Supports `#` and `;` full-line comments, blank lines, and `LF`/`CRLF` line endings; rejects bad control bytes (`< 32` except `\t`/`\n`/`\r`, or `>= 127`), empty input, and inputs `> 256` bytes.

## Artifacts
- `systemd_sleep_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_sleep_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x534C5043 ("SLPC"), pass_count, total_tests=46, ok_flag, err_flag]`.
