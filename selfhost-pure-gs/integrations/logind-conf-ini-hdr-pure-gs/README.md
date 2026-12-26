# logind-conf-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for systemd-logind `/etc/systemd/logind.conf` INI configuration files.

## Contract
- ASCII only (`LF` / `CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, `>= 0x80`, and inputs `> 2048` bytes).
- Skips blank lines and `#` / `;` comment lines.
- Requires a single `[Login]` section (rejects missing, duplicate, malformed, or unknown sections).
- Rejects `key=value` before `[Login]`, missing `=`, empty keys, unknown keys, and duplicate keys.
- Supported keys and value rules:
  - `HandlePowerKey`, `HandleLidSwitch`, `HandleRebootKey`, `IdleAction`: `ignore`, `poweroff`, `reboot`, `halt`, `kexec`, `suspend`, `hibernate`, `hybrid-sleep`, `lock`
  - `IdleActionSec`: non-negative integer with optional `s`, `m`, `h`, `d`, or `w` suffix
  - `KillUserProcesses`: `yes`, `no`
  - `InhibitDelayMaxSec`: `1..86400` (or positive integer with optional `s`, `m`, `h`, `d`, `w` suffix)
  - `HoldoffTimeoutSec`: `0..86400` (or non-negative integer with optional `s`, `m`, `h`, `d`, `w` suffix)
  - `UserTasksMax`: `infinity` or positive integer `1..2147483647`
  - `NAutoVTs`: integer `0..63`

## Build & Verification
- Deterministic build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile logind_conf_ini_hdr_pure_gs_gate.gs logind_conf_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output geometry: `32768` bytes (`8192` little-endian `i32` words), magic `0x4C4F4749` (`"LOGI"`).
- Self-test vectors: `46/46 PASS` (`env -i PATH=""`, 2x reproducible SHA-256 parity).
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `` bytes, SHA-256 ``.
