# apache-httpd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Apache HTTP Server `httpd.conf`: balanced XML-like section framing (`<VirtualHost>`, `<Directory>`, `<Location>`, `<IfModule>`, max depth 16), `LF`/`CRLF`, `#` comments, `Listen <port>` (`1..65535`), non-empty `ServerName`/`DocumentRoot`, and `SSLEngine on|off`.

## Build & Verify

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `apache_httpd_conf_hdr_pure_gs_gate.elf` (`` bytes, static zero-libc ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (12 valid configs, 16 tag/structure/ctrl rejections, 16 directive & depth rejections)
- Result ABI (`--region-result`, int32 slots): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(1095778632 / 0x41504348 "APCH")`
