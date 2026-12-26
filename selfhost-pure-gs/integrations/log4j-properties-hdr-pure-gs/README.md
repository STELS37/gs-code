# log4j-properties-hdr-pure-gs

Pure-GS zero-libc ELF64 Java `log4j2.properties` / `logging.properties` KV configuration validator.

## Validated Rules
- ASCII `LF` / `CRLF` input, blank lines, and `#` / `!` comment lines; rejects empty input, oversized input (`>4096` bytes), and disallowed control bytes.
- Requires at least one valid `key = value` or `key: value` entry.
- Dotted hierarchical keys matching `[A-Za-z_][A-Za-z0-9_]*` segments separated by `.` (no leading/trailing `.` or `..`); rejects duplicate keys.
- Rejects JNDI lookup injection (`${jndi:...}`, case-insensitive) anywhere in values.
- Validates keys ending in `.level` against `{ALL, TRACE, DEBUG, INFO, WARN, ERROR, FATAL, OFF}` (case-insensitive).

## Build & Artifacts
- `log4j_properties_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate`, no nested `iterate`).
- `log4j_properties_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`26442` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, SHA-256 `d18f22c41fd792164e402a634fe60f5aea05779d7e5d78ff03e19e6d87839829`).
- Self-test: `44/44 PASS` (12 valid, 16 structural/key/duplicate/oversized/control rejections, 16 JNDI/level/syntax rejections), magic `0x4C344A50` (`L4JP`).
