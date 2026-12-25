# Pure-GS Subsystem: `mldsa-polynomial` (`src/selfhost/mldsa-polynomial.gs`)

- **Source**: unmodified `src/selfhost/mldsa-polynomial.gs` (`11,364 B`, 57 functions, FIPS 204 ML-DSA ring $Z_q[X]/(X^{256}+1)$, $q=8380417$)
- **Covers Gap Matrix Block**: #8 `native-mldsa-polynomial.mjs` (`15,240 B`, largest remaining uncovered module in `/tmp/gs-locks/gs_88_gap_matrix.md`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, `--regions 1 --geo 2048,0,0 --region-result`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, executed under `env -i PATH=""`
- **Hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS 7/7 OK`

## Binaries (`bin/`, total `40,263 B`)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`scalars`) |
|---|---:|---|---:|---|---|
| `bin/mldsa_forward.elf` | `12` | `mldsa_forward(s)` | `7,183 B` | `e70786f53ee135a1eef9e002c3bf3e74731bfb0536244d4872a899be0693348d` | `0` |
| `bin/mldsa_inverse.elf` | `20` | `mldsa_inverse(s)` | `7,678 B` | `9b64fbb49c8b6ca4856c3216dd7d41e203aefa73f6711e70be9139635c75e3e0` | `0` |
| `bin/mldsa_multiply.elf` | `23` | `mldsa_multiply(s)` | `11,665 B` | `9d551b88d63116f2bc5996145658128769bd73ea997278a3965f1c5de6b7448a` | `0` |
| `bin/mldsa_poly_add.elf` | `33` | `mldsa_poly_add(s)` | `2,643 B` | `5539d50611be57284574252da53c941a93399c6b9fff25dc0cfa211763d5f732` | `0` |
| `bin/mldsa_poly_sub.elf` | `34` | `mldsa_poly_sub(s)` | `2,684 B` | `1e28e00516be0709e082b5580098df0b94712467d5c6e179e9f8fcf8e2ea0a43` | `0` |
| `bin/mldsa_norm.elf` | `50` | `mldsa_norm(s, bound)` | `2,705 B` | `b93bfdaa123116869694128015261def8e56e3e6e692ec9b9a62c2eb43cd6916` | `1` (`bound`) |
| `bin/mldsa_poly_dot.elf` | `56` | `mldsa_dot(s, count)` | `5,705 B` | `b514a4d930f25304e2b1e9f663352f149b870363e04ff5305ac1f10110ed783a` | `1` (`count`) |

## Verification (`env -i PATH=""`, 100% Bit-Exact)

- **Differential Parity vs `src/generated/native-mldsa-polynomial.mjs` WASM**: `13/13 PASS` (`poly_add` ×2, `poly_sub` ×2, `forward NTT` ×2, `inverse NTT` ×2, `multiply` ×2, `norm` pass/reject, `mldsa_dot count=2`), `1.29–3.11 ms`
- **Algebraic Identity**: `INTT(NTT(a1)) == a1 mod 8380417` BIT-EXACT
- **Fail-Closed Negative Checks**:
  - `empty` stdin → `rc=2`
  - `short_hdr` → `rc=2`
  - `trunc_payload` → `rc=2`
  - `neg_len_huge` (`0xffffffffffffffff`) → `rc=3`
  - `mldsa_norm` reject bit: `bound=131072 → 0` (PASS), `bound=1 → 1` (REJECT)
