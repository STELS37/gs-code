# host-conf-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux `host.conf(5)` (`/etc/host.conf`) resolver configuration files.

## Validated Rules
- Allowlisted directives (case-insensitive): `multi`, `nospoof`, `spoofalert`, `spoof`, `reorder`, `trim`, `order`.
- Boolean values `on`/`off` for `multi`, `nospoof`, `spoofalert`, `reorder`.
- Spoof values `off`, `warn`, `nowarn` for `spoof`.
- Comma-separated DNS domain suffixes for `trim` (leading `.`, valid labels `[A-Za-z0-9-]`, no leading/trailing `-`, label length 1..63).
- Comma-separated resolver sources for `order` (`hosts`, `bind`, `nis`), rejecting duplicates within the same directive.
- Duplicate directive rejection (case-insensitive), missing value rejection, extra token rejection, unknown directive rejection, directive length > 32 rejection, value length >= 128 rejection.
- Full-line and inline `#` comments, `LF`/`CRLF` line endings, bare `CR`, control-byte (< 0x20 except HT/LF/CR), and `DEL` (0x7F) rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 16384,0,0 --region-result`)
- Binary: `host_conf_etc_hdr_pure_gs_gate.elf` (27530 B, sha256 `66d5890e40b2457f964249e4a3457a9e591e7b73b3127c2465c2ab8b7e6d96b3`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS` (20 valid + 24 invalid vectors), 2-run `env -i PATH=""` stdout parity `a3210f1662aeac49771d587cdc3b92a591b488c3204aee33f9911b204c3e08ee` (65,536 B)
- Magic: `1212369478` (`"HCNF"`)
