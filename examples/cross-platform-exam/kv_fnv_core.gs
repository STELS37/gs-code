// Single-source cross-platform universality exam core (pure scalar, zero I/O).
// Compiles identically via scripts/gs-multi-target-router.py to:
//   - x86_64-linux-elf64  (native exec via gs-selfhost-compile.sh)
//   - aarch64-linux-elf64 (QEMU exec via gs-target-emit.py / gs_mini_lower.py)
//   - wasm32-mvp          (Node.js WebAssembly exec via gs-target-emit.py / gs_mini_lower.py)
//
// Implements a bounded 32-bit FNV-1a mixer + deterministic KV/game-tick state step.

fn mix_u32(x: int) -> int = x & 4294967295;

fn fnv1a_byte(h: int, b: int) -> int =
  mix_u32((mix_u32(h) ^ (b & 255)) * 16777619);

fn fnv1a_word4(h: int, w: int) -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(h, w & 255),
        (w >> 8) & 255
      ),
      (w >> 16) & 255
    ),
    (w >> 24) & 255
  );

fn kv_bucket_step(state: int, key: int, val: int) -> int =
  mix_u32(fnv1a_word4(fnv1a_word4(state, key), val) + ((key ^ val) & 65535));

fn cross_exam_run(seed: int, key: int, val: int) -> int =
  kv_bucket_step(
    kv_bucket_step(
      kv_bucket_step(
        fnv1a_word4(2166136261, seed),
        key,
        val
      ),
      key + 17,
      val + 31
    ),
    key + 53,
    (val * 3) + 7
  );
