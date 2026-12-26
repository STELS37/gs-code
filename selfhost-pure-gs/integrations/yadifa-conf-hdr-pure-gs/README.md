# yadifa-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for YADIFA authoritative DNS server (`yadifad.conf`) configuration files.

## Rules Verified
- 5 allowlisted singleton sections (`<main>`, `<acl>`, `<channels>`, `<loggers>`, `<control>`) with staged pending key bit duplicate rejection
- 2 allowlisted repeatable sections (`<zone>`, `<key>`)
- 7 allowlisted directives (`listen`, `daemon`, `pidfile`, `user`, `group`, `datapath`, `version`) inside open sections
- Matched `<section>` ... `</section>` open/close framing; rejects unclosed sections, mismatched closing tags, nested sections, orphan directives, stray closing tags, and trailing junk
- `#` full-line and inline comments, blank lines
- `LF` and `CRLF` line endings; bare `CR`, tab (`0x09`), control bytes (`< 0x20` except `LF`/`CR`), and `DEL` (`0x7f`) rejection
- Empty / whitespace-only / comment-only config rejection

## Build & Verify
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output magic: `0x59414449` (`YADI`)
- Self-tests: `44/44 PASS` (22 positive, 22 negative) under `timeout 3s env -i PATH=""`
