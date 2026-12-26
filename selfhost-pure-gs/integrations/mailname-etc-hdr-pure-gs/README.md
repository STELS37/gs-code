# mailname-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux/Debian `/etc/mailname` single-FQDN configuration.

## Specification
- Single lowercase RFC 1123 FQDN (`[a-z0-9-]` labels, max label length `63`, no leading/trailing hyphen, total length `1..253` excluding optional single trailing dot)
- Optional `#` comments and `LF`/`CRLF` line endings
- Rejects empty, comment-only, multiple FQDNs, whitespace/extra tokens, uppercase, underscores, double dots, bare `CR`, and control bytes (`< 32` or `>= 127`)

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile mailname_etc_hdr_pure_gs_gate.gs mailname_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./mailname_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x4D41494C` (`MAIL`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Size: `471594` bytes
