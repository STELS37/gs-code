# http-range-etag-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for RFC 9110 HTTP Range Requests (`Range`, `Content-Range`, `If-Range`) and Conditional Requests (`ETag`, `If-Match`, `If-None-Match`).

## Guarantees
- Strict linear `s:ints` discipline (pure read-only scanners, no recursion, no libc, no external scripts).
- Deterministic ELF64 (`--det-compile`), zero `INTERP` / `DYNAMIC` / `NEEDED`.
- `Range`: `bytes=` unit enforcement, start/end/suffix bounds, reversed/zero-suffix/OOB rejection, overlapping range rejection, multi-range amplification cap, overflow guard, CRLF/control smuggling guard.
- `Content-Range`: `bytes <start>-<end>/<total|*>` and `bytes */<total>` validation with bounds and overflow checks.
- `ETag` / `If-Match` / `If-None-Match` / `If-Range`: quoted `etagc` charset validation, strong vs weak (`W/`) comparison per RFC 9110 §8.8.3.2, `*` wildcard rules (rejecting mixed lists), and `If-Range` strong-ETag enforcement per RFC 9110 §13.1.5.

## ABI
- Input: 8-byte LE `u64(4096)` followed by `4096` i32 LE words (`s[2048]=1213351252` magic `"HRET"`, `s[2049]=op`, `s[2050..2052]=params`, `s[2064..]=buffer A`, `s[2320..]=buffer B`).
- Ops: `1=Range`, `2=Content-Range`, `3=ETag`, `4=Compare ETag`, `5=Conditional (If-Match/If-None-Match/If-Range)`, `99=Selftest (44 checks)`.
- Output: `16384` bytes (`4096` i32 LE words): `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val`, `s[4]=pass`, `s[5]=total`.
