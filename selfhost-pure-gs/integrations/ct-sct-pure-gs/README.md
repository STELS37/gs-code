# Pure-GS Zero-Libc RFC 6962 / RFC 9162 CT/SCT & Merkle Verifier

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/ct-sct-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`).

## Artifacts
- `ct_sct_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, pure `iterate(...)` loops).
- `ct_sct_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Coverage (40/40 PASS)
- **Group 1 (`g1`, checks 1..14):** RFC 6962 domain-separated SHA-256 (`0x00 || leaf`, `0x01 || left || right`), second-preimage resistance, empty vs 1-byte leaf distinction, inclusion proofs (`n=1,2,3,5,7,8`), out-of-bounds/tampered leaf/tampered sibling/extra node rejects.
- **Group 2 (`g2`, checks 15..26):** RFC 9162 consistency proofs (`m=1→1`, `2→4`, `4→8`, `3→7`, `3→8`, `4→7`, `5→8`, `6→8`), `m > n`, `m == 0`, tampered proof node, and mismatched `first_hash` rejects.
- **Group 3 (`g3`, checks 27..40):** SCT v1/v2 & STH v1/v2 strict wire parsers (version, non-zero 32-byte `log_id`, 64-bit timestamp future guard, extensions/signature length bounds, hash/sig algorithm whitelist, trailing/truncated rejects) plus live STH `root_hash` constant-time cross-check against `R8`.

## Verification
- Compile: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/ct-sct-pure-gs/ct_sct_pure_gs_gate.gs selfhost-pure-gs/integrations/ct-sct-pure-gs/ct_sct_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime (`env -i PATH=""`): `overall_ok=1 passed=40 total=40 last_fail=0 g1=1 g2=1 g3=1 magic=0x43545343`
- ELF64 SHA-256: ``
- 2-run output SHA-256 parity (`32,768 B`): ``
