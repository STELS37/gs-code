# gai-conf-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux `gai.conf(5)` (`/etc/gai.conf`). Pivoted from `nsswitch-conf-etc-hdr-pure-gs` (already present on `origin/main` as `nsswitch-conf-hdr-pure-gs`).

## Specification
- Allowlisted directives: `label <prefix> <val>`, `precedence <prefix> <val>`, `scopev4 <prefix> <val>`, `reload <yes|no>`
- `<prefix>`: IPv4 dotted-quad `/0..32` or IPv6 hex/colon `/0..128`
- Numeric values bounded safely to `0..1000000000` (no bit-31 signed shifts/overflows)
- Rejects duplicate `(directive, prefix)` pairs and duplicate `reload` (up to 64 entries), bare `CR`, control bytes, empty/blank-only/comment-only, and oversized (`>4096`) inputs
- Permits `#` comments, blank lines, and `LF`/`CRLF` line endings

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile gai_conf_etc_hdr_pure_gs_gate.gs gai_conf_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./gai_conf_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x47414943` (`GAIC`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Size: `` bytes
