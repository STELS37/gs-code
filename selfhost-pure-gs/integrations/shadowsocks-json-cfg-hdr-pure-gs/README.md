# shadowsocks-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 strict RFC 8259 JSON root object validator for Shadowsocks proxy configuration files.

## Allowlisted Top-Level Keys
- `server`
- `server_port`
- `local_address`
- `local_port`
- `password`
- `timeout`
- `method`
- `fast_open`
- `workers`
- `mode`
- `plugin`
- `plugin_opts`

## Validation Rules
- Strict RFC 8259 JSON root object (non-object roots, empty `{}`, trailing garbage rejected)
- Duplicate top-level key rejection via staged pending bit (`slot 7`) flushed into seen mask (`slot 6`)
- Trailing-comma, unclosed brace/string, and unknown/case-mismatched key rejection
- Unescaped control byte (`< 0x20`) and DEL (`0x7f`) rejection
- Valid JSON string escapes (`\"`, `\\`, `\/`, `\b`, `\f`, `\n`, `\r`, `\t`) supported

## Verification
- Magic: `0x53534a53` (`"SSJS"`)
- Deterministic cases: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), 2-run SHA-256 parity under `env -i PATH=""`
