# shepherd-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for GNU Shepherd init service configuration files.

## Rules
- Singleton directives (12): `provides`, `requirement`, `start`, `stop`, `respawn`, `respawn-limit`, `respawn-delay`, `one-shot`, `working-directory`, `environment-variables`, `user`, `group`
- Supports `#` and `;` comments, `LF`/`CRLF` line endings, blank lines, and multi-space separators
- Rejects unknown directives, missing arguments, duplicate singleton directives (via staged pending bit slot flushed at EOL), bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `49/49 PASS` (`MAGIC=0x53485044`)
- ELF64 size: `65818` bytes
- ELF64 SHA-256: `b30666cecb1ac08fc9b1eb30e9513ec5c2f3cece9077aedcc390c5974c67bdd1`
- 2-run runtime parity SHA-256: `358ebf0dba6e65dc3bcfd5e084d0b78ef185ded23c2a355e12f717c04e93a0f1`
