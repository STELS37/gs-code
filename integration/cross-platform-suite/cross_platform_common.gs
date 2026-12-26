// integration/cross-platform-suite/cross_platform_common.gs
// Shared FNV-1a, frame/KV exam, and deterministic game-tick helpers for cross-platform gates.

fn u32(x: int) -> int = x & 4294967295;
fn fnv1a_byte(h: int, b: int) -> int =
  u32((u32(h) ^ (b & 255)) * 16777619);
fn fnv1a_u32(h: int, v: int) -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(h, v & 255),
        (v >> 8) & 255
      ),
      (v >> 16) & 255
    ),
    (v >> 24) & 255
  );
fn fnv1a_hello() -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(
          fnv1a_byte(2166136261, 104),
          101
        ),
        108
      ),
      108
    ),
    111
  );
fn gsf1_frame_ok(magic: int, payload_len: int, total_len: int) -> int =
  (magic == 826692423 && payload_len >= 0 && payload_len <= 504 && total_len == (8 + payload_len)) ? 1 : 0;
fn kv_bucket_step(state: int, key: int, val: int) -> int =
  u32(fnv1a_u32(fnv1a_u32(state, key), val) + ((key ^ val) & 65535));
fn cross_exam_run(seed: int, key: int, val: int) -> int =
  kv_bucket_step(
    kv_bucket_step(
      kv_bucket_step(
        fnv1a_u32(2166136261, seed),
        key,
        val
      ),
      key + 17,
      val + 31
    ),
    key + 53,
    (val * 3) + 7
  );
fn step_coord(pos: int, delta: int) -> int =
  (pos + 1000 + (delta % 1000)) % 1000;
fn game_tick_step(state_hash: int, input_dir: int, dt_ms: int) -> int =
  fnv1a_u32(
    fnv1a_u32(
      fnv1a_u32(
        fnv1a_u32(
          state_hash,
          step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63))
        ),
        step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63))
      ),
      (state_hash >> 20) & 4095
    ),
    dt_ms & 255
  );
fn run5(s: int, t: int) -> int =
  tick_at(tick_at(tick_at(tick_at(tick_at(s, t), t + 1), t + 2), t + 3), t + 4);
fn run25(s: int, t: int) -> int =
  run5(run5(run5(run5(run5(s, t), t + 5), t + 10), t + 15), t + 20);
fn run100(s: int, t: int) -> int =
  run25(run25(run25(run25(s, t), t + 25), t + 50), t + 75);
fn run200(s: int, t: int) -> int =
  run100(run100(s, t), t + 100);
fn tick_at(state_hash: int, t: int) -> int =
  game_tick_step(state_hash, (t * 5 + 3) & 15, (t % 3 == 0) ? 17 : 16);
