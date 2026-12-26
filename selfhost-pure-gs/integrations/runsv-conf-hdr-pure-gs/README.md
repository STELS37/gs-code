# runsv-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for runit `runsv` service directory config/metadata files.

- **Allowlisted keys**: `Service`, `Command`, `User`, `Group`, `EnvDir`, `LogDir`, `Down`, `Timeout`, `CheckCmd`, `RestartOnExit`, `MemoryLimit`, `PidFile`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `:`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `runsv_conf_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x52535643`, `54/54 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
