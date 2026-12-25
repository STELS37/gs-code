# cookie-cors-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 6265bis HTTP Cookie / `Set-Cookie` parser & security evaluator and CORS Origin / Preflight policy engine.

## Files

- `cookie_cors_pure_gs_gate.gs` — strict linear `s:ints` policy engine & 40-check self-verifying gate (no recursion, no linear binding reuse, zero `std/` changes).
- `cookie_cors_pure_gs_gate.elf` — deterministic ELF64 zero-libc binary (`26490` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- `SHA256SUMS` — SHA-256 checksums for gate source, binary, and README.

## Deterministic Build

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cookie-cors-pure-gs/cookie_cors_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cookie-cors-pure-gs/cookie_cors_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

## Runtime ABI

- Input (stdin): `struct.pack("<Q", 8192) + bytes(32768)`
- Output (stdout):
  - Summary `<8i` at byte offset `31744` (`s[7936..7943]`): `(ok, passed, total, failed, det, zero_libc, abi_ver, magic)` where `abi_ver=1` and `magic=0x434F5253` (`"CORS"` / `1129271635`).
  - Per-check flags `<40i` at byte offset `31776` (`s[7944..7983]`).

## Policy Coverage (40/40 PASS)

- **Checks 1–10 (`Set-Cookie` & `__Host-`):** valid baseline, empty header (`err=1`), size limit (`err=3`), attribute limit (`err=4`), CR (`13`) & LF (`10`) smuggling (`err=2`), `__Host-` valid / missing `Secure` / has `Domain` / non-root `Path` (`err=5`).
- **Checks 11–20 (`__Secure-`, `SameSite=None`, `Domain` match):** `__Secure-` valid / missing `Secure` (`err=6`), `SameSite=None` valid with `Secure` / missing `Secure` (`err=7`), `Domain` exact CI match, dot-boundary subdomain match, `notexample.com` reject (`err=8`), shorter host reject (`err=8`), bare TLD `com` reject (`err=9`), leading-dot public-suffix reject (`err=9`).
- **Checks 21–30 (CORS `Origin`):** strict exact match (`err=0`, `cors_ok=1`), `null` reject (`err=10`), wildcard `*` with `Access-Control-Allow-Credentials: true` reject (`err=11`), wildcard `*` without creds allow (`err=0`), path `/evil` smuggling reject (`err=12`), scheme `http` vs `https` mismatch (`err=13`), port `:8443` mismatch (`err=13`), host `evil.com` mismatch (`err=13`), LF control byte reject (`err=2`).
- **Checks 31–40 (CORS smuggling & Preflight):** case-insensitive `Origin` match (`err=0`), `?` / `#` / `\` smuggling reject (`err=12`), empty `Origin` reject (`err=1`), preflight allowed method & headers (`err=0`), disallowed method (`err=14`), disallowed header (`err=15`), zero method bit (`err=14`), full allowed preflight (`cors_ok=1`).

## Verification Snapshot

- Binary size: `26490` bytes
- Binary SHA-256: `3f49e0c456fb134647fc55fca410804ed4c93c79d1b8c7f6e24c7c7e07b8d7ce`
- Execution under `env -i PATH=""`: `SUMMARY=(1, 40, 40, 0, 1, 1, 1, 1129271635)`, `rc1=0 rc2=0`, 2-run parity `True`
- Output SHA-256: `bbd140708a48ac44f7bc30aee5dd86e4a5ab9a815f578ff4afb53b8be79f0cd8`
