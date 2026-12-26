# systemd-service-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `systemd.service(5)` INI unit files.

## Scope

- Allowed sections: `[Unit]`, `[Service]`, `[Install]` (requires `[Service]`; rejects unknown, unclosed, and duplicate sections).
- Allowlisted keys (15):
  - `[Unit]`: `Description`, `After`, `Requires`, `Wants`.
  - `[Service]`: `Type` (`simple|exec|forking|oneshot|dbus|notify|idle`), `ExecStart`, `ExecStop`, `ExecReload`, `Restart` (`no|on-success|on-failure|on-abnormal|on-watchdog|on-abort|always`), `RestartSec`, `User`, `Group`, `WorkingDirectory`, `Environment`.
  - `[Install]`: `WantedBy`.
  - Rejects unknown and duplicate keys across all sections.
- Supports `#` and `;` comments, blank lines, and `LF`/`CRLF`; rejects bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, missing `=`, keys before any section, and empty/oversized (`> 240` B) inputs.

## Verification

- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_service_ini_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `48/48 PASS` (24 valid + 24 invalid, magic `0x53535643` `"SSVC"`)
- Runtime 2-run stdout parity (`env -i PATH=""`): ``
