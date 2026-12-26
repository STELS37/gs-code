# Apache Kafka Binary Wire Protocol Security Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/kafka-wire-pure-gs/` implementing:

- **Strict framing**: 4-byte BE `message_size` decoded without signed i32 bit-31 shifts; rejects negative/zero/`< 8`, oversized (`> 65536` anti-DoS), truncated frames (`4 + message_size > buf_len`), and trailing garbage (`4 + message_size < buf_len`).
- **Header parsing & allowlist**: `RequestHeader` v0–v2 and `ResponseHeader` v0–v1; `api_key` allowlist covering Produce (`0`), Fetch (`1`), Metadata (`3`), OffsetCommit (`8`), OffsetFetch (`9`), JoinGroup (`11`), SyncGroup (`14`), SaslHandshake (`17`), and ApiVersions (`18`); rejects negative `api_version`.
- **Nullable `client_id` & flexible header guards**: validates nullable `client_id` length (`-1` or `0..128` within frame bounds), rejects control bytes (`< 0x20`, `0x7f`) and NUL in `client_id`, decodes canonical unsigned LEB128 varints (rejecting overlong encodings like `0x80 0x00` and 5-byte overflow), and enforces tagged-field count cap (`<= 16`) and bounds.

Implemented with strictly linear `s:ints` (per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, **zero nested `iterate`** (single flat state-machine loop across all 42 test cases), zero signed i32 bit-31 shifts, zero external imports, and zero modifications to `std/`.

## Build & Artifacts

Compile command:

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kafka-wire-pure-gs/kafka_wire_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kafka-wire-pure-gs/kafka_wire_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `kafka_wire_pure_gs_gate.gs` |  | `` |
| `kafka_wire_pure_gs_gate.elf` |  | `` |

ELF properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification

Executed twice under `env -i PATH=""` with 8192-int zeroed input region (`struct.pack('<Q', 8192) + bytes(32768)`):

- **Result**: `42/42 PASS` (`first_fail=0`)
- **Group 1 (checks 1–16)**: all 9 allowlisted `api_key`s (`REQ_V0`), `REQ_V1` nullable/empty/non-empty `client_id`, `REQ_V2` flexible headers with 0 and 1 tag, `RESP_V0`, `RESP_V1` — `g1_ok=1`
- **Group 2 (checks 17–28)**: negative/zero/`< 8`/`> 65536` `message_size`, truncated frame, trailing byte, disallowed `api_key` (`2`, `99`), negative `api_version`, invalid `client_id` lengths (`-2`, `129`, out-of-frame) — `g2_ok=1`
- **Group 3 (checks 29–42)**: NUL/LF/DEL in `client_id`, overlong/overflowing varints in `REQ_V2`/`RESP_V1`/standalone, `num_tags=17` cap rejection, `num_tags=16` boundary pass, tag bounds overflow, valid tagged `RESP_V1`, canonical varint vectors — `g3_ok=1`
- **Summary ABI** (`s[7936..7943]`): `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1262896715)`
- **Per-check flags**: `s[7944..7985]` (all `1`)
- **2-run output SHA-256 parity**: `6ea89fad9f11cac72ed64762d942481156152c6197c5585721629333179c1026` (`rc=[0, 0]`, `0.8–1.0 ms`)
