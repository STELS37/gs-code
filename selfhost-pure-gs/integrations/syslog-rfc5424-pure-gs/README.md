# syslog-rfc5424-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for RFC 5424 / RFC 6587 Syslog messages.

## Guarantees
- Strict linear `s:ints` discipline (pure read-only scanners, no recursion, no nested `iterate`, no libc).
- Deterministic ELF64 (`--det-compile`), zero `INTERP` / `DYNAMIC` / `NEEDED`.
- RFC 6587 octet-counting `<len> ` exact length match (rejects leading zeros and mismatch).
- PRI `<0..191>` (no leading zeros except `<0>`), exact `VERSION == 1`, NILVALUE `-` or RFC 3339 timestamp bounds.
- Field length caps: `HOSTNAME <= 255`, `APP-NAME <= 48`, `PROCID <= 128`, `MSGID <= 32`.
- `STRUCTURED-DATA`: `-` or `[SD-ID (SD-PARAM)*]`, strict `SD-NAME` charset (excludes `=`, `]`, `"`, SP), escaped `\"`, `\\`, `\]` validation, duplicate `SD-ID`/`SD-PARAM` rejection, caps (`<= 8` SD elements, `<= 16` params).
- Security: rejects CRLF/NUL/control byte smuggling (`< 0x20` or `0x7F`).

## ABI
- Input: 8-byte LE `u64(4096)` followed by `4096` i32 LE words (`s[2048]=1398355252` magic `"SY54"`, `s[2049]=op`, `s[2050..2051]=params`, `s[2064..]=bytes`).
- Ops: `1=RFC 5424/6587 full`, `2=PRI`, `3=TIMESTAMP`, `4=STRUCTURED-DATA`, `99=Selftest (44 checks)`.
- Output: `16384` bytes (`4096` i32 LE words): `s[0]=magic`, `s[1]=ok`, `s[2]=err`, `s[3]=val`, `s[4]=pass`, `s[5]=total`.
