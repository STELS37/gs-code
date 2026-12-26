# qcow2-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc QEMU QCOW2 v2/v3 image header, table alignment, and backing-file path-traversal/SSRF security verifier gate.

## Scope & Guarantees

- **Strict linear `s:ints`**: single-use linear bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero recursion, single flat `iterate(harness_tick, 800, s1)` state machine (zero nested `iterate`), zero signed i32 bit-31 shifts, zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **QCOW2 v2/v3 Header Framing**:
  - Exact BE magic `"QFI\xFB"` (`0x514649FB`).
  - `version` in `{2, 3}`, `cluster_bits` in `9..21` (`cluster_size = 2^cluster_bits`).
  - Virtual `size > 0` with safe anti-bomb cap (`high32 == 0 && size <= 1 GiB`).
  - `crypt_method` allowlist `{0, 1, 2}`.
  - v3 extended header: `refcount_order` in `0..6`, `header_length >= 104`, 8-byte aligned, `<= 4096`.
- **Table & Backing-File Security Guards**:
  - `l1_table_offset` and `refcount_table_offset` non-zero, high32 `== 0`, and `cluster_size` aligned.
  - Non-overlapping `l1_table` and `refcount_table` byte ranges.
  - `l1_size` (`1..65536`) consistent with `size` and `cluster_size`; `refcount_table_clusters` in `1..4096`.
  - Optional `backing_file_offset`/`backing_file_size`: consistent zero/non-zero pairing, `<= 1023` B, within buffer bounds, rejects control/NUL bytes, `".."` path traversal, and `"://"` URI SSRF schemes.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/qcow2-hdr-pure-gs/qcow2_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/qcow2-hdr-pure-gs/qcow2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
cd selfhost-pure-gs/integrations/qcow2-hdr-pure-gs && sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1363365682)` (`"QCW2"`).
- `s[7944..7985]`: per-check pass flags (`42/42`).
