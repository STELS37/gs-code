// Platform-independent deterministic game step core (pure scalar, zero I/O).
// Compiles identically via scripts/gs-multi-target-router.py onto:
//   - x86_64-linux-elf64  (native exec via gs-selfhost-compile.sh)
//   - wasm32-mvp          (Node.js WebAssembly via gs-target-emit.py)
//   - aarch64-linux-elf64 (qemu-aarch64 via gs-target-emit.py)
//
// Models: (state_hash, input_dir, dt_ms, tick) -> new_state_hash
// using a bounded 32-bit FNV-1a mixer + position/score/collision projection.

/// Mask integer x to its unsigned 32-bit representation.
fn gtcc_u32(x: int) -> int = x & 4294967295;

/// Fold a single byte b into FNV-1a 32-bit hash state h.
fn w23_game_tick_crc_core_868f6f_fnv1a_byte(h: int, b: int) -> int =
  gtcc_u32((gtcc_u32(h) ^ (b & 255)) * 16777619);

/// Fold a 32-bit integer v byte-by-byte into FNV-1a hash state h.
fn w23_game_tick_crc_core_868f6f_fnv1a_u32(h: int, v: int) -> int =
  w23_game_tick_crc_core_868f6f_fnv1a_byte(
    w23_game_tick_crc_core_868f6f_fnv1a_byte(
      w23_game_tick_crc_core_868f6f_fnv1a_byte(
        w23_game_tick_crc_core_868f6f_fnv1a_byte(h, v & 255),
        (v >> 8) & 255
      ),
      (v >> 16) & 255
    ),
    (v >> 24) & 255
  );

/// Advance coordinate pos by delta with wrap/bounds handling.
fn w23_game_tick_crc_core_868f6f_step_coord(pos: int, delta: int) -> int =
  (pos + 1000 + (delta % 1000)) % 1000;

/// Compute the next deterministic game state hash for input_dir and dt_ms.
fn w23_game_tick_crc_core_868f6f_game_tick_step(state_hash: int, input_dir: int, dt_ms: int) -> int =
  w23_game_tick_crc_core_868f6f_fnv1a_u32(
    w23_game_tick_crc_core_868f6f_fnv1a_u32(
      w23_game_tick_crc_core_868f6f_fnv1a_u32(
        w23_game_tick_crc_core_868f6f_fnv1a_u32(
          state_hash,
          w23_game_tick_crc_core_868f6f_step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63))
        ),
        w23_game_tick_crc_core_868f6f_step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63))
      ),
      (state_hash >> 20) & 4095
    ),
    dt_ms & 255
  );
