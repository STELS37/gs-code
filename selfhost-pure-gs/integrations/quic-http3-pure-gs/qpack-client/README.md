# Pure-GS Zero-Libc QPACK (RFC 9204) & HTTP/3 (RFC 9114) Client State Machine Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/quic-http3-pure-gs/qpack-client/`, layered over `quic-http3-pure-gs/` (`fb6a9ad6`).
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `qpack_h3_client_gate.gs` — Pure-GS RFC 9204 QPACK static table codec + RFC 9114 HTTP/3 client SM and 36-check fail-closed self-gate
- `qpack_h3_client_gate.elf` — static zero-libc ELF64 (` B`, SHA-256 ``, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/quic-http3-pure-gs/qpack-client/qpack_h3_client_gate.gs \
  selfhost-pure-gs/integrations/quic-http3-pure-gs/qpack-client/qpack_h3_client_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (36/36 PASS under `env -i PATH=""`)

- **Checks 1–6 (RFC 9204 §4.1.1 Prefix Integer Coding):** 8-bit, 6-bit (`11xxxxxx`), 4-bit (`0101xxxx`), and 3-bit (`00100xxx`) roundtrips, plus fail-closed rejection of truncated multi-byte integers (`ERR_TRUNC`) and continuation overflows (`ERR_INT_OVERFLOW`).
- **Checks 7–20 (RFC 9204 Appendix A Static Table & Field Section Prefix):** lookup and codec for `:method`, `:scheme`, `:authority`, `:path`, `:status`, `content-type`, `accept`, `content-length`; indexed static, literal with static name ref, literal without name ref, and full GET field section roundtrip; fail-closed rejection of out-of-range static index (`>= 99`), non-zero Required Insert Count without dynamic encoder, invalid Base (`DeltaBase != 0` / `S=1`), and dynamic table references.
- **Checks 21–36 (RFC 9114 HTTP/3 Client State Machine):** `IDLE -> CONTROL_SENT -> REQ_SENT -> RESP_HEADERS -> RESP_DATA -> CLOSED` happy paths (GET with QPACK-decoded `200` + `application/json` + `content-length: 13`, empty `204`, multi-frame `DATA`, POST request body, peer `SETTINGS`); fail-closed checks for missing control stream `SETTINGS`, invalid frame sequence (`DATA` before `HEADERS`, duplicate `HEADERS` in `RESP_DATA`), `GOAWAY` graceful drain (in-flight `< goaway_id` completes, new `>= goaway_id` rejected, invalid non-client-bidir ID rejected), `CONTENT-LENGTH` underflow/overflow mismatch, oversize `DATA`/`HEADERS` frames, and reserved HTTP/2 frame types (`0x02`, `0x05`, `0x06`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`36`)
- `s[7938]` = `total` (`36`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `qint_ok` (`1`)
- `s[7941]` = `qtable_ok` (`1`)
- `s[7942]` = `h3_sm_ok` (`1`)
- `s[7943]` = `magic` (`1364210512` = `0x51503350`)
- `s[7944..7979]` = per-check `PASS(1)/FAIL(0)` flags (`1..36`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `` (`32,768 B`).
