# vhdx-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc Microsoft VHDX 1.0 File Type Identifier (`"vhdxfile"`), Header (`"head"`), and Region Table (`"regi"`) security verifier gate.

## Scope & Guarantees

- **Strict linear `s:ints`**: single-use linear bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero recursion, single flat `iterate(harness_tick, 1400, s1)` state machine (zero nested `iterate`), zero signed i32 bit-31 shifts, zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **File Type Identifier & Dual Header Framing**:
  - Exact 8-byte `"vhdxfile"` signature.
  - Dual `"head"` sections (Header 1 & Header 2): `log_version == 0`, `version == 1`, non-negative sequence numbers, fallback to the surviving valid header when one is corrupt, rejection of equal non-zero duplicate `sequence_number`.
  - Log bounds: `log_length > 0`, 1 MiB aligned, anti-DoS cap `<= 16 MiB`; `log_offset >= 1 MiB`, 1 MiB aligned.
- **Region Table (`"regi"`) & Security Guards**:
  - Exact `"regi"` signature and `reserved == 0`.
  - `entry_count` bounds (`1..2047`, test harness cap `<= 8`).
  - Region entries (32 B): `file_offset_high == 0`, `file_offset > 0` and 1 MiB aligned, `length > 0`, 1 MiB aligned, cap `<= 256 MiB`, overflow guard.
  - Pairwise checks: rejects duplicate region GUIDs and overlapping `[offset, offset + length)` ranges.
  - Requires both canonical VHDX 1.0 BAT (`2DC27766-F623-4200-9D64-115E9BFD4A08`) and Metadata (`8B7CA206-4790-4B9A-B8FE-575F050F886E`) GUIDs.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vhdx-hdr-pure-gs/vhdx_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vhdx-hdr-pure-gs/vhdx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
cd selfhost-pure-gs/integrations/vhdx-hdr-pure-gs && sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1447576664)` (`"VHDX"`).
- `s[7944..7985]`: per-check pass flags (`42/42`).
