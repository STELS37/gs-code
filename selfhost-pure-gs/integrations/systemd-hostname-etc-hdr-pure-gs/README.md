# systemd-hostname-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/hostname` (RFC 1123 hostname / FQDN specification).

## Specification & Rules
- Single non-empty hostname label or FQDN, total length `1..253` bytes
- Labels separated by `.`, each label `1..63` characters from `[A-Za-z0-9-]`
- No leading or trailing `-` in any label
- No leading `.`, trailing `.`, or consecutive `..`
- Optional `#` comment lines and blank lines
- `LF` and `CRLF` line endings accepted; bare `CR`, control bytes, whitespace in/around hostnames, and non-ASCII rejected
- Multiple hostname lines rejected

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_hostname_etc_hdr_pure_gs_gate.elf` (`56490` bytes, SHA-256 `1b945db474da255a90c893809c1e5f8f858cc8e47b10139ac8133482c43d1831`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x484F5354` (`"HOST"`)
- Self-tests: `46/46 PASS` (22 valid including 63-char label & 253-char FQDN; 24 invalid including 64-char label, 254-char FQDN, multiple lines, leading/trailing `-`/`.`, `..`, bare `CR`, control bytes, non-ASCII, empty/comments-only)
