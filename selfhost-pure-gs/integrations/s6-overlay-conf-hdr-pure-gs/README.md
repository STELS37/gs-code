# s6-overlay-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for s6-overlay v3 init service configuration files.

## Rules
- Singleton directives (12): `type`, `up`, `down`, `run`, `finish`, `producer-for`, `consumer-for`, `pipeline-name`, `timeout-up`, `timeout-down`, `max-death-tally`, `notification-fd`
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and multi-space separators
- Rejects unknown directives, missing arguments, duplicate singleton directives (via staged pending bit slot flushed at EOL), bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `50/50 PASS` (`MAGIC=0x53364F56`)
- ELF64 size: `68666` bytes
- ELF64 SHA-256: `06d0860653868792e5149ef9d0af1926053a5ed2a2f065966484d181e6cdab25`
- 2-run runtime parity SHA-256: `06454e9d04453ac4295d3df9f62508e92c94b28bc2976b346dc1979f10ca11e4`
