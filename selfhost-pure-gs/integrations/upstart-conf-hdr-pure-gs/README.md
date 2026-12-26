# upstart-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Upstart init job `.conf` configuration files.

## Rules
- Repeatable directives (3): `env`, `limit`, `respawn`
- Singleton directives (9): `description`, `author`, `start`, `stop`, `exec`, `script`, `chdir`, `setuid`, `setgid` (duplicate rejected via staged pending bit slot flushed at EOL)
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and multi-space separators
- Rejects unknown directives, missing arguments, duplicate singleton directives, bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `48/48 PASS` (`MAGIC=0x55505354`)
- ELF64 size: `61914` bytes
- ELF64 SHA-256: `af163ebb5fca60d1ea655797416c259b8733c6e05b107b8100a3c9434685be48`
- 2-run runtime parity SHA-256: `d7505ca0cceb021c1dc4fd3491ae290149dcbf45c9c3e90275c70991dcb365ae`
