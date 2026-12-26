# systemd-user-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `/etc/systemd/user.conf` (`systemd-user.conf(5)`).

## Rules Verified

- Section restricted strictly to `[Manager]` (required, no duplicates).
- Allowlisted keys: `LogLevel` (`emerg|alert|crit|err|warning|notice|info|debug`), `LogTarget` (`console|journal|kmsg|journal-or-kmsg|null`), `DefaultStandardOutput`/`DefaultStandardError` (`inherit|null|tty|journal|kmsg|journal+console|kmsg+console`), booleans (`LogColor`, `LogLocation`, `LogTime`, `DumpCore`, `ShowStatus`, `DefaultCPUAccounting`, `DefaultMemoryAccounting`, `DefaultTasksAccounting`), and non-empty directives (`DefaultTimerAccuracySec`, `DefaultTimeoutStartSec`, `DefaultTimeoutStopSec`, `DefaultRestartSec`, `DefaultLimitNOFILE`, `DefaultLimitNPROC`, `ManagerEnvironment`).
- Supports `#` and `;` comments, blank lines, and `LF`/`CRLF` line endings (bare `CR` rejected).
- Rejects keys before section, unknown keys, missing `=`, empty values, invalid enums/booleans, control bytes, and empty/oversized (`> 256` bytes) inputs.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/systemd-user-conf-hdr-pure-gs/systemd_user_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-user-conf-hdr-pure-gs/systemd_user_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x55535243` (`"USRC"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: ``
