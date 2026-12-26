# systemd-scope-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd.scope(5)` / `.scope` unit INI header and resource-control directives.

## Validated Rules
- Sections: `[Unit]`, `[Scope]` (required, with at least one directive), `[Install]`; rejects unknown or duplicate sections.
- `[Unit]` keys: `Description`, `Documentation`, `After`, `Before`, `Requires`, `Wants`, `PartOf`, `Conflicts`.
- `[Scope]` keys: `RuntimeMaxSec`, `RuntimeRandomizedExtraSec`, `OOMPolicy` (`continue|stop|kill`), `MemoryAccounting`, `MemoryHigh`, `MemoryMax`, `CPUAccounting`, `CPUWeight` (`1..10000|idle`), `CPUQuota` (`1..10000%`), `IOAccounting`, `IOWeight` (`1..10000`), `TasksAccounting`, `TasksMax` (positive int, `1..100%`, or `infinity`), `Delegate` (bool or `cpu|memory|io|pids|bpf`).
- `[Install]` keys: `WantedBy`, `RequiredBy`.
- Syntax: `LF`/`CRLF` line endings, `#`/`;` comments, blank lines, duplicate key rejection per section, missing `=` / empty key / empty value rejection, bad control bytes / bare `CR` rejection, max input length `256` bytes.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Environment: `env -i PATH=""`
- ELF size: `` bytes (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- ELF SHA-256: ``
- Self-test: `MAGIC=0x53434F50`, `46/46 PASS`, 2-run SHA-256 parity ``
