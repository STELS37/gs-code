# s6-svscan-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for skarnet s6 `s6-svscan` supervision directory configs.

- **Allowlisted keys**: `ScanDir`, `NotifyFD`, `CatchAll`, `SignalFIFO`, `CrashAction`, `FinishAction`, `MaxServices`, `TimeoutStop`, `LogDir`, `User`, `Group`, `Debug`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `:`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `s6_svscan_conf_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x53365356`, `54/54 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
