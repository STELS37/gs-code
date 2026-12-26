# CPython `.pyc` (PEP 552) Header & Marshal Verifier (`python-pyc-hdr-pure-gs`)

Autonomous deterministic Pure-GS zero-libc parser and security verifier gate for CPython `.pyc` bytecode files (PEP 552 16-byte header).

## Verified Scope
- Python 3.8..3.13 LE16 magic number allowlist (`3413`, `3425`, `3439`, `3495`, `3531`, `3571`) and exact `\r\n` (`0x0D 0x0A`) marker
- PEP 552 `bit_field` allowlist (`0x00` timestamp, `0x01` unchecked-hash, `0x03` checked-hash); rejects reserved bits and invalid `0x02`
- Timestamp-mode `source_size` bounds (`1..16777216` bytes, 16 MiB anti-bomb cap)
- Hash-mode non-zero 8-byte SipHash-2-4 digest requirement
- Payload framing (`buf_len > 16`) and top-level marshal type sanity (`(buf[16] & 0x7F) == 0x63` `'c'` / `0xE3` `FLAG_REF|'c'`)

## Properties
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings, no signed i32 bit-31 shifts)
- Compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 8192,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Gate summary ABI: `s[7936..7943]` (`overall_ok`, `passed=44`, `total=44`, `first_fail=0`, `magic_hdr_ok`, `pep552_ok`, `hash_marshal_ok`, magic `0x50594333`), per-check flags `s[7944..7987]`
- Verified 2-run SHA-256 parity under `env -i PATH=""`

## Files
- `python_pyc_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-test checks)
- `python_pyc_hdr_pure_gs_gate.elf` — Deterministic static ELF64 binary
- `SHA256SUMS` — SHA-256 manifest
