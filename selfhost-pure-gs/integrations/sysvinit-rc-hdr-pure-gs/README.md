# sysvinit-rc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for SysVinit `rc` / LSB init-script header configs.

- **Allowlisted keys**: `Provides`, `Required-Start`, `Required-Stop`, `Should-Start`, `Default-Start`, `Default-Stop`, `Short-Description`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `:`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `sysvinit_rc_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x53595356`, `51/51 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
