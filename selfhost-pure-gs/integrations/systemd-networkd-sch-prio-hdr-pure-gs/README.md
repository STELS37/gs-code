# systemd-networkd-sch-prio-hdr-pure-gs

Pure-GS static zero-libc ELF64 `systemd.network(5)` / `tc` `[PRIO]` (`sch_prio`) INI validator gate.

- Pivoted from already-existing `systemd-networkd-hhf-hdr-pure-gs` and `systemd-networkd-pfifo-head-drop-hdr-pure-gs`.
- Allowlisted keys: `Parent`, `Handle`, `Bands`.
- Magic: `0x5052494F` (`"PRIO"`).
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` parity SHA-256: `5b69e5815f47134bd27b6d94f3276742135e73dfd20a5a28f8d891f01ce9f854`.
- Binary: `59546` bytes, SHA-256: `54828be5cc7b5cad605142ec3b99b8281593062584bd7cb2cb074be688bd88d9`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`.
