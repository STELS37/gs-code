# launchd-plist-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for macOS `launchd.plist(5)` key/value configuration files.

## Rules
- Singleton keys (12): `Label`, `Program`, `ProgramArguments`, `RunAtLoad`, `KeepAlive`, `WorkingDirectory`, `UserName`, `GroupName`, `StandardOutPath`, `StandardErrorPath`, `StartInterval`, `EnvironmentVariables`
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and optional spaces around `=`
- Rejects unknown keys, duplicate singleton keys (via staged pending bit slot flushed at EOL), missing/empty values, bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `51/51 PASS` (`MAGIC=0x4C4E4344`)
- ELF64 size: `76010` bytes
- ELF64 SHA-256: `33b60f96e5bfe3bcb561212aab17df6d2c5b3012042d56ea160e574bc0622b30`
- 2-run runtime parity SHA-256: `7944634282d5909a570f92e31c5f3ed611d020259e7c48eb7d8e6cd1cddbae62`
