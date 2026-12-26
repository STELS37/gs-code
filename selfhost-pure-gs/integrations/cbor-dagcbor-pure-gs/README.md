# cbor-dagcbor-pure-gs

Autonomous deterministic Pure-GS zero-libc strict parser and security guard for:
- **RFC 8949** CBOR Core Deterministic Encoding (major types `0..7`)
- **IPLD DAG-CBOR** strict tag, map-key ordering, and anti-DoS validation

## Build & ABI
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, zero libc, zero bit-31 signed shifts.
- Stdin: `uint64_le(8192) + 8192 * int32_le(0)` (32,776 B).
- Stdout: `8192 * int32_le` (32,768 B). Summary at words `7936..7943` (`magic=1128419154`, `overall_ok`, `pass`, `total`, `canon_ok`, `frame_ok`, `dag_ok`, `map_dos_ok`). Per-test pass flags at words `7944..7987`.

## Enforced Checks (44/44)
- **Canonical shortest-form integers/lengths**: additional info `24/25/26/27` shortest-form enforcement (rejects `0x18 0x05`, `0x19 0x00FF`, `0x1A 0x0000FFFF`, non-canonical uint64).
- **Framing guards**: reject reserved `ai` (`28..30`), indefinite-length items (`ai == 31`), truncation, unclosed containers, and trailing garbage bytes.
- **DAG-CBOR & UTF-8 guards**: tag allowlist (only tag `42` CID in strict mode), disallow `undefined`/`unassigned` simple values in strict mode, reject NUL/control/invalid UTF-8 lead bytes (`0xC0`, `0xC1`, `0xF5..0xFF`) in text strings.
- **Map canonical ordering & anti-DoS**: byte-wise length-first map key sorting, duplicate key rejection, iterative nesting depth cap (`<= 8`), element/item budget cap (`<= 64`).

## Verified Metrics
- ELF64 size:  B
- ELF64 SHA-256: ``
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""`: `RC1=0 RC2=0`, 2-run stdout SHA-256 parity ``
- Self-tests: `44/44 PASS`
