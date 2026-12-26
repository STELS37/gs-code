# HTTP CSP3, Cache-Control, ETag & Range Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/http-csp-cache-pure-gs/` implementing:

- **CSP3** policy parser & security evaluator (`default-src`, `script-src`, `object-src`, `frame-ancestors`, nonce/hash prefixes, duplicate directive rejection, CRLF/control-byte rejection, `'unsafe-inline'`, `'unsafe-eval'`, wildcard `*`, `javascript:`, `data:` in `script-src`).
- **Cache-Control** (RFC 9111) freshness & conflict guard (`max-age`, `s-maxage` override, `no-store`/`no-cache` zeroing, `public`+`private` conflict rejection, non-digit & CRLF rejection).
- **ETag / If-None-Match** (RFC 9110) strong vs weak comparison, `*` wildcard match, and unquoted/malformed rejection.
- **Range** (RFC 9110) anti-DoS/anti-range-bomb guard (max 4 ranges, overlap detection, satisfiability bounds against total length, unit validation).

Implemented with strict linear `s:ints` (zero recursion, zero nested `iterate`, zero external imports, zero modifications to `std/`).

## Build & Artifacts

Compile command:

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/http-csp-cache-pure-gs/http_csp_cache_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/http-csp-cache-pure-gs/http_csp_cache_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `http_csp_cache_pure_gs_gate.gs` | 31171 | `f1ad0ccfefa6d307aa173883a9def321c9939d7d91e028dc694e0a30190dde7b` |
| `http_csp_cache_pure_gs_gate.elf` | 188138 | `2f620546f051002210fe291298ec53687e83f26d3b2a6a91214dfc3b92b3b101` |

ELF properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification

Executed twice under `env -i PATH=""` with 8192-int zeroed input region (`struct.pack('<Q', 8192) + bytes(32768)`):

- **Result**: `40/40 PASS` (`first_fail=0`)
- **Group 1 (checks 1–16)**: CSP3 parser & security policy — `g1_ok=1`
- **Group 2 (checks 17–24)**: Cache-Control RFC 9111 — `g2_ok=1`
- **Group 3 (checks 25–40)**: ETag/If-None-Match + Range anti-DoS/overlap + E2E — `g3_ok=1`
- **Summary ABI** (`s[7936..7943]`): `(overall_ok=1, passed=40, total=40, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1129533507)`
- **Per-check flags**: `s[7944..7983]` (all `1`)
- **2-run output SHA-256 parity**: `f0a9878e31dd5f2267fa2d36965e93b4c5b45976d96eb8f2293942506a64304b` (`rc=[0, 0]`, ~122–136 ms)
