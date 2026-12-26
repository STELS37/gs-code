# djbdns-tinydns-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for D. J. Bernstein's `djbdns` / `tinydns` zone `data` database files (pivoted from existing `maradns-conf-hdr-pure-gs`, `pdns-recursor-conf-hdr-pure-gs`, and `powerdns-recursor-yaml-cfg-hdr-pure-gs`).

## Rules Verified
- 12 allowlisted `tinydns-data` record prefixes (`.`, `&`, `=`, `+`, `@`, `'`, `^`, `C`, `Z`, `S`, `:`, `%`) tracked in a 12-bit seen mask via staged pending key bit
- Non-empty FQDN/location field validation (`[a-zA-Z0-9._-*]`) and mandatory `:` delimiter
- `#` full-line comments and blank lines
- `LF` and `CRLF` line endings; bare `CR`, tab (`0x09`), control bytes (`< 0x20` except `LF`/`CR`), and `DEL` (`0x7f`) rejection
- Empty / whitespace-only / comment-only database rejection

## Build & Verify
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output magic: `0x54494e59` (`TINY`)
- Self-tests: `44/44 PASS` (22 positive, 22 negative) under `timeout 3s env -i PATH=""`
