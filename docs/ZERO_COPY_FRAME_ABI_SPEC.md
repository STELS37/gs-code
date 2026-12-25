# Zero-Copy Frame / Slice ABI Specification (v1)

**Status:** Complete — All Phases 1–3 Implemented & Runtime-Verified (`std/frame-abi.gs`, `selfhost-pure-gs/gates/frame-abi/` 42/42 PASS, `selfhost-pure-gs/gates/frame-abi-apps/` 6/6 apps 84/84 parity PASS, `DET=true`, `zero_libc=1`)  
**Scope:** Removes the `--scalars 15` input arity ceiling for large pure-GS services (`myvpn`, `greenchat`, `ledger`, `office-managers-os`, `slteshka`, `tender`) without modifying the S1–S5 compiler bootstrap ABI or adding libc/heap dependencies.

## 1. Problem Statement

Current direct-scalar ELF entry points produced by `scripts/gs-selfhost-compile.sh` are capped at `--scalars 15` scalar `i64` inputs (and up to 8 `--regions` buffers via `--geo g0..g7`). As production services evolve:

- `myvpn` encodes 48+ bits of control/guard/relay state inside packed integers (`ctrl_flags`, `guard_flags`, `relay_mask`, etc.) to stay under the scalar cap.
- `greenchat` and `ledger` require variable-length request payloads (batch messages, multi-leg postings, signatures, metadata) that cannot fit naturally into fixed scalar registers.
- Bit-packing dozens of fields into 64-bit scalars complicates verification contracts (`requires`/`ensures`), increases instruction count for shift/subtract decoding (`mvpn_v326_st*`), and hurts symbol-level readability.

## 2. Design Goals

1. **Zero-Copy & Zero-Libc:** Operate strictly over a single caller-allocated `ints` region (`--regions 1 --scalars 0 --geo <cap>,0,0`). No `malloc`, no serialization runtime, no external dependencies.
2. **Unbounded Logical Arity:** Support arbitrarily many logical fields (16, 32, 64, ... `i64` words) up to the configured region capacity `cap` in a single ABI entry point.
3. **Deterministic & Bounded:** Explicit length prefix + bounds check against `cap` prevent out-of-bounds reads/writes. All error states are returned via explicit status codes in the output frame header.
4. **In-Place Response Framing:** The output frame is written back into the same region (`--region-result`) or summarized via a scalar status code (`--scalar-result`), enabling zero-allocation request/response cycles.
5. **Backward Compatible:** Works today on the canonical 5-stage zero-seed compiler (`selfhost-pure-gs/gen`) with zero changes to `scripts/gs-selfhost-compile.sh` or existing `apps/pure-gs/*`.

## 3. Wire / Memory Layout (`--regions 1`, `i64` word-addressed)

Each slot is a signed 64-bit integer (`int`) accessed via `ints_get(frame, idx, 0)` and `ints_set(frame, idx, val)`.

### 3.1 Input Frame Header (words `0..3`)

| Word Index | Field | Type | Description |
|---:|---|---|---|
| `0` | `magic` | `i64` | Protocol magic tag: `0x47534631` (`"GSF1"` = `1196639793`) |
| `1` | `version` | `i64` | ABI version (`1`) |
| `2` | `opcode` | `i64` | Service-defined operation code (e.g., `1` = reduce/validate, `2` = transform) |
| `3` | `payload_len` | `i64` | Number of valid `i64` payload words starting at word `4` (`0 <= payload_len <= cap - 4`) |

### 3.2 Input Payload (words `4 .. 4 + payload_len - 1`)

Logical fields are mapped sequentially by offset without bit-packing:

```
slice_get(frame, base, idx) = ints_get(frame, base + idx, 0)
```

For example, a 24-field MyVPN decision request uses `payload_len = 24` (words `4..27`) instead of packing 24 fields into bitfields across `<= 15` scalars.

### 3.3 Output Frame Header (written to words `0..3` on `--region-result`)

| Word Index | Field | Type | Description |
|---:|---|---|---|
| `0` | `magic` | `i64` | Echoes `0x47534631` (`"GSF1"`) |
| `1` | `status` | `i64` | `0` = OK, `1` = `ERR_BAD_MAGIC`, `2` = `ERR_BAD_VERSION`, `3` = `ERR_LEN_BOUNDS`, `4` = `ERR_BAD_OPCODE` |
| `2` | `out_len` | `i64` | Number of output payload words written starting at word `4` |
| `3` | `checksum` | `i64` | Deterministic rolling checksum over input/output slice |

### 3.4 Output Payload (words `4 .. 4 + out_len - 1`)

Service-specific result words written directly into the region via `ints_set`.

## 4. Safety & Validation Rules

Every Frame ABI entry function MUST validate before indexing payload words:

1. `magic == 1196639793` (`ERR_BAD_MAGIC = 1` otherwise).
2. `version == 1` (`ERR_BAD_VERSION = 2` otherwise).
3. `payload_len >= 0 && payload_len <= max_payload` (`ERR_LEN_BOUNDS = 3` otherwise), where `max_payload = region_cap - 4`.
4. `opcode` matches a known handler (`ERR_BAD_OPCODE = 4` otherwise).

Because all reads use `ints_get(frame, idx, 0)` with explicit length checks prior to access, malformed frames fail deterministically with non-zero `status` and never trigger undefined behavior.

## 5. Compiler Invocation Pattern

```sh
# Region-result entry (returns updated frame buffer in-place)
scripts/gs-selfhost-compile.sh \
  examples/zero-copy-frame-abi/frame_abi_example.gs \
  /tmp/frame_abi_region.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result

# Scalar-result entry (returns status/summary i64 without region copy-out)
scripts/gs-selfhost-compile.sh \
  examples/zero-copy-frame-abi/frame_abi_example.gs \
  /tmp/frame_abi_scalar.elf \
  --ordinal 0 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result
```

## 6. Migration Path for `apps/pure-gs/*`

1. **Phase 1 (Done):** Reference spec + compile-verified zero-libc example (`examples/zero-copy-frame-abi/test.sh`).
2. **Phase 2 (Done — Dual-Mode Fleet Adapters & Parity Gate):** Landed `selfhost-pure-gs/gates/frame-abi-apps/` wrapping all 6/6 `apps/pure-gs/*` kernels (`myvpn`, `greenchat`, `ledger`, `slteshka`, `office-managers-os`, `tender`) via real `import std/frame-abi` with ~3.3 KB overhead, `84/84` live bit-exact scalar-vs-frame parity and fail-closed assertions in `env -i PATH=""`, `DET=true`, and zero-libc verification.
3. **Phase 3 (Done — Native Reusable Library & Live Gate):** Landed `std/frame-abi.gs` (registered in `std/manifest.tsv`) with bounded slice accessors, fail-closed header validation, deterministic rolling checksum, and `iterate(...)`-based multi-slice reducers, backed by standalone pure-POSIX zero-libc gate `selfhost-pure-gs/gates/frame-abi/build_and_test.sh` (`gs_frame_abi_region.elf` 7,932 B, `gs_frame_abi_scalar.elf` 4,455 B, `42/42` live binary assertions across 24 unpacked fields and all 4 error codes `1..4`, `DET=true`, `SHA256SUMS` verified).

## 7. Production 6/6 Parity & Standalone seccomp-BPF Sandbox Verification

All 6/6 `apps/pure-gs/*` kernels have verified Zero-Copy Frame ABI v1 wrappers in `examples/zero-copy-frame-abi/` and run under both raw `gs_env_exec.elf` and the standalone zero-libc classic BPF seccomp runner `gs_cap_bpf_run.elf` (`9,680 B`, `20 insns / 160 B`, `--profile pure-kv --allow-stack-seccomp`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`). Every harness is wired into the pure-POSIX runner `scripts/test-zero-node-all.sh` (`zero_node=1`).

| App | ABI | `i32` slots | Frame ELF (B) | Parity Vectors | Neg Header | BPF Parity | Raw 10x (ms) | BPF 10x (ms) |
|---|---|---:|---:|---:|---:|---|---:|---:|
| `myvpn` | `16` (`i32`) | 16 | 6,519 | 120/120 (`mm=0`) | 4/4 | PASS (`out=12`) | 27 | 16 |
| `greenchat` | `16q` (`u64` pairs) | 32 | 385,975 | 120/120 (`mm=0`) | 4/4 | PASS (`out=90044`) | 22 | 20 |
| `ledger` | `15q` (`u64` pairs) | 30 | 303,191 | 120/120 (`mm=0`) | 4/4 | PASS (`out=12`) | 10 | 7 |
| `slteshka` | `15q` (`u64` pairs) | 30 | 186,759 | 120/120 (`mm=0`) | 4/4 | PASS (`out=99000`) | 10 | 15 |
| `tender` | `6q` (`u64` pairs) | 12 | 658,935 | 120/120 (`mm=0`) | 4/4 | PASS (`out=93072`) | 7 | 7 |
| `office-managers-os` | `8q` (`u64` pairs) | 16 | 397,831 | 120/120 (`mm=0`) | 4/4 | PASS (`out=-1`) | 24 | 15 |

- **Combined BPF summary:** `GS_FRAME_ABI_BPF_COMBO=PASS apps=6/6 neg=24/24 runner=9680B bpf=20insns/160B runs=10 total_raw_ms=100 total_bpf_ms=80 zero_libc=1` (zero latency regression).
- **Harnesses:** `examples/zero-copy-frame-abi/test_{myvpn,greenchat,ledger,slteshka,tender,office_managers}_parity.sh` and `examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh`.
- **Note:** `myvpn` also builds a deterministic `--region-result` ELF (`8,684 B`, `det=1`, `zero_libc=1`).

## 8. Multi-Region Service Envelope ABI (`std/frame-envelope.gs`)

For service-grade workloads that require strict memory separation between response output, metadata headers, request payloads, and capability/auth credentials, `std/frame-envelope.gs` (registered in `std/manifest.tsv`, importing `std/frame-abi`) defines a 4-region zero-copy ABI (`--regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result`):

- `r0` (`resp`, 64 `i32` slots): output status, opcode echo, error code, computed result, response length, deterministic auth tag, and response payload words.
- `r1` (`hdr`, 16 `i32` slots): envelope magic (`0x47534531` = `'GSE1'`), version (`1`), opcode (`1..3`), request field count (`<= 48`), capability bitmask requirement, and request timestamp.
- `r2` (`req`, 64 `i32` slots): unpacked request fields (`i32` array, zero bit-packing overhead).
- `r3` (`auth`, 16 `i32` slots): caller principal ID, granted capability mask (checked with native bitwise `&`), expiry deadline, and session nonce.

The standalone pure-POSIX zero-libc gate `selfhost-pure-gs/gates/frame-envelope/build_and_test.sh` compiles `gs_frame_envelope.elf` (`10,447 B`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`) and verifies `29/29` live assertions across 32 unpacked request fields, all 3 opcodes, native bitwise capability enforcement, deadline expiry, deterministic auth tagging, and all 7 fail-closed error codes (`1..7`), wired into `scripts/test-zero-node-all.sh`.

