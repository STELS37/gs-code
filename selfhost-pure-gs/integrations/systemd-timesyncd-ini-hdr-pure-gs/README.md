# systemd-timesyncd-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for systemd-timesyncd `/etc/systemd/timesyncd.conf` INI configuration files.

## Contract
- ASCII only (`LF` / `CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, `>= 0x80`, and inputs `> 2048` bytes).
- Skips blank lines and `#` / `;` comment lines.
- Requires a single `[Time]` section (rejects missing, duplicate, malformed, or unknown sections).
- Rejects `key=value` before `[Time]`, missing `=`, empty keys, unknown keys, and duplicate keys.
- Supported keys and value rules:
  - `NTP`, `FallbackNTP`: space-separated list of `>= 1` hostnames or IPv4 addresses (`[A-Za-z0-9.-]`, alphanumeric start/end per token and label)
  - `RootDistanceMaxSec`: `1..3600`
  - `PollIntervalMinSec`: `16..2048`
  - `PollIntervalMaxSec`: `16..86400`
  - `ConnectionRetrySec`: `1..3600`
  - `SaveIntervalSec`: `1..86400`

## Build & Verification
- Deterministic build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_timesyncd_ini_hdr_pure_gs_gate.gs systemd_timesyncd_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output geometry: `32768` bytes (`8192` little-endian `i32` words), magic `0x54494D45` (`"TIME"`).
- Self-test vectors: `46/46 PASS` (`env -i PATH=""`, 2x reproducible SHA-256 parity).
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `` bytes, SHA-256 ``.
