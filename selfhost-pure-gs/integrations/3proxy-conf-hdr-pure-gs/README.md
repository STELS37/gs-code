# 3proxy-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for 3proxy (`3proxy.cfg`) proxy server configuration directives.

## Allowlisted Directives
- `nserver`
- `nscache`
- `timeouts`
- `log`
- `logformat`
- `auth`
- `users`
- `allow`
- `deny`
- `proxy`
- `socks`
- `maxconn`

## Validation Rules
- `#` line and inline comments supported
- `LF` and `CRLF` line endings supported (bare `CR` rejected)
- Tab (`0x09`), NUL (`0x00`), DEL (`0x7f`), and other control bytes (`< 0x20` except `LF`/`CR`) rejected
- Duplicate singleton directive rejection via staged pending bit (`slot 7`) flushed into seen mask (`slot 6`)
- Unknown directive and case-mismatch rejection
- Missing value rejection (including EOF without value)
- Empty/comment-only configs rejected (`hk == 0`)

## Verification
- Magic: `0x33505258` (`"3PRX"`)
- Deterministic cases: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), 2-run SHA-256 parity under `env -i PATH=""`
