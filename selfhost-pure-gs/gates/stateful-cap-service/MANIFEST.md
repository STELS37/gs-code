# Stateful Zero-Libc Capability Service E2E Gate (P4)

End-to-end pure-GS stateful KV + 16-slot durable ring-queue service kernel (`stateful_service_kernel.gs`) composing `std/frame-envelope` + `std/frame-abi` across 5 zero-copy regions (`--regions 5 --scalars 0 --geo 64,16,32,16,64,0,0,0 --region-result`).

## Architecture
- `r0 = out` (64 i32 words, RW): `[0..3]` response header, `[4..15]` response payload, `[16..63]` next persistent state (48 i32 words / 192 B).
- `r1 = hdr` (16 i32 words, RO): Frame Envelope v1 header (`magic=1196639540`, `ver=1`, `op`, `rlen`, `alen`, `rcap`, `nonce`, `deadline`).
- `r2 = req` (32 i32 words, RO): unpacked request payload (`key`, `val`, `item`).
- `r3 = auth` (16 i32 words, RO): principal ID, role level, granted capability bitmask, current epoch, authenticated token tag.
- `r4 = state` (64 i32 words, RO): persisted 48-word state loaded from on-disk `state.bin` with magic (`11966431`) and O(1) incremental checksum verified on every request.

## Opcodes & Capabilities
| Opcode | Operation | Required Cap | Payload Output |
|---|---|---|---|
| `1` | `KV_PUT(key, val)` | `2` (write) | `[prev_val, seq, kv_count]` |
| `2` | `KV_GET(key)` | `1` (read) | `[found, val, seq, kv_count]` |
| `3` | `KV_DEL(key)` | `2` (write) | `[deleted, seq, kv_count]` |
| `4` | `Q_ENQ(item)` | `4` (queue) | `[q_count, q_tail, seq]` |
| `5` | `Q_DEQ()` | `4` (queue) | `[item, q_count, q_head, seq]` |
| `6` | `STATS()` | `1` (read) | `[seq, kv_count, q_count, state_csum]` |

## Verification (`sh build_and_test.sh`)
- Compiles `gs_stateful_service.elf` twice via S1–S5 (`DET=true`, `INTERP=0 DYN=0 NEEDED=0`).
- Compiles standalone zero-libc seccomp-BPF runner (`gs_cap_bpf_run.elf`) from `examples/cap-io-service/manifest.json`.
- Verifies **12 persistent-state transactions** across separate process invocations under seccomp-BPF + **6 fail-closed security/integrity checks** (`CAP_DENIED=5`, `EXPIRED=6`, `AUTH_TAG=7`, `STATE_CORRUPT=8`, `Q_EMPTY=10`, `BAD_KEY=12`) with **18/18 byte-exact raw vs BPF parity** and zero state mutation on error.
