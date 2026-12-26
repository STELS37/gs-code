# nodemon-service-hdr-pure-gs

Pure-GS static zero-libc ELF64 Nodemon Node.js service watcher config validator.

- **Magic**: `0x4E444D4E` (`NDMN`)
- **Allowlisted keys (12)**: `watch`, `ext`, `ignore`, `exec`, `execMap`, `delay`, `env`, `restartable`, `verbose`, `colours`, `signal`, `legacyWatch`
- **Rules**: `#` comments, `LF`/`CRLF`, optional spaces around `:`, duplicate key rejection via staged pending slot `2003` -> `2002`, control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Self-tests**: 54 deterministic vectors (32 positive, 22 negative) run inside `env -i PATH=""`.
- **Build**: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
