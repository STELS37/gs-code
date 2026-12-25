# Universal Pure-GS Platform — Canonical Agent Guide

**Core Principle (`NO-PER-PROJECT-KERNELS`)**: Do **not** build a separate monolithic kernel in `apps/pure-gs/` for every new service or project. Every new project composes the shared zero-libc platform primitives and compiles as a thin domain handler via `--dep` in `< 1 s`.

---

## 1. Three-Layer Universal Architecture

1. **Shared Zero-Libc Subsystems (`selfhost-pure-gs/subsystems/`)** — Pre-compiled, `DET=true`, `ZERO_LIBC=true`, `SHA256SUMS`-verified ELF64 primitives shared across all projects.
2. **Composable Pure-GS Service SDK (`src/stdlib/service-kit.gs` + `src/stdlib/*.gs`)** — Linked directly into any thin service via `sh scripts/gs-selfhost-compile.sh <service.gs> <out.elf> --dep src/stdlib/service-kit.gs`.
3. **Thin Domain Service (`service.gs`, ~30–150 LOC)** — Contains **only** project-specific rules. Scaffolded, compiled, and certified in one command via `sh scripts/gs-new-service.sh <name> <target-dir>`.

> `apps/pure-gs/` is **closed** to ad-hoc per-project kernels — it holds only the 6 canonical reference/benchmark apps (`greenchat`, `ledger`, `myvpn`, `office-managers-os`, `slteshka`, `tender`) enforced by `GS_MANIFEST_ABI_SYNC`.

---

## 2. Fast Path: Native Zero-Sh CLI (`gs.elf`, 0 sh / 0 libc / < 1 s)

```sh
./selfhost-pure-gs/bin/gs.elf new-service my-webhook /path/to/services
```

What this automatically does (zero `/bin/sh` CLI runtime, zero Node, zero Python, zero libc):
- Invokes the Pure-GS governance kernel `selfhost-pure-gs/subsystems/service-scaffold/bin/service_scaffold.elf` (`10,594 B`, `18/18 PASS`) under empty environment (`envp={0}`) to enforce `NO-PER-PROJECT-KERNELS` in Pure-GS machine code (blocks `apps/pure-gs`, `..` traversal, and invalid names).
- Creates `<target-dir>/<name>/main.gs` directly via Linux syscalls (`mkdirat`, `openat`, `write`) calling `sk_http_gate`, `sk_exp_backoff_sec`, `sk_overlay_route`, `sk_chunk_count` from `src/stdlib/service-kit.gs`.
- Compiles via `scripts/gs-selfhost-compile.sh --dep src/stdlib/service-kit.gs` and verifies static zero-libc ELF64 (`PT_INTERP=0`, `PT_DYNAMIC=0`) natively inside `gs.elf`.
- Also supports zero-sh native subcommands: `gs.elf selftest`, `gs.elf check-path <name> <dir>`, `gs.elf list-std`, plus full platform dispatch (`doctor`, `test`, `bench`, `seal`, `verify-deps`, `bootstrap`, `compile`, `parity`, `apps`, `init`, `build`).
- Legacy compatibility shim: `sh scripts/gs-new-service.sh <name> <target-dir>`.

---

## 3. Shared Platform Catalog (Reuse — Never Reimplement)

### Cryptography & Encoding (`selfhost-pure-gs/subsystems/`)
| Subsystem | Binary | Size | Capabilities |
|---|---|---:|---|
| `aes-gcm` | `aes-gcm/bin/aes_gcm_*.elf` | prebuilt | AES-128/256-GCM authenticated encryption |
| `sha256-protocol` | `sha256-protocol/bin/sha256_protocol.elf` | `16,341 B` | FIPS 180-4 SHA-256, RFC 4231 HMAC-SHA256, RFC 5869 HKDF-SHA256 |
| `x25519` | `x25519/bin/x25519_protocol.elf` | `22,773 B` | RFC 7748 Curve25519 ECDH (completes TLS 1.3 + WireGuard triad) |
| `base64-url` | `base64-url/bin/base64_url.elf` | `25,173 B` | RFC 4648 Standard & URL-safe Base64 (padded/unpadded, strict fail-closed) |
| `keccak` / `mlkem-*` / `mldsa-*` | `*/bin/*.elf` | prebuilt | SHA-3 / Keccak, Post-Quantum ML-KEM & ML-DSA |

### Storage, Queues & Data (`selfhost-pure-gs/subsystems/`)
| Subsystem | Binary | Size | Capabilities |
|---|---|---:|---|
| `durable-queue` | `durable-queue/bin/durable_queue.elf` | `26,197 B` | 128-slot idempotent dedup, FIFO claim, lease TTL, monotonic progress, ack, 429/exp backoff, dead-letter, poll wake planner |
| `storage` / `storage-tree` / `row-page` | `*/bin/*.elf` | prebuilt | Page storage, B-tree indexing, row-page encoding |
| `utf8` / `unicode` / `unicode-nfc` / `binary` / `png` | `*/bin/*.elf` | prebuilt | Text, Unicode NFC, binary framing, PNG |

### Composable Stdlib (`src/stdlib/`)
| Module | Usage (`--dep`) | Provides |
|---|---|---|
| `src/stdlib/service-kit.gs` | `--dep src/stdlib/service-kit.gs` | `sk_http_gate`, `sk_exp_backoff_sec`, `sk_retry_delay_sec`, `sk_lease_expired`, `sk_poll_wait_ms`, `sk_chunk_count`, `sk_overlay_route`, `sk_pack_result` |
| `src/stdlib/http1.gs`, `http-server.gs`, `dns.gs`, `net-address.gs`, `wire.gs`, `datetime.gs`, `timezone.gs` | `--dep src/stdlib/<mod>.gs` | Protocol parsers, network addressing, time/schedule helpers |

---

## 4. Minimal Service Migration Template (`import std/...` + `scripts/gs build`)

All **45/45** canonical platform modules live in `std/manifest.tsv`. New services compose `import std/...` directly instead of duplicating logic or adding entries to `apps/pure-gs/`:

```gs
import std/http1
import std/json
import std/sha256
import std/storage
import std/service-kit
import std/datetime

fn app_main(payload_bytes:int, year:int) -> int =
  let status = sk_http_gate(1, 2, 1, payload_bytes, 4096) in
  status == 200
    ? (status + std_http1_is_keepalive(1, 0) + std_json_arena_words(4) +
       std_sha256_padded_bytes(payload_bytes) + std_storage_min_object_bytes(payload_bytes) +
       std_dt_is_leap_year(year))
    : status;
```

Build & verify in one command (reference: `examples/std-service-pilot/`, `5,187 B` zero-libc ELF64, 10 transitive modules):

```sh
sh scripts/gs build examples/std-service-pilot/main.gs /tmp/pilot.elf --regions 0 --scalars 2 --scalar-result
sh examples/smoke-std-examples.sh
sh scripts/gs verify-all
```

---

## 5. Mandatory Verification Before Landing

1. `sh scripts/gs-doctor.sh` — must pass `GS_SUBSYSTEMS_SHA256`, `GS_MANIFEST_ABI_SYNC`, `GS_UNIVERSAL_PLATFORM_GATE`, and `GS_DOCTOR_GATE_RC=0`.
2. `sh scripts/gs contracts` — pure-POSIX runner for `SHA256SUMS` + all 10 zero-libc contract gates (including `native-crypto-zero-libc --selftest` 18/18).
3. `sh scripts/gs verify-all` — unified one-shot acceptance pipeline (`commands=15`): `bootstrap` → `test` → `contracts` → `bench` → `apps` → `verify-std-imports` → `doctor` (`GS_VERIFY_ALL=PASS`).
2. Any new universal subsystem under `selfhost-pure-gs/subsystems/<name>/` must include `bin/*.elf` (`chmod 755`, `DET=true`, `ZERO_LIBC=true`), `MANIFEST.md`, and `SHA256SUMS`.
3. Never use `ints_set` result aliases twice in the same `let` scope (linear region updates must be consumed once); never use self-recursion in S2-targeted subsystems (use `iterate(...)` or unrolled helpers).
