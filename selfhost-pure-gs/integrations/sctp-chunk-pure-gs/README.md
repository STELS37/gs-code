# SCTP RFC 9260 Common Header, Split-16 CRC-32C & Chunk Guard — Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for **RFC 9260 SCTP**:

- Exact 12-byte common header (`src_port != 0`, `dst_port != 0`, verification tag checks).
- **Split-16 CRC-32C (Castagnoli, reflected polynomial `0x82F63B78`)** computed without signed 32-bit bit-31 shifts, with checksum bytes `8..11` zeroed and compared in little-endian wire order.
- Chunk framing (`length >= 4`, 4-byte zero-padding verification, exact packet bounds, anti-DoS cap of 16 chunks).
- Security & protocol guards: `INIT` requires `vtag == 0` and must be the sole chunk; `DATA`/`SACK`/`INIT-ACK`/`ABORT`/`SHUTDOWN` require `vtag != 0`; `SACK` exact gap/dup length bounds; RFC 9260 unknown chunk upper-2-bit actions (`00` STOP, `01` STOP+REPORT, `10` SKIP, `11` SKIP+REPORT).

Strict linear single-use `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no recursion, `iterate` only). Does **not** modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added or modified.

## Build & Verify ABI

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/sctp-chunk-pure-gs/sctp_chunk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sctp-chunk-pure-gs/sctp_chunk_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Input (`stdin`)**: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- **Output (`stdout`)**: `65536` bytes (`16384` signed `i32_le`).
- **Execution**: `env -i PATH="" ./sctp_chunk_pure_gs_gate.elf` (static ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Summary Layout (`s[16000..16007]`)

| Slot | Meaning | Expected |
| --- | --- | --- |
| `s[16000]` | `overall_ok` | `1` |
| `s[16001]` | `checks_passed` | `42` |
| `s[16002]` | `checks_total` | `42` |
| `s[16003]` | `first_fail_id` | `0` |
| `s[16004]` | `crc_hdr_ok` (checks 1..10) | `1` |
| `s[16005]` | `chunks_ok` (checks 11..34) | `1` |
| `s[16006]` | `sec_ok` (checks 35..42) | `1` |
| `s[16007]` | magic (`"SCT1"`) | `1396921393` (`0x53435431`) |

Per-check flags are stored at `s[4096..4137]` (`1` = PASS, `0` = FAIL).

## Coverage (42/42 PASS)

- **CRC-32C & Common Header (1..10)**: `"123456789"` -> `0xE3069283`, empty -> `0x00000000`, `0x00` -> `0x527D5351`; valid `ABORT`; reject truncated header, `src_port==0`, `dst_port==0`, flipped CRC byte, flipped payload byte, header-only packet with no chunks.
- **Chunk Types & Framing (11..34)**: `INIT`/`INIT-ACK`/`DATA` (incl. 4-byte zero padding)/`SACK` (incl. gap+dup)/`HEARTBEAT`/`HEARTBEAT-ACK`/`SHUTDOWN`/`SHUTDOWN-ACK`/`COOKIE-ECHO`+`COOKIE-ACK`/`SHUTDOWN-COMPLETE`; reject wrong `vtag`, bundled `INIT`, short `INIT`/`DATA`, bad `SACK` gap/dup length, `length < 4`, truncated chunk, nonzero padding byte.
- **Unknown Chunk Actions & Anti-DoS (35..42)**: reject `00` STOP (`0x15`) and `01` STOP+REPORT (`0x55`); allow `10` SKIP (`0x95`), `11` SKIP+REPORT (`0xD5`), and `DATA`+SKIP; reject `ABORT` with `vtag==0`; reject 17 chunks (limit 16) and accept exact 16 chunks.

## Error Codes (`s[2]`)

`0`=OK, `1`=TRUNCATED, `2`=ZERO_PORT, `3`=BAD_CRC32C, `4`=NO_CHUNKS, `5`=BAD_VTAG, `6`=BAD_CHUNK_LEN, `7`=NONZERO_PAD, `8`=UNKNOWN_STOP, `9`=UNKNOWN_STOP_REPORT, `10`=INIT_NOT_SOLE, `11`=BAD_SACK_BOUNDS, `12`=DOS_CHUNK_LIMIT.
