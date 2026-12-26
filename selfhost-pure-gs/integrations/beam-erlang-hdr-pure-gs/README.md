# beam-erlang-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc Erlang/OTP BEAM container verifier (`GS-CODE-PURE-GS-BEAM-ERLANG-HDR-GUARD-CLOSURE`).

## Files
- `beam_erlang_hdr_pure_gs_gate.gs` — strict linear `s:ints` parser, guard, and 44-check self-test gate.
- `beam_erlang_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — integrity manifest.

## Verification Scope
- Container framing: `buf_len >= 12`, `"FOR1"` + BE32 `form_size` (`8 + form_size == buf_len`, bit-31 overflow guard) + `"BEAM"`.
- Chunk walker: printable ASCII 4-byte IDs, BE32 `chunk_size` overflow/bounds guards, 4-byte alignment padding (`0x00` pad bytes enforced), exact buffer consumption, cap `<= 32` chunks.
- Mandatory chunks: `"AtU8"` or `"Atom"`, `"Code"` (`size >= 16`, `sub_size >= 16`), `"ExpT"` (`size >= 4`), `"ImpT"` (`size >= 4`); rejects missing and duplicate mandatory chunks.

## Summary ABI (`--geo 8192,0,0 --region-result`)
- `s[7936..7943]`: `overall_ok`, `passed` (44), `total` (44), `first_fail` (0), `g1`, `g2`, `g3`, `magic` (`0x4245414D` `"BEAM"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).
