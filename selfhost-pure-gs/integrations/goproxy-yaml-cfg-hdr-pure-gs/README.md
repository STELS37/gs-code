# goproxy-yaml-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for GoProxy HTTP/SOCKS/SPS proxy YAML config keys.

## Allowlisted Keys
- `listen`
- `parent`
- `proxy_type`
- `daemon`
- `forever`
- `auth`
- `tls_cert`
- `tls_key`
- `dns_addr`
- `blocked`
- `direct`
- `log_file`

## Validation Rules
- Strict `key: value` YAML mapping syntax (no spaces before `:`)
- `#` line and inline comments supported
- `LF` and `CRLF` line endings supported (bare `CR` rejected)
- Tab (`0x09`), NUL (`0x00`), DEL (`0x7f`), and other control bytes (`< 0x20` except `LF`/`CR`) rejected
- Duplicate singleton key rejection via staged pending bit (`slot 7`) flushed into seen mask (`slot 6`)
- Unknown key and case-mismatch rejection
- Missing value rejection (including EOF without value)
- Empty/comment-only configs rejected (`hk == 0`)

## Verification
- Magic: `0x474f5058` (`"GOPX"`)
- Deterministic cases: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), 2-run SHA-256 parity under `env -i PATH=""`
