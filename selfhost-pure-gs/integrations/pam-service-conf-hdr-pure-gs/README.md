# pam-service-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux PAM (`/etc/pam.d/*`) service configuration files.

## Validated Rules
- `<type> <control> <module_path> [module_args]`
- Types: `auth`, `account`, `password`, `session` (with optional leading `-` prefix)
- Controls: `required`, `requisite`, `sufficient`, `optional`, `include`, `substack`, or bracketed `[key=val ...]`
- `@include <target>` directive (rejects missing target, unknown `@` directives, and trailing junk)
- `#` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects control bytes / bare CR, empty / comments-only / oversized (`>256` B) inputs, unknown types/controls, malformed brackets, missing module paths, and `..` path traversal segments in module paths and `@include` targets

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  pam_service_conf_hdr_pure_gs_gate.gs pam_service_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Self-Test ABI
- Magic: `0x50414d31` (`1346456881`, `"PAM1"`), ABI version: `1`
- Header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic)`
- Per-test flags at `s[7944..7987]` (`44/44 PASS`)
