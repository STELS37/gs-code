# v2ray-json-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for V2Ray proxy core JSON configuration files.

## Allowlisted Top-Level Keys
- `log`
- `api`
- `dns`
- `routing`
- `policy`
- `inbounds`
- `outbounds`
- `transport`
- `stats`
- `reverse`
- `fakedns`
- `observatory`

## Validation Rules
- Strict RFC 8259 JSON root object (`{ ... }`), non-empty
- Quoted lowercase keys only; unknown key and case-mismatch rejection
- Duplicate top-level key rejection via staged pending bit (`slot 7`) flushed into seen mask (`slot 6`)
- Trailing-comma, missing-colon, missing-value, and trailing-garbage rejection
- Unescaped control-byte (`< 0x20`, `0x7f`) and invalid escape rejection in strings

## Verification
- Magic: `0x5632524a` (`"V2RJ"`)
- Deterministic cases: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), 2-run SHA-256 parity under `env -i PATH=""`
