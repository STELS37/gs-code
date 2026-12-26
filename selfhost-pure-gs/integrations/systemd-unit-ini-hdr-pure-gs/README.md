# systemd-unit-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for systemd `.service` / `.timer` / `.socket` unit file INI syntax and directives.

## Checks
- ASCII input (`1..512` bytes, `LF`/`CRLF`), `#` and `;` comment lines, blank lines; rejects control bytes (except `\t`, `\n`, `\r`).
- Sections: requires `[Unit]` and at least one of `[Service]`, `[Timer]`, `[Socket]`; allows `[Install]`; rejects unclosed `[`, trailing junk after `]`, unknown sections, and duplicate section headers.
- Directives: rejects assignments outside sections, missing `=`, empty keys, and keys not matching `[A-Za-z][A-Za-z0-9]*`.
- `[Service]` directives:
  - `Type=` in `{simple, exec, forking, oneshot, dbus, notify, idle}`
  - `Restart=` in `{no, on-success, on-failure, on-abnormal, on-watchdog, on-abort, always}`
  - Requires non-empty `ExecStart=` (unless `Type=oneshot` or non-empty `ExecStop=` is present).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-unit-ini-hdr-pure-gs/systemd_unit_ini_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-unit-ini-hdr-pure-gs/systemd_unit_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Output header at `s[0..4]`: `MAGIC=0x53595344` (`"SYSD"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
