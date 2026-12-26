# nginx-conf-block-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Nginx `nginx.conf` block & directive framing: `events`/`http`/`server`/`location`/`upstream` context nesting rules, balanced `{}` depth (max 16), semicolon termination, `#`, `LF`/`CRLF`, quoted strings (`"..."`/`'...'`), and `listen <port>` bounds (`1..65535`).

## Build & Verify

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `nginx_conf_block_hdr_pure_gs_gate.elf` (`` bytes, static zero-libc ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (12 valid configs, 16 structural/syntax/lexical rejections, 16 context nesting & `listen` port rejections)
- Result ABI (`--region-result`, int32 slots): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(1313294680 / 0x4E474958 "NGIX")`
