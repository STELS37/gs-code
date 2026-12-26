# stomp12-wire-pure-gs

Standalone deterministic Pure-GS zero-libc STOMP 1.2 frame parser and security verifier.

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stomp12-wire-pure-gs/stomp12_wire_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stomp12-wire-pure-gs/stomp12_wire_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- ELF64 size: `179258` bytes
- ELF64 SHA-256: `3566ad9288708f3084e02c056b957c4dabddd319386bbe9bb94c55a1c0730670`
- Linkage: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Runtime: `env -i PATH=""`
- Gate result: `42/42 PASS` (summary magic `0x53544f4d` = `1398034253`)
- 2-run stdout SHA-256 parity: `5ae1cbbb34065437f2ab4458ccea2056e17c2c32db3b48e3a798aa14e5220fa6`

## Coverage (42 checks)

- **Strict verb allowlist (1-18)**: `CONNECT`, `STOMP`, `SEND`, `SUBSCRIBE`, `UNSUBSCRIBE`, `ACK`, `NACK`, `DISCONNECT`, `MESSAGE`, `RECEIPT`, `ERROR`, `CONNECTED`; CRLF framing; reject bare CR, unknown verbs, lowercase verbs, and suffix-extended verbs.
- **Header escaping (19-24)**: exact `\r`/`\n`/`\c`/`\\` unescaping; reject unknown escapes and trailing backslash.
- **`content-length` & NUL framing (25-31)**: embedded NUL with `content-length`, mismatch reject, negative/oversized reject, missing trailing NUL, extra bytes after NUL, malformed syntax.
- **Required headers (32-36)**: `accept-version`/`host` for `CONNECT`, `destination` for `SEND`/`SUBSCRIBE`, `id` for `SUBSCRIBE`.
- **`heart-beat:cx,cy` bounds (37-39)**: valid pair, malformed syntax reject, oversized ms bound reject.
- **Duplicate/injection guards (40-42)**: first-header-wins semantics, duplicate header count cap, CRLF injection reject.
