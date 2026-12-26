# NATS Client/Server Wire Protocol Security Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/nats-protocol-pure-gs/` implementing:

- **Strict verb allowlist & CRLF framing**: `INFO`, `CONNECT`, `PUB`, `HPUB`, `SUB`, `UNSUB`, `MSG`, `HMSG`, `PING`, `PONG`, `+OK`, `-ERR`. Requires exact `\r\n` terminators (rejects bare `\n`, bare `\r`, and `\r` followed by non-`\n`), validates `{...}` framing for `INFO`/`CONNECT`, and rejects control bytes (`< 0x20`, `0x7f`) and trailing garbage after frames.
- **Subject grammar & wildcard rules**: non-empty tokens separated by `.`, rejects empty tokens (`..`, leading/trailing `.`), whitespace/control bytes, and subjects longer than `128` bytes; disallows `*`/`>` wildcards in `PUB`/`HPUB`/`MSG`/`HMSG` subjects and reply-to; allows wildcards in `SUB` only as whole tokens with `>` strictly in the final token position.
- **Payload & header security guards**: exact payload byte-length match with trailing `\r\n`, max payload cap (`<= 65536`), `hdr_len <= total_len` for `HPUB`/`HMSG`, and `NATS/1.0` header prefix enforcement to reject header smuggling.

Implemented with strictly linear `s:ints` (per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, **zero nested `iterate`** (single flat state-machine loop across all 42 test cases), zero external imports, and zero modifications to `std/`.

## Build & Artifacts

Compile command:

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nats-protocol-pure-gs/nats_protocol_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nats-protocol-pure-gs/nats_protocol_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `nats_protocol_pure_gs_gate.gs` |  | `` |
| `nats_protocol_pure_gs_gate.elf` |  | `` |

ELF properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification

Executed twice under `env -i PATH=""` with 8192-int zeroed input region (`struct.pack('<Q', 8192) + bytes(32768)`):

- **Result**: `42/42 PASS` (`first_fail=0`)
- **Group 1 (checks 1–16)**: valid `PING`, `PONG`, `+OK`, `-ERR`, `INFO`, `CONNECT`, `SUB`, `UNSUB`, `PUB` (with/without reply-to, empty payload), `MSG` — `g1_ok=1`
- **Group 2 (checks 17–28)**: valid `HPUB`/`HMSG`, `SUB *`, `SUB >`, bare LF/CR/CR+X rejection, unknown verb, extra `PING` arg, `INFO` missing braces — `g2_ok=1`
- **Group 3 (checks 29–42)**: empty/leading/trailing dot subject, wildcards in `PUB`/reply-to, misplaced `>` and partial `*` in `SUB`, truncated/mismatched payload length, payload cap `> 65536`, `hdr_len > total_len`, header smuggling (`EVIL/1.0`), trailing garbage — `g3_ok=1`
- **Summary ABI** (`s[7936..7943]`): `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1312904275)`
- **Per-check flags**: `s[7944..7985]` (all `1`)
- **2-run output SHA-256 parity**: `d74eea07f34c850bcb59231374fa47f282c441185873032e9ac674de971aa0e8` (`rc=[0, 0]`, `1.0–1.2 ms`)
