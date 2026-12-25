# DKIM & SPF Policy Guard (Pure-GS, Zero-Libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/dkim-spf-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero changes to `std/` or `smtp-envelope-pure-gs/`).

## Scope
- Strict single-use linear `s:ints` (zero recursion, `iterate()`-only).
- **RFC 7208 SPF**: `v=spf1` validation, `ip4`/`ip6` CIDR matching, qualifiers `+`/`-`/`~`/`?`, max 10 DNS-lookup budget (`PermError`), `include` depth guard, duplicate `redirect=` rejection, unknown/malformed directive rejection.
- **RFC 6376 DKIM-Signature**: tag validation (`v=1`, `a=`, `c=`, `d=`, `s=`, `h=` with case-insensitive `from`, `bh=`, `b=`), CRLF injection guard, expiry `x=` guard, `simple`/`relaxed` body & header canonicalization, SHA-256 `bh=` verification via `std/sha256.gs`.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dkim-spf-pure-gs/dkim_spf_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dkim-spf-pure-gs/dkim_spf_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Wire ABI: stdin `<Q 8192` + 32,768 zero bytes; stdout 32,768 bytes (`8192 x i32 LE`).
- Summary ABI `s[7936..7943]`: `(status=0, total=40, passed=40, failed=0, det=1, zero_libc=1, env_clean=1, magic=0x444b5350)`.
- ELF64: `60874 B`, `sha256: 7c091c3f46e3d846cadc6b0510cb6563edb31be6570df7652ab5aae3c30a0fc0`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
