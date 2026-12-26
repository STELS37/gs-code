# journald-conf-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for systemd-journald `/etc/systemd/journald.conf` INI configuration files.

## Contract
- ASCII only (`LF` / `CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, and `>= 0x80`).
- Skips blank lines and `#` / `;` comment lines.
- Requires a single `[Journal]` section (rejects missing, duplicate, malformed, or unknown sections).
- Rejects `key=value` before `[Journal]`, missing `=`, empty keys, unknown keys, and duplicate keys.
- Supported keys and value rules:
  - `Storage`: `volatile`, `persistent`, `auto`, `none`
  - `Compress`, `Seal`, `ForwardToSyslog`, `ForwardToConsole`: `yes`, `no`
  - `SplitMode`: `uid`, `none`
  - `RateLimitBurst`: integer `0..100000`
  - `SystemMaxUse`, `RuntimeMaxUse`: positive integer (`1..2147483647`) with optional `K`, `M`, `G`, or `T` suffix
  - `MaxLevelStore`: `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`

## Build & Verification
- Deterministic build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile journald_conf_ini_hdr_pure_gs_gate.gs journald_conf_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output geometry: `32768` bytes (`8192` little-endian `i32` words), magic `0x4A524E4C` (`"JRNL"`).
- Self-test vectors: `46/46 PASS` (`env -i PATH=""`, 2x reproducible SHA-256 parity).
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `` bytes, SHA-256 ``.
