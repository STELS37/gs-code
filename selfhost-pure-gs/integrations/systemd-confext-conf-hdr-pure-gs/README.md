# systemd-confext-conf-hdr-pure-gs

Standalone pure-GS zero-libc `systemd-confext(8)` / `extension-release.d/extension-release.*` INI metadata validator gate.

- **Allowlisted keys**: `ID`, `VERSION_ID`, `SYSEXT_LEVEL`, `CONFEXT_LEVEL`, `ARCHITECTURE`, `EXTENSION_RELOAD_MANAGER`
- **Rules**: `#` comments, blank lines, `LF`/`CRLF`, optional matching single/double quotes, strict lowercase `[a-z0-9._-]+` for `ID`, architecture allowlist, boolean enum for `EXTENSION_RELOAD_MANAGER`, duplicate key rejection
- **Build**: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_confext_conf_hdr_pure_gs_gate.gs systemd_confext_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI**: Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`)
- **Size**: `64778` bytes
- **SHA-256**: `9edf7875ab668bc1de93f1efff233d74ec3b6c9591f595f653d8c71b4abb8a35`
- **Verification**: `46/46 PASS` (24 valid, 22 invalid), 2-run parity `5c9c69383d59a96f3cfcaf89995e64f52344824350854252e7a40c00664ba3f3` under `env -i PATH=""`, `MAGIC=0x43465854`
