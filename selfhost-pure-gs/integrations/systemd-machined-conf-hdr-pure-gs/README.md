# systemd-machined-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for systemd `machined.conf(5)` / `systemd-machined.service(8)` INI configuration files.

## Validated Rules
- Sections: `[Machined]` (required, with at least one directive) and `[Limits]` (optional); rejects unknown or duplicate sections and keys before a section header.
- `[Machined]` keys: `MaxMachines` (`1..4096`), `PoolPath` (absolute path rejecting `..`), `PoolSizeMax` (`<digits>[K|M|G|T]?` or `infinity`), `AllowNonRoot` (boolean), `CleanIntervalSec` (duration or `infinity`), `DefaultOSRelease` (safe printable ASCII).
- `[Limits]` keys: `MaxMachines` (`1..4096`), `PoolSizeMax`, `CleanIntervalSec`.
- Syntax: `LF`/`CRLF` line endings, `#`/`;` comments, blank lines, duplicate key rejection per section, missing `=` / empty key / empty value rejection, bad control bytes / bare `CR` rejection, max input length `256` bytes.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Environment: `env -i PATH=""`
- ELF size: `` bytes (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- ELF SHA-256: ``
- Self-test: `MAGIC=0x4D414348`, `46/46 PASS`, 2-run SHA-256 parity ``
