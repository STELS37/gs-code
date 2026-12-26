# finit-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Finit `/etc/finit.conf` init daemon configuration files.

## Rules
- Repeatable directives (6): `run`, `task`, `service`, `tty`, `include`, `set`
- Singleton directives (6): `runlevel`, `host`, `network`, `log`, `cgroups`, `rlimit` (duplicate rejected via staged pending bit slot flushed at EOL)
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and multi-space separators
- Rejects unknown directives, missing arguments, duplicate singleton directives, bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `46/46 PASS` (`MAGIC=0x46494E54`)
- ELF64 size: `60058` bytes
- ELF64 SHA-256: `e916674639a54ead139d34d9b9f8b6d4992ffab62ed7680516a7381525e67366`
- 2-run runtime parity SHA-256: `c34d07198db85049f8a576eb111ea19374a1ee49487cbbe515c0c6585e342938`
