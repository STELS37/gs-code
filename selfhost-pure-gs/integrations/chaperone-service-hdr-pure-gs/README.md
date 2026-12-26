# chaperone-service-hdr-pure-gs

Pure-GS static zero-libc ELF64 Chaperone container process manager service config validator.

- **Magic**: `0x43485052` (`CHPR`)
- **Allowlisted keys (12)**: `command`, `service_groups`, `directory`, `env_inherit`, `env_set`, `env_unset`, `uid`, `gid`, `restart`, `restart_delay`, `startup_pause`, `kill_signal`
- **Rules**: `#` comments, `LF`/`CRLF`, optional spaces around `:`, duplicate key rejection via staged pending slot `2003` -> `2002`, control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Self-tests**: 54 deterministic vectors (32 positive, 22 negative) run inside `env -i PATH=""`.
- **Build**: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
