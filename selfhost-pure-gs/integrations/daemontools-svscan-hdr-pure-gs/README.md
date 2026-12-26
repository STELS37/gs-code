# daemontools-svscan-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for djb daemontools `svscan`/`supervise` service configs.

- **Allowlisted keys**: `ServiceDir`, `SuperviseDir`, `LogDir`, `RunCmd`, `EnvDir`, `SetuidGid`, `Softlimit`, `Down`, `MaxOpen`, `Timeout`, `Debug`, `Flags`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `:`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `daemontools_svscan_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x44545356`, `54/54 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
