import "std/session_loop.gs";

// Pure-GS Universal Game Core Persistent Session Runner (x86_64-linux-elf64, zero-libc)
// Reuses canonical std/session_loop.gs to serve multiple Frame ABI v1 requests
// (<II64i> request -> <64i> response) in a single process with ZERO fork+exec per tick.
//
// Build (2/2 deterministic zero-libc ELF64, no compiler hacks, no new .c):
//   env -i ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
//     examples/universal-game-exam/game_session.gs <out.elf> \
//     --cli --no-isolate --regions 0 --scalars 0
//
// Exit codes (fail-closed):
//   0 = clean EOF on stdin
//   1 = mmap allocation failure
//   2 = truncated frame or read error
//   3 = invalid Frame ABI v1 header (slot_count != 64 or flags != 0)
//   4 = write error

// Composed with std/session_loop.gs at build time (zero edit to shared std/manifest.tsv).

effect(mmap)
/// Reads a game session state word by index.
fn w33_game_sessi_2_gs_get(buf:int, idx:int) -> int =
  sloop_rd_i32(buf, idx * 4);

effect(mmap)
/// Writes a game session state word by index.
fn w33_game_sessi_2_gs_set(buf:int, idx:int, v:int) -> int =
  sloop_wr_i32(buf, idx * 4, v);

/// Returns the absolute value of a signed integer.
fn g_abs(x:int) -> int =
  x < 0 ? (0 - x) : x;

/// Clamps an integer value within inclusive min and max bounds.
fn g_clamp(x:int, lo:int, hi:int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

/// Advances the deterministic game PRNG seed.
fn g_next_seed(seed:int) -> int =
  let s = seed < 0 ? (0 - seed) : seed in
  let s2 = s % 1000003 in
  (s2 * 757 + 12347) % 1000003;

/// Computes a deterministic hash over the current game state.
fn g_state_hash(ver:int, tick:int, aw:int, ah:int, px:int, py:int, hp:int,
                tx:int, ty:int, score:int, combo:int, seed:int, cols:int) -> int =
  let h0 = 17 in
  let h1 = (h0 * 31 + ver) % 1000000007 in
  let h2 = (h1 * 31 + tick) % 1000000007 in
  let h3 = (h2 * 31 + aw) % 1000000007 in
  let h4 = (h3 * 31 + ah) % 1000000007 in
  let h5 = (h4 * 31 + px) % 1000000007 in
  let h6 = (h5 * 31 + py) % 1000000007 in
  let h7 = (h6 * 31 + hp) % 1000000007 in
  let h8 = (h7 * 31 + tx) % 1000000007 in
  let h9 = (h8 * 31 + ty) % 1000000007 in
  let h10 = (h9 * 31 + score) % 1000000007 in
  let h11 = (h10 * 31 + combo) % 1000000007 in
  let h12 = (h11 * 31 + seed) % 1000000007 in
  (h12 * 31 + cols) % 1000000007;

/// Checks whether a controller input axis value is within range.
fn g_valid_axis(v:int) -> int =
  (v == -1 || v == 0 || v == 1) ? 1 : 0;

/// Validates invariants of the current v2 game session state.
fn g_valid_state(ver:int, tick:int, aw:int, ah:int, px:int, py:int, hp:int,
                 tx:int, ty:int, score:int, combo:int, seed:int, cols:int) -> int =
  (ver == 2 &&
   tick >= 0 && tick <= 100000000 &&
   aw > 0 && aw <= 10000 &&
   ah > 0 && ah <= 10000 &&
   px >= 0 && px <= aw &&
   py >= 0 && py <= ah &&
   hp >= 0 && hp <= 100 &&
   tx >= 0 && tx <= aw &&
   ty >= 0 && ty <= ah &&
   score >= 0 && score <= 100000000 &&
   combo >= 0 && combo <= 100000 &&
   seed >= 0 && seed < 1000003 &&
   cols >= 0 && cols <= 100000000) ? 1 : 0;

effect(mmap)
/// Records an error code in the session response state.
fn g_set_err(buf:int, code:int) -> int =
  w33_game_sessi_2_gs_set(w33_game_sessi_2_gs_set(buf, 1, code), 24, 0);

effect(mmap)
/// Serializes the current game state record into the output buffer.
fn g_write_state(buf:int, ver:int, tick:int, aw:int, ah:int, px:int, py:int, hp:int,
                 tx:int, ty:int, score:int, combo:int, seed:int, cols:int, hash:int) -> int =
  let b1 = w33_game_sessi_2_gs_set(buf, 2, ver) in
  let b2 = w33_game_sessi_2_gs_set(b1, 3, tick) in
  let b3 = w33_game_sessi_2_gs_set(b2, 4, aw) in
  let b4 = w33_game_sessi_2_gs_set(b3, 5, ah) in
  let b5 = w33_game_sessi_2_gs_set(b4, 6, px) in
  let b6 = w33_game_sessi_2_gs_set(b5, 7, py) in
  let b7 = w33_game_sessi_2_gs_set(b6, 8, hp) in
  let b8 = w33_game_sessi_2_gs_set(b7, 9, tx) in
  let b9 = w33_game_sessi_2_gs_set(b8, 10, ty) in
  let b10 = w33_game_sessi_2_gs_set(b9, 11, score) in
  let b11 = w33_game_sessi_2_gs_set(b10, 12, combo) in
  let b12 = w33_game_sessi_2_gs_set(b11, 13, seed) in
  let b13 = w33_game_sessi_2_gs_set(b12, 14, cols) in
  w33_game_sessi_2_gs_set(b13, 15, hash);

effect(mmap)
/// Serializes the graphics frame summary into the output buffer.
fn g_write_gfx(buf:int, aw:int, ah:int, px:int, py:int, hp:int,
               tx:int, ty:int, hit:int) -> int =
  let b1 = w33_game_sessi_2_gs_set(buf, 24, 3) in
  let b2 = w33_game_sessi_2_gs_set(b1, 25, 1) in
  let b3 = w33_game_sessi_2_gs_set(b2, 26, aw) in
  let b4 = w33_game_sessi_2_gs_set(b3, 27, ah) in
  let b5 = w33_game_sessi_2_gs_set(b4, 28, 2) in
  let b6 = w33_game_sessi_2_gs_set(b5, 29, px) in
  let b7 = w33_game_sessi_2_gs_set(b6, 30, py) in
  let b8 = w33_game_sessi_2_gs_set(b7, 31, hp) in
  let b9 = w33_game_sessi_2_gs_set(b8, 32, 3) in
  let b10 = w33_game_sessi_2_gs_set(b9, 33, tx) in
  let b11 = w33_game_sessi_2_gs_set(b10, 34, ty) in
  w33_game_sessi_2_gs_set(b11, 35, hit == 1 ? 2 : 1);

effect(mmap)
/// Serializes the audio mix state summary into the output buffer.
fn g_write_audio(buf:int, hit:int, combo:int) -> int =
  let cnt = hit == 1 ? (combo >= 3 ? 2 : 1) : 0 in
  let ev = hit == 1 ? (combo >= 3 ? 102 : 101) : 0 in
  let vol = hit == 1 ? 80 : 0 in
  let raw_pitch = 440 + combo * 40 in
  let pitch = hit == 1 ? (raw_pitch > 1200 ? 1200 : raw_pitch) : 0 in
  let b1 = w33_game_sessi_2_gs_set(buf, 40, cnt) in
  let b2 = w33_game_sessi_2_gs_set(b1, 41, ev) in
  let b3 = w33_game_sessi_2_gs_set(b2, 42, vol) in
  w33_game_sessi_2_gs_set(b3, 43, pitch);

effect(mmap)
/// Advances the game simulation by one deterministic input tick.
fn g_do_step(buf:int) -> int =
  let dt = w33_game_sessi_2_gs_get(buf, 16) in
  let mx = w33_game_sessi_2_gs_get(buf, 17) in
  let my = w33_game_sessi_2_gs_get(buf, 18) in
  let act = w33_game_sessi_2_gs_get(buf, 19) in
  (dt <= 0 || dt > 100) ? g_set_err(buf, 2) :
  ((g_valid_axis(mx) == 0 || g_valid_axis(my) == 0 || (act != 0 && act != 1)) ? g_set_err(buf, 3) :
  (let ver = w33_game_sessi_2_gs_get(buf, 2) in
   let tick = w33_game_sessi_2_gs_get(buf, 3) in
   let aw = w33_game_sessi_2_gs_get(buf, 4) in
   let ah = w33_game_sessi_2_gs_get(buf, 5) in
   let px = w33_game_sessi_2_gs_get(buf, 6) in
   let py = w33_game_sessi_2_gs_get(buf, 7) in
   let hp = w33_game_sessi_2_gs_get(buf, 8) in
   let tx = w33_game_sessi_2_gs_get(buf, 9) in
   let ty = w33_game_sessi_2_gs_get(buf, 10) in
   let score = w33_game_sessi_2_gs_get(buf, 11) in
   let combo = w33_game_sessi_2_gs_get(buf, 12) in
   let seed = w33_game_sessi_2_gs_get(buf, 13) in
   let cols = w33_game_sessi_2_gs_get(buf, 14) in
   g_valid_state(ver, tick, aw, ah, px, py, hp, tx, ty, score, combo, seed, cols) == 0 ?
     g_set_err(buf, 4) :
   (let speed = act == 1 ? 2 : 1 in
    let step = (dt * speed) / 2 in
    let eff_step = step < 1 ? 1 : step in
    let npx = g_clamp(px + mx * eff_step, 0, aw) in
    let npy = g_clamp(py + my * eff_step, 0, ah) in
    let dx = g_abs(npx - tx) in
    let dy = g_abs(npy - ty) in
    let hit = (dx <= 24 && dy <= 24) ? 1 : 0 in
    let nseed1 = hit == 1 ? g_next_seed(seed) : seed in
    let nseed2 = hit == 1 ? g_next_seed(nseed1) : seed in
    let ntx = hit == 1 ? (nseed1 % (aw + 1)) : tx in
    let nty = hit == 1 ? (nseed2 % (ah + 1)) : ty in
    let ncombo = hit == 1 ? (combo + 1) : combo in
    let nscore = hit == 1 ? (score + 10 + ncombo * 2) : score in
    let ncols = hit == 1 ? (cols + 1) : cols in
    let ntick = tick + 1 in
    let nhash = g_state_hash(ver, ntick, aw, ah, npx, npy, hp, ntx, nty, nscore, ncombo, nseed2, ncols) in
    let b_ok = w33_game_sessi_2_gs_set(buf, 1, 0) in
    let b_st = g_write_state(b_ok, ver, ntick, aw, ah, npx, npy, hp, ntx, nty, nscore, ncombo, nseed2, ncols, nhash) in
    let b_gfx = g_write_gfx(b_st, aw, ah, npx, npy, hp, ntx, nty, hit) in
    let b_aud = g_write_audio(b_gfx, hit, ncombo) in
    let b_o1 = w33_game_sessi_2_gs_set(b_aud, 48, hit) in
    let b_o2 = w33_game_sessi_2_gs_set(b_o1, 49, eff_step) in
    let b_o3 = w33_game_sessi_2_gs_set(b_o2, 50, nhash) in
    w33_game_sessi_2_gs_set(b_o3, 51, dt))));

/// Validates a legacy v1 game session save record.
fn g_valid_v1(magic:int, v1ver:int, v1tick:int, v1x:int, v1y:int, v1score:int) -> int =
  magic != 1446199601 ? 0 :
  (v1ver != 1 ? 0 :
  ((v1tick < 0 || v1tick > 100000000) ? 0 :
  ((v1x < 0 || v1x > 1000) ? 0 :
  ((v1y < 0 || v1y > 1000) ? 0 :
  ((v1score < 0 || v1score > 100000000) ? 0 : 1)))));

effect(mmap)
/// Migrates a validated v1 game save record to v2 format.
fn g_do_migrate_v1_to_v2(buf:int) -> int =
  let magic = w33_game_sessi_2_gs_get(buf, 48) in
  let v1ver = w33_game_sessi_2_gs_get(buf, 49) in
  let v1tick = w33_game_sessi_2_gs_get(buf, 50) in
  let v1x = w33_game_sessi_2_gs_get(buf, 51) in
  let v1y = w33_game_sessi_2_gs_get(buf, 52) in
  let v1score = w33_game_sessi_2_gs_get(buf, 53) in
  g_valid_v1(magic, v1ver, v1tick, v1x, v1y, v1score) == 0 ?
  g_set_err(buf, 5) :
  (let seed = g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (g_next_seed(seed) % 900) + 50 in
   let nhash = g_state_hash(2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0) in
   let b_ok = w33_game_sessi_2_gs_set(buf, 1, 0) in
   let b_st = g_write_state(b_ok, 2, v1tick, 1000, 1000, v1x, v1y, 100, tx, ty, v1score, 0, seed, 0, nhash) in
   let b_m1 = w33_game_sessi_2_gs_set(b_st, 54, 2) in
   w33_game_sessi_2_gs_set(b_m1, 55, 1));

effect(mmap)
/// Validates a serialized game session record against schema rules.
fn g_do_validate(buf:int) -> int =
  let ver = w33_game_sessi_2_gs_get(buf, 2) in
  let tick = w33_game_sessi_2_gs_get(buf, 3) in
  let aw = w33_game_sessi_2_gs_get(buf, 4) in
  let ah = w33_game_sessi_2_gs_get(buf, 5) in
  let px = w33_game_sessi_2_gs_get(buf, 6) in
  let py = w33_game_sessi_2_gs_get(buf, 7) in
  let hp = w33_game_sessi_2_gs_get(buf, 8) in
  let tx = w33_game_sessi_2_gs_get(buf, 9) in
  let ty = w33_game_sessi_2_gs_get(buf, 10) in
  let score = w33_game_sessi_2_gs_get(buf, 11) in
  let combo = w33_game_sessi_2_gs_get(buf, 12) in
  let seed = w33_game_sessi_2_gs_get(buf, 13) in
  let cols = w33_game_sessi_2_gs_get(buf, 14) in
  let got_hash = w33_game_sessi_2_gs_get(buf, 15) in
  let ok_s = g_valid_state(ver, tick, aw, ah, px, py, hp, tx, ty, score, combo, seed, cols) in
  let exp_hash = g_state_hash(ver, tick, aw, ah, px, py, hp, tx, ty, score, combo, seed, cols) in
  (ok_s == 1 && got_hash == exp_hash) ?
    w33_game_sessi_2_gs_set(w33_game_sessi_2_gs_set(buf, 1, 0), 50, exp_hash) :
    g_set_err(buf, 4);

effect(mmap)
/// Runs built-in simulation, migration, and validation self-tests.
fn g_do_selftest(buf:int) -> int =
  let t1 = g_clamp(-5, 0, 1000) == 0 ? 1 : 0 in
  let t2 = g_clamp(1200, 0, 1000) == 1000 ? 1 : 0 in
  let t3 = g_valid_axis(-1) == 1 && g_valid_axis(2) == 0 ? 1 : 0 in
  let t4 = g_next_seed(42) == g_next_seed(42) ? 1 : 0 in
  let t5 = g_valid_state(2, 0, 1000, 1000, 500, 500, 100, 520, 520, 0, 0, 42, 0) == 1 ? 1 : 0 in
  let t6 = g_valid_state(1, 0, 1000, 1000, 500, 500, 100, 520, 520, 0, 0, 42, 0) == 0 ? 1 : 0 in
  let t7 = g_valid_state(2, 0, 1000, 1000, 1001, 500, 100, 520, 520, 0, 0, 42, 0) == 0 ? 1 : 0 in
  let h1 = g_state_hash(2, 1, 1000, 1000, 10, 20, 100, 50, 60, 0, 0, 42, 0) in
  let h2 = g_state_hash(2, 1, 1000, 1000, 10, 20, 100, 50, 60, 0, 0, 42, 0) in
  let h3 = g_state_hash(2, 2, 1000, 1000, 10, 20, 100, 50, 60, 0, 0, 42, 0) in
  let t8 = (h1 == h2 && h1 != h3) ? 1 : 0 in
  let passed = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  w33_game_sessi_2_gs_set(w33_game_sessi_2_gs_set(buf, 1, passed == 8 ? 0 : 1), 2, passed);

effect(mmap)
/// Records a logical-time error code and clears partial/render outputs.
fn g_lt_set_err(buf:int, code:int) -> int =
  let b0 = w33_game_sessi_2_gs_set(buf, 1, code) in
  let b1 = w33_game_sessi_2_gs_set(b0, 24, 0) in
  let b2 = w33_game_sessi_2_gs_set(b1, 40, 0) in
  let b3 = w33_game_sessi_2_gs_set(b2, 52, 0) in
  let b4 = w33_game_sessi_2_gs_set(b3, 54, 0) in
  w33_game_sessi_2_gs_set(b4, 56, 0);

effect(mmap)
/// Advances logical simulation state by exactly one fixed 16ms tick.
fn g_lt_tick_once(buf:int, mx:int, my:int, act:int) -> int =
  let ver = w33_game_sessi_2_gs_get(buf, 2) in
  let tick = w33_game_sessi_2_gs_get(buf, 3) in
  let aw = w33_game_sessi_2_gs_get(buf, 4) in
  let ah = w33_game_sessi_2_gs_get(buf, 5) in
  let px = w33_game_sessi_2_gs_get(buf, 6) in
  let py = w33_game_sessi_2_gs_get(buf, 7) in
  let hp = w33_game_sessi_2_gs_get(buf, 8) in
  let tx = w33_game_sessi_2_gs_get(buf, 9) in
  let ty = w33_game_sessi_2_gs_get(buf, 10) in
  let score = w33_game_sessi_2_gs_get(buf, 11) in
  let combo = w33_game_sessi_2_gs_get(buf, 12) in
  let seed = w33_game_sessi_2_gs_get(buf, 13) in
  let cols = w33_game_sessi_2_gs_get(buf, 14) in
  let speed = act == 1 ? 2 : 1 in
  let eff_step = 8 * speed in
  let npx = g_clamp(px + mx * eff_step, 0, aw) in
  let npy = g_clamp(py + my * eff_step, 0, ah) in
  let dx = g_abs(npx - tx) in
  let dy = g_abs(npy - ty) in
  let collected = (dx <= 16 && dy <= 16) ? 1 : 0 in
  let nseed = g_next_seed(seed) in
  let ntx = collected == 1 ? ((nseed % aw) >= 0 ? (nseed % aw) : 0) : tx in
  let nty = collected == 1 ? (((nseed / 7) % ah) >= 0 ? ((nseed / 7) % ah) : 0) : ty in
  let ncombo = collected == 1 ? combo + 1 : combo in
  let nscore = collected == 1 ? score + 10 * ncombo : score in
  let ncols = collected == 1 ? cols + 1 : cols in
  let ntick = tick + 1 in
  let nhash = g_state_hash(ver, ntick, aw, ah, npx, npy, hp, ntx, nty, nscore, ncombo, nseed, ncols) in
  let bw = g_write_state(buf, ver, ntick, aw, ah, npx, npy, hp, ntx, nty, nscore, ncombo, nseed, ncols, nhash) in
  w33_game_sessi_2_gs_set(bw, 48, collected);

effect(mmap)
/// Runs bounded fixed-step logical ticks (0..10) without mutating render/audio state.
fn g_lt_run_n(buf:int, n:int, mx:int, my:int, act:int) -> int =
  n <= 0 ? w33_game_sessi_2_gs_set(buf, 48, 0) :
  let b1 = g_lt_tick_once(buf, mx, my, act) in
  n == 1 ? b1 :
  let b2 = g_lt_tick_once(b1, mx, my, act) in
  n == 2 ? b2 :
  let b3 = g_lt_tick_once(b2, mx, my, act) in
  n == 3 ? b3 :
  let b4 = g_lt_tick_once(b3, mx, my, act) in
  n == 4 ? b4 :
  let b5 = g_lt_tick_once(b4, mx, my, act) in
  n == 5 ? b5 :
  let b6 = g_lt_tick_once(b5, mx, my, act) in
  n == 6 ? b6 :
  let b7 = g_lt_tick_once(b6, mx, my, act) in
  n == 7 ? b7 :
  let b8 = g_lt_tick_once(b7, mx, my, act) in
  n == 8 ? b8 :
  let b9 = g_lt_tick_once(b8, mx, my, act) in
  n == 9 ? b9 :
  g_lt_tick_once(b9, mx, my, act);

effect(mmap)
/// Mode 4: separates fixed 16ms logical time from render/input/view lifecycle.
fn g_do_logical_time_step(buf:int) -> int =
  let elapsed = w33_game_sessi_2_gs_get(buf, 16) in
  let mx = w33_game_sessi_2_gs_get(buf, 17) in
  let my = w33_game_sessi_2_gs_get(buf, 18) in
  let act = w33_game_sessi_2_gs_get(buf, 19) in
  let ui_flags = w33_game_sessi_2_gs_get(buf, 20) in
  let accum_in = w33_game_sessi_2_gs_get(buf, 21) in
  let max_steps = w33_game_sessi_2_gs_get(buf, 22) in
  let input_ts = w33_game_sessi_2_gs_get(buf, 23) in
  (elapsed < 0 || elapsed > 60000 || accum_in < 0 || accum_in > 160 || max_steps < 1 || max_steps > 10 || input_ts < 0) ?
    g_lt_set_err(buf, 2) :
  ((g_valid_axis(mx) == 0 || g_valid_axis(my) == 0 || (act != 0 && act != 1) || ui_flags < 0 || ui_flags > 7) ?
    g_lt_set_err(buf, 3) :
  (let ver = w33_game_sessi_2_gs_get(buf, 2) in
   let tick = w33_game_sessi_2_gs_get(buf, 3) in
   let aw = w33_game_sessi_2_gs_get(buf, 4) in
   let ah = w33_game_sessi_2_gs_get(buf, 5) in
   let px = w33_game_sessi_2_gs_get(buf, 6) in
   let py = w33_game_sessi_2_gs_get(buf, 7) in
   let hp = w33_game_sessi_2_gs_get(buf, 8) in
   let tx = w33_game_sessi_2_gs_get(buf, 9) in
   let ty = w33_game_sessi_2_gs_get(buf, 10) in
   let score = w33_game_sessi_2_gs_get(buf, 11) in
   let combo = w33_game_sessi_2_gs_get(buf, 12) in
   let seed = w33_game_sessi_2_gs_get(buf, 13) in
   let cols = w33_game_sessi_2_gs_get(buf, 14) in
   g_valid_state(ver, tick, aw, ah, px, py, hp, tx, ty, score, combo, seed, cols) == 0 ?
     g_lt_set_err(buf, 4) :
   (((ui_flags & 6) != 0) ?
     (let b0 = w33_game_sessi_2_gs_set(buf, 1, 0) in
      let b1 = w33_game_sessi_2_gs_set(b0, 24, 0) in
      let b2 = w33_game_sessi_2_gs_set(b1, 40, 0) in
      let b3 = w33_game_sessi_2_gs_set(b2, 50, w33_game_sessi_2_gs_get(b2, 15)) in
      let b4 = w33_game_sessi_2_gs_set(b3, 52, 0) in
      let b5 = w33_game_sessi_2_gs_set(b4, 53, accum_in) in
      let b6 = w33_game_sessi_2_gs_set(b5, 54, 0) in
      let b7 = w33_game_sessi_2_gs_set(b6, 55, ui_flags) in
      w33_game_sessi_2_gs_set(b7, 56, 0)) :
   (let total_ms = accum_in + elapsed in
    let due_steps = total_ms / 16 in
    (total_ms > 160 || due_steps > max_steps) ?
      (let be = g_lt_set_err(buf, 6) in
       let be1 = w33_game_sessi_2_gs_set(be, 53, accum_in) in
       w33_game_sessi_2_gs_set(be1, 55, ui_flags)) :
    (let accum_out = total_ms % 16 in
     let br = g_lt_run_n(buf, due_steps, mx, my, act) in
     let render_ok = (ui_flags & 1) == 0 ? 1 : 0 in
     let b_ok = w33_game_sessi_2_gs_set(br, 1, 0) in
     let b_pres = render_ok == 1 ?
       g_write_audio(
         g_write_gfx(
           b_ok,
           w33_game_sessi_2_gs_get(b_ok, 4),
           w33_game_sessi_2_gs_get(b_ok, 5),
           w33_game_sessi_2_gs_get(b_ok, 6),
           w33_game_sessi_2_gs_get(b_ok, 7),
           w33_game_sessi_2_gs_get(b_ok, 8),
           w33_game_sessi_2_gs_get(b_ok, 9),
           w33_game_sessi_2_gs_get(b_ok, 10),
           w33_game_sessi_2_gs_get(b_ok, 48)
         ),
         w33_game_sessi_2_gs_get(b_ok, 48),
         w33_game_sessi_2_gs_get(b_ok, 12)
       ) :
       w33_game_sessi_2_gs_set(w33_game_sessi_2_gs_set(b_ok, 24, 0), 40, 0) in
     let b_o1 = w33_game_sessi_2_gs_set(b_pres, 49, 16) in
     let b_o2 = w33_game_sessi_2_gs_set(b_o1, 50, w33_game_sessi_2_gs_get(b_o1, 15)) in
     let b_o3 = w33_game_sessi_2_gs_set(b_o2, 51, elapsed) in
     let b_o4 = w33_game_sessi_2_gs_set(b_o3, 52, due_steps) in
     let b_o5 = w33_game_sessi_2_gs_set(b_o4, 53, accum_out) in
     let b_o6 = w33_game_sessi_2_gs_set(b_o5, 54, render_ok) in
     let b_o7 = w33_game_sessi_2_gs_set(b_o6, 55, ui_flags) in
     w33_game_sessi_2_gs_set(b_o7, 56, 1))))));

effect(mmap)
/// Dispatches a game session command opcode to its handler.
fn game_dispatch(buf:int) -> int =
  let mode = w33_game_sessi_2_gs_get(buf, 0) in
  mode == 0 ? g_do_step(buf) :
  (mode == 1 ? g_do_migrate_v1_to_v2(buf) :
  (mode == 2 ? g_do_validate(buf) :
  (mode == 3 ? g_do_selftest(buf) :
  (mode == 4 ? g_do_logical_time_step(buf) :
  g_set_err(buf, 1)))));

// Persistent session frame step:
//   m+0   .. m+127 : sloop scratch ctx
//   m+128 .. m+135 : 8-byte Frame ABI v1 header (<II>)
//   m+256 .. m+511 : 256-byte Frame ABI v1 payload (64 x i32)
//   m+640          : stop code (0=running, 1=clean EOF, 2=truncated/read err, 3=bad header, 4=write err)
//   m+648          : frame counter
effect(read, write, mmap)
/// Executes one inner command-processing step in a session loop.
fn session_inner_step(m:int, _it_i:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sloop_wr64(m, 640, 1) :
  (rh < 0 ? sloop_wr64(m, 640, 2) :
  (sloop_hdr_ok(m + 128, 64, 0) == 0 ? sloop_wr64(m, 640, 3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 256) in
   rp != 1 ? sloop_wr64(m, 640, 2) :
   (let buf2 = game_dispatch(m + 256) in
    let wr = sloop_write_exact(m, 1, buf2, 256) in
    wr != 0 ? sloop_wr64(m, 640, 4) :
    sloop_wr64(m, 648, sloop_rd64(m, 648) + 1)))));

// Outer loop gives 1000 * 1000 = 1,000,000 frames max per process with zero stack growth.
effect(read, write, mmap)
/// Runs the outer loop over batches of game session commands.
fn session_outer_step(m:int, _it_o:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  iterate(session_inner_step, 1000, m);

effect(read, write, mmap, exit_group)
/// Entry point for the universal game session exam module.
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let m0 = sloop_wr64(m, 640, 0) in
  let m1 = sloop_wr64(m0, 648, 0) in
  let mf = iterate(session_outer_step, 1000, m1) in
  sys_exit(sloop_exit_code(sloop_rd64(mf, 640)));
