# s6-supervise-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for skarnet s6 `s6-supervise` service instance configs.

- **Allowlisted keys**: `ServiceDir`, `RunCmd`, `FinishCmd`, `NotificationFD`, `Down`, `TimeoutFinish`, `TimeoutKill`, `MaxDeathTally`, `LockFD`, `User`, `Group`, `Debug`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `:`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `s6_supervise_conf_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x53365350`, `54/54 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
