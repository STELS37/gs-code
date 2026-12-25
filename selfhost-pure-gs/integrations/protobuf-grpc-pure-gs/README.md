# Pure-GS Zero-Libc Protocol Buffers v3 & gRPC LPM Framing Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/protobuf-grpc-pure-gs/`.
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `protobuf_grpc_pure_gs_gate.gs` — Pure-GS implementation and 32-check fail-closed self-gate
- `protobuf_grpc_pure_gs_gate.elf` — static zero-libc ELF64 (`160,602 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/protobuf-grpc-pure-gs/protobuf_grpc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/protobuf-grpc-pure-gs/protobuf_grpc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–6 (Protobuf v3 Varint):** 1-byte (`0`, `1`, `127`), multi-byte (`150`, `300`, `16384`), and 64-bit max (`0xffffffffffffffff`, 10 bytes) roundtrips using trap-free i32 shift helpers; fail-closed rejection of overflow (`>64` bit / `>10` bytes), truncation, and non-canonical overlong encodings (`0x80 0x00`, `0x81 0x80 0x00`).
- **Checks 7–8 (ZigZag `sint32`/`sint64`):** signed/unsigned boundary roundtrips including `INT32_MIN`/`INT32_MAX` and `INT64_MIN`/`INT64_MAX`.
- **Checks 9–12 (`fixed32`/`fixed64` LE):** roundtrips and fail-closed truncation rejection (`<4` / `<8` bytes).
- **Checks 13–15 (Field Tags):** roundtrips (`f1/w0`, `f15/w2`, `f2047/w5`), fail-closed rejection of `field_number == 0` and invalid wire types `6` and `7`.
- **Checks 16–17 (Length-Delimited):** empty and `"testing"` roundtrips plus bounds rejection (`len > avail` and `len > MAX_PB_LEN=512`).
- **Checks 18–20 (Unknown-Field Skip & Nested Messages):** skip across wire types `0`/`1`/`2`/`5`, iterative frame-stack nested validation, and fail-closed rejection of `depth > max_depth` and inner length exceeding outer bounds.
- **Checks 21–29 (gRPC LPM Framing):** uncompressed (`flag=0`), compressed (`flag=1`), and empty frames; fail-closed rejection of truncated header/payload, invalid compressed flag (`0x02`, `0xff`), compressed-flag mismatch, `max_frame_len` overflow, and trailing bytes in strict single-frame mode.
- **Checks 30–32 (`grpc-status` & `grpc-message`):** canonical status codes `0..16` (reject empty, `17`, `"0a"`, `"01"`), printable ASCII and `%XX` percent-encoding validation (reject control bytes, malformed `%2Z`, truncated `%2`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `pb_ok` (`1`)
- `s[7941]` = `grpc_ok` (`1`)
- `s[7942]` = `abi_ver` (`1`)
- `s[7943]` = `magic` (`1346520914` = `0x50424752`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, `<Q 8192` + 32,768 zero bytes): `4fabb49a8ac9b9cc624adc0ba199feb40d519a4621d4ed106e9fe2a2463890b9` (`32,768 B`).
