# grub-default-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/default/grub` (GRUB 2 bootloader configuration).

## Specification & Rules
- 16 allowlisted keys: `GRUB_DEFAULT`, `GRUB_TIMEOUT` (`>=0` or `-1`), `GRUB_TIMEOUT_STYLE` (`menu|countdown|hidden`), `GRUB_DISTRIBUTOR`, `GRUB_CMDLINE_LINUX`, `GRUB_CMDLINE_LINUX_DEFAULT`, `GRUB_TERMINAL` (`console|serial|gfxterm`), `GRUB_GFXMODE`, `GRUB_GFXPAYLOAD_LINUX`, `GRUB_DISABLE_RECOVERY`/`GRUB_DISABLE_OS_PROBER`/`GRUB_SAVEDEFAULT` (`true|false`), `GRUB_DISABLE_SUBMENU` (`y|n|true|false`), `GRUB_INIT_TUNE`, `GRUB_BACKGROUND`/`GRUB_THEME` (absolute path)
- Optional matching double (`"..."`) or single (`'..."`) quotes; empty quoted values allowed for `GRUB_CMDLINE_LINUX` and `GRUB_CMDLINE_LINUX_DEFAULT`
- `#` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, missing `=`, empty keys/values, unterminated/mismatched quotes, stray chars after closing quote, invalid enums/timeout/paths, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `grub_default_cfg_hdr_pure_gs_gate.elf` (`94778` bytes, SHA-256 `c6ba6005bba4e6fc128a81d3bed023318c4f38c234911cd009084fc6dbc70b70`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x47525542` (`"GRUB"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
