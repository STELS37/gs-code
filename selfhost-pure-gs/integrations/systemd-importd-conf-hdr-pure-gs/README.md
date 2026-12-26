# systemd-importd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for `systemd-importd` `/etc/systemd/importd.conf` INI configuration files.

## Validated Rules
- Sections: `[Import]` (required, with at least one directive) and `[Transfer]` (optional); rejects unknown or duplicate sections and keys before a section header.
- `[Import]` keys: `MaxImageSize` (`<digits>[K|M|G|T]?` or `infinity`), `MaxConcurrentImports` (`1..1024`), `AllowInsecureTLS` (boolean), `Verify` (`no|checksum|signature`), `DefaultFormat` (`raw|tar|directory|subvolume`), `DownloadDirectory`/`CacheDirectory` (absolute path rejecting `..`), `Proxy` (non-whitespace printable ASCII).
- `[Transfer]` keys: `ProtectSystem` (boolean or `full|strict`), `TimeoutSec` (duration or `infinity`), `RetryCount` (`0..100`).
- Syntax: `LF`/`CRLF` line endings, `#`/`;` comments, blank lines, duplicate key rejection per section, missing `=` / empty key / empty value rejection, bad control bytes / bare `CR` rejection, max input length `256` bytes.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Environment: `env -i PATH=""`
- ELF size: `` bytes (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- ELF SHA-256: ``
- Self-test: `MAGIC=0x494D5044`, `46/46 PASS`, 2-run SHA-256 parity ``
