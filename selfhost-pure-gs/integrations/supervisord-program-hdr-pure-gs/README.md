# supervisord-program-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Supervisor `supervisord` `[program:x]` INI configs.

- **Allowlisted keys**: `command`, `directory`, `user`, `autostart`, `autorestart`, `startsecs`, `startretries`, `stopwaitsecs`, `stopsignal`, `priority`, `stdout_logfile`, `stderr_logfile`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `=`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `supervisord_program_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x53555050`, `54/54 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
