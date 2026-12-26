# Universal Runtime Primitives Audit (`MP-5f`)

Factual audit of pure-GS runtime/stdlib primitives on `STELS37/gs-code` `origin/main` (`59655d9ad7bf12174a4a054e2202686d544fc4ab`) per the addendum **«GS как универсальная платформа разработки»** (2026-12-26).

No roadmap item is marked complete without live runnable support.

## 1. Six Universal Categories (Current State vs Gaps)

| Category | Verified Existing Pure-GS / Runtime Modules | Runnable on `x86_64-linux` | Missing / Fail-Closed Gaps |
| --- | --- | --- | --- |
| **1. Monotonic clock / timers** | `std/time.gs`, `std/datetime.gs`, `std/timezone.gs`, `std/io.gs` (`clock_gettime` 228), `std/proc.gs` / `std/probe_proc.gs` (`nanosleep` 35, `effect(nanosleep)`), `src/selfhost/elf-clock.gs`, `src/selfhost/aarch64-elf.gs` (`a64_sys_clock_gettime` 113) | **Partial**: `clock_gettime(228)` & `nanosleep(35)` wired under `EF_TIME`/`EF_NET_TCP` | No unified high-resolution frame-pacing timer API (`deadline_ns`, `tick_budget_ms` for 16.7 ms 60 fps loop) or timerfd wrapper in `std/`. |
| **2. Event / input queues** | `std/durable-queue.gs`, `std/netstring.gs`, `std/bindgen_emit_ipc.gs`, `src/selfhost/elf-epoll.gs` (`epoll_create1` 291, `epoll_ctl` 233, `cap:event-loop`), `src/selfhost/aarch64-elf.gs` (`a64_sys_epoll_*` 20/21/22), `sys_poll` (7) lowered in S1–S4 | **Partial**: `poll(7)` and `epoll` syscall templates exist | No unified typed ring-buffer event/input queue (`KeyEvent`, `PointerEvent`, `ResizeEvent`, `NetEvent`, `TimerEvent`) and no OS input backend (`evdev`/Wayland/X11/browser). |
| **3. Collections / resource lifecycle** | `std/arena_metric.gs`, `std/elf-stream.gs`, `std/siphash24.gs`, `std/xxhash64.gs`, `std/netstring.gs`, `src/selfhost/arena-ops.gs` (`ints` packed arena) | **Partial**: deterministic `ints` arenas & hashing work | No general-purpose `std/` typed `vec`/`hash_map`/`ring_buf`/slab-pool with explicit borrow/free/drop lifecycle handles and bounded-capacity OOM contract. |
| **4. Persistent storage / snapshots** | `std/kv.gs`, `std/kv_contract.gs`, `std/kv_wal.gs`, `std/kv_wal_engine.gs`, `std/wal_frame.gs`, `std/sqlite_ro_btree.gs`, `std/os-fs.gs`, `std/symbol_store.gs`, `std/proof_receipt.gs`, `bootstrap/gs-seed.x86_64.elf` (`activate`/`rollback`/`verify-receipts`/`pins-*`) | **Strong**: atomic CAS activation, hash-chained `receipts.jsonl`, WAL engine, `fsync`/`openat` | No unified crash-safe snapshot/save-slot API (`snapshot_write(id, bytes)` / `snapshot_load(id)`) abstracting local FS vs browser IndexedDB/OPFS vs mobile sandbox. |
| **5. Graphics / surface command buffers** | `integration/core-tests-p141-150/p142_native_affine/`, `p143_native_affine_fold/`, `integration/native-bench-zero-libc/bench_{affine,layout,motion,renderer,vector}.gs`, `integration/greenchat-zero-libc/batch43/gs_greenchat_notify_render.gs` | **Compute-only**: pure math kernels (affine, layout, vector, motion) run deterministically | **Missing runtime surface**: no pure-GS command-buffer ABI (`clear`, `rect`, `path`, `blit`, `text`, `present`) and no window/GPU backend (Wayland/X11/Vulkan/WebGPU/Metal). |
| **6. Audio event / buffer descriptors** | Codec/header validation only in `integration/greenchat-io-wave{1,2,3}/` (media header magic/chunk framing); no `std/audio.gs` | **Absent** | **Missing completely**: no PCM buffer descriptor (`sample_rate`, `channels`, `format`, `frames`, `ptr/len`), no audio event queue, and no OS audio sink (PipeWire/ALSA/WebAudio/CoreAudio). |

## 2. Cross-Platform Target Readiness (Fail-Closed)

| Target | Actual Status | Verified Evidence / Missing Capability |
| --- | --- | --- |
| **`x86_64-linux`** | **Production / Primary** | Full `S1–S5` self-host fixpoint (`gen2 == gen3`), zero-libc ELF64, seccomp-BPF + Landlock ABI=6, `gs-seed` multicall CLI, `EF_NET_TCP`/`EF_NET_UDP=512` (live `SOCK_DGRAM` verified, `SIGSYS=-31` on `SOCK_STREAM`)/`EF_PROC`/`EF_TIME`, S5 `171,071 B`, bundle `733,320 B / 1,048,576 B` (headroom `315,256 B`). |
| **`aarch64-linux`** | **Prototype / Partial** | Syscall definitions in `src/selfhost/aarch64-elf.gs` (`clock_gettime` 113, `epoll_*` 20/21/22) and `src/selfhost/aarch64_elf_smoke.py` (QEMU smoke); not yet full self-host fixpoint or production runtime. |
| **`wasm32`** | **Contract / ABI only** | `bindings/gse4/gse4_wasm_abi.wat` and `benchmarks/agentic-arena/*_bwasm_*.gs` guard specs; no production zero-dep `gs -> wasm32` compiler backend wired into `S1–S5`. |
| **Desktop GUI (Wayland/X11/macOS/Win)** | **Not implemented** | No windowing, input, GPU present, or audio sink bindings in `std/`. |
| **Mobile (Android/iOS)** | **Not implemented** | No NDK/JNI/Metal/CoreAudio lifecycle host adapter in repo. |

## 3. Minimum Universal Runtime Interface (`2+ независимых контекста`)

Only primitives required by **at least two independent domains** (Games / 60 fps `16.7 ms`, Office, Servers, Interactive Apps) belong in the core runtime contract:

1. **Monotonic Time & Deadline**: `rt_now_ns() -> i64`, `rt_sleep_until_ns(deadline_ns: i64) -> i64` (`Games`, `Servers`, `Interactive Apps`).
2. **Unified Event / Input Ring**: `rt_poll(timeout_ms: i64) -> i32`, `rt_event_pop(out_buf) -> i32` covering timer, FD/socket, input, and lifecycle events (`Games`, `Servers`, `Interactive Apps`).
3. **Bounded Resource Pool / Arena**: `rt_arena_alloc(cap, align) -> handle`, `rt_arena_reset(handle)`, `rt_arena_drop(handle)` with deterministic OOM fail-closed (`Games`, `Office`, `Servers`).
4. **Atomic Snapshot / Storage**: `rt_snap_put(key, bytes, expect_sha) -> rc`, `rt_snap_get(key, out_buf) -> len`, `rt_snap_verify(key) -> rc` reusing existing CAS/receipt semantics (`Office`, `Games`, `Servers`).
5. **Surface Command Buffer (Host ABI)**: fixed little-endian command stream (`cmd_id`, `len`, payload) submitted via `rt_surface_present(cmd_buf, len) -> rc` (`Games`, `Interactive Apps`, `Desktop/Web`).
6. **Audio Frame / Event Descriptor (Host ABI)**: immutable descriptor `{sample_rate, channels, pcm_fmt, frames, data_offset, data_len}` submitted via `rt_audio_submit(desc_buf) -> rc` (`Games`, `Interactive Apps`).

## 4. Prioritized Next Architectural Steps (Non-Moratorium)
1. Stabilize **1–4** inside `std/` (`std/rt_clock.gs`, `std/rt_ring.gs`, `std/rt_snap.gs`) with zero new `.c` files and full `x86_64-linux` tests.
2. Define frozen binary wire ABIs for **5** (`rt_surface_present`) and **6** (`rt_audio_submit`) as pure-GS encoder/validator specs before writing any platform host adapter.
3. Advance `aarch64-linux` from smoke tests to verified `gen2 == gen3` self-host parity, then wire a single real `wasm32` emitter target for Web/browser hosting of **5** & **6**.
