# systemd-bootchart-conf-hdr-pure-gs

Standalone pure-GS zero-libc `bootchart.conf(5)` `/etc/systemd/bootchart.conf` INI validator gate.

- **Required section**: `[Bootchart]` (rejects missing/unknown/duplicate sections and keys before section)
- **Allowlisted keys**: `Samples` (`1..10000`), `Frequency` (`1..1000`), `Relative`, `Filter`, `Output` (absolute path), `Init` (absolute path), `PlotMemoryUsage`, `PlotEntropyGraph`, `ScaleX` (`1..1000`)
- **Rules**: `#`/`;` comments, blank lines, `LF`/`CRLF`, boolean enums (`yes|no|true|false|0|1`), duplicate key rejection
- **Build**: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_bootchart_conf_hdr_pure_gs_gate.gs systemd_bootchart_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI**: Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`)
- **Size**: `76282` bytes
- **SHA-256**: `3d2d46626a2a6cdd7768534397d2f7c5ec29dabe7dc4da66aae3708e564354fc`
- **Verification**: `46/46 PASS` (24 valid, 22 invalid), 2-run parity `297465e4581ce053b48aee760b9cba1a5a1b089d85253991eab2e51dd9708bc5` under `env -i PATH=""`, `MAGIC=0x42434854`
