# systemd-timer-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux systemd `*.timer` unit INI headers.

## Scope

- Allowed sections: `[Unit]`, `[Timer]`, `[Install]` (requires `[Timer]`; rejects unknown, unclosed, and duplicate sections).
- Allowlisted `[Timer]` keys (12): `OnBootSec`, `OnActiveSec`, `OnStartupSec`, `OnUnitActiveSec`, `OnUnitInactiveSec`, `OnCalendar`, `AccuracySec`, `RandomizedDelaySec`, `Persistent`, `WakeSystem`, `RemainAfterElapse`, `Unit` (rejects unknown and duplicate `[Timer]` keys).
- Duration keys require leading ASCII digits with optional valid unit suffix (`s`, `m`, `h`, `d`, `w`, `ms`, `us`, `ns`, `sec`, `min`, `hr`, `day`, `week`) and no internal whitespace.
- Boolean keys (`Persistent`, `WakeSystem`, `RemainAfterElapse`) accept `true|false|yes|no|0|1`.
- `OnCalendar` requires non-empty printable ASCII.
- `Unit` requires `[A-Za-z0-9:_@.-]+` (no `..`, no internal whitespace) ending in `.service`, `.target`, `.timer`, `.socket`, `.path`, or `.mount`.
- Supports `#` and `;` comments, blank lines, and `LF`/`CRLF`; rejects bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, missing `=`, and empty/oversized (`> 240` B) inputs.

## Verification

- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_timer_ini_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `46/46 PASS` (23 valid + 23 invalid, magic `0x53544D52` `"STMR"`)
- Runtime 2-run stdout parity (`env -i PATH=""`): ``
