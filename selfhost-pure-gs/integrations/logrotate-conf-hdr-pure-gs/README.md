# logrotate-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Linux **`logrotate.conf`** block and directive configurations.

## Validated Rules
- ASCII `LF`/`CRLF` framing, `#` comments, and blank lines; rejects disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `DEL`).
- Requires at least one absolute path block `<path> { ... }` (starting with `/`, rejecting `..` traversal).
- Balanced `{`/`}` with no nested blocks, no unclosed `{`, and no stray `}`.
- Known directives: `daily`, `weekly`, `monthly`, `yearly`, `compress`, `delaycompress`, `missingok`, `notifempty`, `copytruncate`, `dateext`, `sharedscripts`, `rotate <0..999>`, `size <1..999999>[kMG]?`, `create <3-or-4-digit-octal> <user> <group>`, and `su <user> <group>`.
- Rejects unknown directives, wrong argument counts, invalid `rotate`/`size`/`create` octal mode, and duplicate conflicting schedules in the same scope.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `logrotate_conf_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x4c524f54`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
