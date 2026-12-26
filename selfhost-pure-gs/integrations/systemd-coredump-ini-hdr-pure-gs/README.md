# systemd-coredump-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for systemd-coredump `/etc/systemd/coredump.conf` INI configuration files.

## Contract
- ASCII only (`LF` / `CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, `>= 0x80`, and inputs `> 2048` bytes).
- Skips blank lines and `#` / `;` comment lines.
- Requires a single `[Coredump]` section (rejects missing, duplicate, malformed, or unknown sections).
- Rejects `key=value` before `[Coredump]`, missing `=`, empty keys, unknown keys, and duplicate keys.
- Supported keys and value rules:
  - `Storage`: `none`, `external`, `journal`
  - `Compress`: `yes`, `no`
  - `ProcessSizeMax`, `ExternalSizeMax`, `JournalSizeMax`, `KeepFree`, `MaxUse`: non-negative integer (`0..2147483647`) or positive integer with optional `K`, `M`, `G`, or `T` suffix

## Build & Verification
- Deterministic build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_coredump_ini_hdr_pure_gs_gate.gs systemd_coredump_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output geometry: `32768` bytes (`8192` little-endian `i32` words), magic `0x434F5245` (`"CORE"`).
- Self-test vectors: `46/46 PASS` (`env -i PATH=""`, 2x reproducible SHA-256 parity).
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `` bytes, SHA-256 ``.
