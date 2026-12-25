# Pure-GS Zero-Libc Unified QUIC + QPACK + HTTP/3 Client Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/quic-http3-pure-gs/unified-client/`, unifying:

- `selfhost-pure-gs/integrations/quic-http3-pure-gs/` (`fb6a9ad6`, RFC 9000 QUIC & RFC 9114 HTTP/3 framing)
- `selfhost-pure-gs/integrations/quic-http3-pure-gs/qpack-client/` (`dceec7c6`, RFC 9204 QPACK static table + RFC 9114 HTTP/3 client SM)
- `selfhost-pure-gs/gates/effect-seccomp/effect_seccomp_plan.gs` (`4f712df7` effect/seccomp-BPF lattice)

Uses pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing across disjoint region ranges.

## Artifacts

- `quic_qpack_h3_unified_gate.gs` — unified Pure-GS implementation and 32-check fail-closed E2E self-gate
- `quic_qpack_h3_unified_gate.elf` — static zero-libc ELF64 (`409,530 B`, SHA-256 `b9d5eabbf8fa2459877d88d1134cc3f36f0bfb5701ca86cb99044f86a230380d`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/quic-http3-pure-gs/unified-client/quic_qpack_h3_unified_gate.gs \
  selfhost-pure-gs/integrations/quic-http3-pure-gs/unified-client/quic_qpack_h3_unified_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–14 (E2E Positive Flow):** RFC 9000 varint roundtrip (including §A.1 8-byte vector), Long Header (`Initial` v1) & Short Header (1-RTT), QUIC `STREAM` wrapping unidir Control Stream type (`0x00`) + H3 `SETTINGS`, unidir stream types (`0x00`/`0x02`/`0x03`), `SETTINGS` decode + client SM `IDLE -> CONTROL_SENT`, QPACK-encoded `GET` `HEADERS` wrapped in H3 `HEADERS` (`0x01`) + QUIC `STREAM` (sid=`0`, FIN=`1`) -> unwrap -> decode -> `REQ_SENT`, response `HEADERS` (`200`, `application/json`, `content-length: 13`) -> `RESP_HEADERS`, response `DATA` (13 B, FIN=`1`) -> `CLOSED`, `POST` `HEADERS` + `DATA` (9 B) on sid=`4`, `POST` `204` -> `CLOSED`, multi-frame `DATA` (`5 + 8 = 13`), `GOAWAY(8)` graceful drain (stream `4` allowed, stream `8` rejected with `ERR_GOAWAY_DRAIN=10`).
- **Checks 15–26 (Fail-Closed Negative Tests):** truncated QUIC Long Header (`ERR_TRUNC=1`), truncated QUIC `STREAM` frame payload (`ERR_BAD_FRAME_LEN=9`), non-canonical 2-byte varint (`ERR_NON_CANONICAL=2`), non-zero QPACK Required Insert Count (`ERR_NONZERO_RIC=4`), invalid QPACK Base (`sign=1`, `ERR_INVALID_BASE=5`), dynamic table reference disabled (`ERR_DYNAMIC_DISABLED=6`), static index `99` out-of-range (`ERR_STATIC_INDEX_RANGE=3`), `DATA` before `HEADERS` (`ERR_INVALID_FRAME_SEQ=9`), `HEADERS` before `SETTINGS` (`ERR_MISSING_SETTINGS=8`), `CONTENT-LENGTH` underflow & overflow (`ERR_CONTENT_LEN_MISMATCH=12`), oversize H3 frame (`ERR_OVERSIZE_FRAME=13`), and reserved H2 frame types (`0x02`/`0x05`/`0x06`, `ERR_RESERVED_H2_FRAME=14`).
- **Checks 27–32 (`effect_seccomp_plan.gs`, `4f712df7` lattice):** `EF_NET_TCP|EF_TIME` (`72`) allows `clock_gettime(228)` & `socket(41, SOCK_STREAM)` with exact `77` BPF insns; denies `openat(257)` & `execve(59)` (`-101`); denies `SOCK_DGRAM` (`-105`); rejects unknown masks `7`/`512`/`-1` (`-103`); enforces `O_NOFOLLOW` & denies `O_CREAT` on `EF_FS_RO` (`-102`); rejects invalid `pipe2(293)` flags outside `0x80800` (`-104`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `e2e_ok` (`1`)
- `s[7941]` = `neg_ok` (`1`)
- `s[7942]` = `seccomp_ok` (`1`)
- `s[7943]` = `magic` (`1364341573` = `0x51513345`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `f920183f4139a4a79d466a0f91497a6910a4f77cad6540d1e3e40df185a9fb36` (`32,768 B`).
