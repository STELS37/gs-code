# dnsdist-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PowerDNS `dnsdist` (`dnsdist.conf`) DNS load balancer configuration files.

## Rules Verified
- 8 allowlisted singleton directives (`setLocal`, `setACL`, `setKey`, `controlSocket`, `webserver`, `setMaxTCPClientThreads`, `setMaxUDPOutstanding`, `setCache`) with staged pending key bit duplicate rejection
- 4 allowlisted repeatable directives (`addLocal`, `newServer`, `addACL`, `addAction`)
- `#` and Lua `--` full-line and inline comments (rejects lone `-`)
- Balanced `(` ... `)` call framing; rejects unknown directives, missing `(`, unclosed `(`, and trailing junk after `)`
- `LF` and `CRLF` line endings; bare `CR`, tab (`0x09`), control bytes (`< 0x20` except `LF`/`CR`), and `DEL` (`0x7f`) rejection
- Empty / whitespace-only / comment-only config rejection

## Build & Verify
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output magic: `0x44445354` (`DDST`)
- Self-tests: `44/44 PASS` (22 positive, 22 negative) under `timeout 3s env -i PATH=""`
