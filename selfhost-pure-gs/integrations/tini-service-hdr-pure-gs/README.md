# tini-service-hdr-pure-gs

Pure-GS static zero-libc ELF64 Tini PID-1 init/service config validator.

- **Magic**: `0x54494E49` (`TINI`)
- **Allowlisted keys (12)**: `subreaper`, `verbosity`, `kill_process_group`, `remap_exit_code`, `parent_death_signal`, `command`, `args`, `working_dir`, `env_file`, `stop_signal`, `timeout`, `log_file`
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, optional spaces around `:`, duplicate key rejection via staged pending slot `2003` -> `2002`, control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Self-tests**: 54 deterministic vectors (32 positive, 22 negative) run inside `env -i PATH=""`.
- **Build**: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
