# dumb-init-service-hdr-pure-gs

Pure-GS static zero-libc ELF64 dumb-init PID-1 init/service config validator.

- **Magic**: `0x444D4249` (`DMBI`)
- **Allowlisted keys (12)**: `single_child`, `rewrite`, `verbose`, `setsid`, `command`, `args`, `working_dir`, `env_file`, `stop_signal`, `timeout`, `pid_file`, `log_file`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, optional spaces around `:`, duplicate key rejection via staged pending slot `2003` -> `2002`, control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Self-tests**: 54 deterministic vectors (32 positive, 22 negative) run inside `env -i PATH=""`.
- **Build**: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
