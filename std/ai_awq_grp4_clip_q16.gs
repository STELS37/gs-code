// std/ai_awq_grp4_clip_q16.gs — Pure-GS zero-heap Q16.16 activation-aware group INT4
// weight quantization and dequantization kernel supporting per-group asymmetric min/max
// scale and zero-point packing (8 nibbles per 32-bit word), salient-channel activation
// scaling, clipping-ratio grid search minimizing weighted MSE, saturating clamp guards,
// telemetry counters, and 63-bit FNV-1a digest.
//
// Fixed arena layout (int64 slots, 8 bytes/slot):
//   0..7     : config (groups, gsize, sal_thresh, sal_scale, grid_steps, clamp_lim)
//   8..15    : telemetry (groups, weights, salient_ch, clips, max_err_q16, mse_q16, digest)
//   16..31   : loop cursors and accumulators
//   32..287  : weights[G*gsize] (max 256, Q16.16)
//   288..543 : acts[G*gsize] (max 256, Q16.16 activation magnitudes >= 0)
//   544..799 : deq_w[G*gsize] (max 256, Q16.16)
//   800..815 : scale_g[G] (per-group asymmetric scale Q16.16)
//   816..831 : zp_g[G] (per-group zero point 0..15)
//   832..863 : packed_words[G*(gsize/8)] (8 INT4 nibbles packed per 32-bit word)

// Returns the 63-bit FNV-1a mask constant.
/// awqg4_mask: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_mask() -> int = 9223372036854775807;

// Returns the 63-bit FNV-1a offset basis.
/// awqg4_fnv_basis: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_fnv_basis() -> int = 5472609002491880229;

// Returns the 63-bit FNV-1a prime multiplier.
/// awqg4_fnv_prime: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_fnv_prime() -> int = 1099511628211;

// Reads int64 slot idx from arena a.
/// awqg4_get: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_get(a: int, idx: int) -> int = buf_u64(a, idx * 8);

// Writes int64 val into arena slot idx and returns 0.
/// awqg4_set: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_set(a: int, idx: int, val: int) -> int =
  let _ = buf_set_u64(a, idx * 8, val) in 0;

// Returns absolute value of signed integer x.
/// awqg4_abs: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_abs(x: int) -> int = (x < 0) ? (0 - x) : x;

// Performs signed floor division by 65536 (Q16.16 shift right).
/// awqg4_asr16: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_asr16(x: int) -> int =
  (x >= 0) ? (x / 65536) : (0 - ((0 - x + 65535) / 65536));

// Multiplies two Q16.16 numbers with signed floor scaling.
/// awqg4_mulq: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_mulq(x: int, y: int) -> int = awqg4_asr16(x * y);

// Divides two Q16.16 numbers safely, returning 0 when divisor is 0.
/// awqg4_divq: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_divq(x: int, y: int) -> int =
  (y == 0) ? 0 : ((x * 65536) / y);

// Clamps x to [lo, hi] without touching telemetry.
/// awqg4_clamp_raw: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_clamp_raw(x: int, lo: int, hi: int) -> int =
  (x < lo) ? lo : ((x > hi) ? hi : x);

// Clamps x to [-lim, lim] and increments telemetry clips counter (slot 11) when clipped.
/// awqg4_clamp_cnt: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_clamp_cnt(a: int, x: int, lim: int) -> int =
  (x > lim) ? (let _ = awqg4_set(a, 11, awqg4_get(a, 11) + 1) in lim) :
  ((x < (0 - lim)) ? (let _ = awqg4_set(a, 11, awqg4_get(a, 11) + 1) in (0 - lim)) : x);

// Mixes integer v into 63-bit FNV-1a rolling hash h.
/// awqg4_fnv_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_fnv_step(h: int, v: int) -> int =
  let x = (h ^ (v & awqg4_mask())) & awqg4_mask() in
  (x * awqg4_fnv_prime()) & awqg4_mask();

// Computes effective scaled weight for index off using salient-channel activation scaling.
/// awqg4_eff_w: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_eff_w(a: int, off: int) -> int =
  let w = awqg4_get(a, 32 + off) in
  let act = awqg4_get(a, 288 + off) in
  let sal = (act >= awqg4_get(a, 2)) ? 1 : 0 in
  (sal == 1) ? awqg4_mulq(w, awqg4_get(a, 3)) : w;

// Rounds signed Q16.16 integer q_raw / scale to nearest integer with half-away-from-zero.
/// awqg4_round_div: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_round_div(num: int, den: int) -> int =
  (den <= 0) ? 0 :
  ((num >= 0) ? ((num + (den / 2)) / den) : (0 - (((0 - num) + (den / 2)) / den)));

// Counts salient channels across all weights and updates min/max for current group g_i.
/// awqg4_minmax_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_minmax_step(a: int, j: int) -> int =
  let g = awqg4_get(a, 16) in
  let gs = awqg4_get(a, 1) in
  let off = g * gs + j in
  let ew = awqg4_eff_w(a, off) in
  let mn = awqg4_get(a, 20) in
  let mx = awqg4_get(a, 21) in
  let _ = ((((j == 0) ? 1 : 0) | ((ew < mn) ? 1 : 0)) == 1) ? awqg4_set(a, 20, ew) : 0 in
  let _ = ((((j == 0) ? 1 : 0) | ((ew > mx) ? 1 : 0)) == 1) ? awqg4_set(a, 21, ew) : 0 in
  a;

// Evaluates weighted quantization MSE for one weight j under current clip ratio bounds.
/// awqg4_mse_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_mse_step(a: int, j: int) -> int =
  let g = awqg4_get(a, 16) in
  let gs = awqg4_get(a, 1) in
  let off = g * gs + j in
  let ew = awqg4_eff_w(a, off) in
  let act = awqg4_get(a, 288 + off) in
  let clo = awqg4_get(a, 28) in
  let chi = awqg4_get(a, 29) in
  let sc = awqg4_get(a, 22) in
  let zp = awqg4_get(a, 23) in
  let wc = awqg4_clamp_raw(ew, clo, chi) in
  let q_raw = awqg4_round_div(wc, sc) + zp in
  let q = awqg4_clamp_raw(q_raw, 0, 15) in
  let dq = (q - zp) * sc in
  let err = ew - dq in
  let sq = awqg4_mulq(err, err) in
  let w_act = (act > 0) ? act : 65536 in
  let wsq = awqg4_mulq(sq, w_act) in
  let _ = awqg4_set(a, 24, awqg4_get(a, 24) + wsq) in
  a;

// Tests one clipping-ratio grid candidate s (ratios from 0.80 to 1.00 in Q16.16).
/// awqg4_grid_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_grid_step(a: int, s: int) -> int =
  let gs = awqg4_get(a, 1) in
  let steps = awqg4_get(a, 4) in
  let span_r = (steps > 1) ? ((s * 13108) / (steps - 1)) : 13108 in
  let ratio = 52428 + span_r in
  let mn = awqg4_get(a, 20) in
  let mx = awqg4_get(a, 21) in
  let clo = awqg4_mulq(mn, ratio) in
  let chi = awqg4_mulq(mx, ratio) in
  let rng = chi - clo in
  let sc = (rng > 0) ? ((rng + 14) / 15) : 1 in
  let zp = awqg4_clamp_raw(awqg4_round_div(0 - clo, sc), 0, 15) in
  let _ = awqg4_set(a, 28, clo) in
  let _ = awqg4_set(a, 29, chi) in
  let _ = awqg4_set(a, 22, sc) in
  let _ = awqg4_set(a, 23, zp) in
  let _ = awqg4_set(a, 24, 0) in
  let _ = iterate(awqg4_mse_step, gs, a) in
  let mse = awqg4_get(a, 24) in
  let _ = ((((s == 0) ? 1 : 0) | ((mse < awqg4_get(a, 19)) ? 1 : 0)) == 1) ? (
    let _ = awqg4_set(a, 19, mse) in
    let _ = awqg4_set(a, 18, ratio) in
    0
  ) : 0 in
  a;

// Quantizes, packs INT4 nibbles (8 per 32-bit word), dequantizes, and records errors for weight j.
/// awqg4_pack_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_pack_step(a: int, j: int) -> int =
  let g = awqg4_get(a, 16) in
  let gs = awqg4_get(a, 1) in
  let off = g * gs + j in
  let w_raw = awqg4_get(a, 32 + off) in
  let act = awqg4_get(a, 288 + off) in
  let sal = (act >= awqg4_get(a, 2)) ? 1 : 0 in
  let _ = (sal == 1) ? awqg4_set(a, 10, awqg4_get(a, 10) + 1) : 0 in
  let ew = (sal == 1) ? awqg4_mulq(w_raw, awqg4_get(a, 3)) : w_raw in
  let clo = awqg4_get(a, 28) in
  let chi = awqg4_get(a, 29) in
  let sc = awqg4_get(a, 22) in
  let zp = awqg4_get(a, 23) in
  let clipped_f = ((ew < clo) ? 1 : 0) | ((ew > chi) ? 1 : 0) in
  let _ = (clipped_f == 1) ? awqg4_set(a, 11, awqg4_get(a, 11) + 1) : 0 in
  let wc = awqg4_clamp_raw(ew, clo, chi) in
  let q_raw = awqg4_round_div(wc, sc) + zp in
  let q = awqg4_clamp_raw(q_raw, 0, 15) in
  let word_idx = g * (gs / 8) + (j / 8) in
  let nib_shift = (j % 8) * 4 in
  let prev_w = ((j % 8) == 0) ? 0 : awqg4_get(a, 832 + word_idx) in
  let _ = awqg4_set(a, 832 + word_idx, prev_w | (q << nib_shift)) in
  let dq_eff = (q - zp) * sc in
  let dq_un = (sal == 1) ? awqg4_divq(dq_eff, awqg4_get(a, 3)) : dq_eff in
  let dq = awqg4_clamp_cnt(a, dq_un, awqg4_get(a, 5)) in
  let _ = awqg4_set(a, 544 + off, dq) in
  let err = awqg4_abs(w_raw - dq) in
  let _ = (err > awqg4_get(a, 12)) ? awqg4_set(a, 12, err) : 0 in
  let err_sq = awqg4_mulq(err, err) in
  let w_act = (act > 0) ? act : 65536 in
  let _ = awqg4_set(a, 26, awqg4_get(a, 26) + awqg4_mulq(err_sq, w_act)) in
  a;

// Processes one quantization group g: min/max scan, clipping grid search, pack & dequantize.
/// awqg4_group_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_group_step(a: int, g: int) -> int =
  let gs = awqg4_get(a, 1) in
  let steps = awqg4_get(a, 4) in
  let _ = awqg4_set(a, 16, g) in
  let _ = awqg4_set(a, 20, 0) in
  let _ = awqg4_set(a, 21, 0) in
  let _ = iterate(awqg4_minmax_step, gs, a) in
  let _ = awqg4_set(a, 18, 65536) in
  let _ = awqg4_set(a, 19, 0) in
  let _ = iterate(awqg4_grid_step, steps, a) in
  let br = awqg4_get(a, 18) in
  let clo = awqg4_mulq(awqg4_get(a, 20), br) in
  let chi = awqg4_mulq(awqg4_get(a, 21), br) in
  let rng = chi - clo in
  let sc = (rng > 0) ? ((rng + 14) / 15) : 1 in
  let zp = awqg4_clamp_raw(awqg4_round_div(0 - clo, sc), 0, 15) in
  let _ = awqg4_set(a, 28, clo) in
  let _ = awqg4_set(a, 29, chi) in
  let _ = awqg4_set(a, 22, sc) in
  let _ = awqg4_set(a, 23, zp) in
  let _ = awqg4_set(a, 800 + g, sc) in
  let _ = awqg4_set(a, 816 + g, zp) in
  let _ = iterate(awqg4_pack_step, gs, a) in
  a;

// Mixes telemetry slot i into rolling FNV-1a digest slot 27.
/// awqg4_hash_tel_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_hash_tel_step(a: int, i: int) -> int =
  let _ = awqg4_set(a, 27, awqg4_fnv_step(awqg4_get(a, 27), awqg4_get(a, 8 + i))) in
  a;

// Mixes packed 32-bit INT4 word i into rolling FNV-1a digest slot 27.
/// awqg4_hash_pack_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_hash_pack_step(a: int, i: int) -> int =
  let _ = awqg4_set(a, 27, awqg4_fnv_step(awqg4_get(a, 27), awqg4_get(a, 832 + i))) in
  a;

// Mixes dequantized weight i into rolling FNV-1a digest slot 27.
/// awqg4_hash_dq_step: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_hash_dq_step(a: int, i: int) -> int =
  let _ = awqg4_set(a, 27, awqg4_fnv_step(awqg4_get(a, 27), awqg4_get(a, 544 + i))) in
  a;

// Executes full AWQ group INT4 quantization, packing, dequantization, and returns 63-bit FNV-1a digest.
/// awqg4_run: Q16.16 pure-compute helper (zero-heap, zero-libc).
fn awqg4_run(a: int) -> int =
  let grps = awqg4_get(a, 0) in
  let gs = awqg4_get(a, 1) in
  let total = grps * gs in
  let nwords = total / 8 in
  let _ = awqg4_set(a, 8, grps) in
  let _ = awqg4_set(a, 9, total) in
  let _ = awqg4_set(a, 10, 0) in
  let _ = awqg4_set(a, 11, 0) in
  let _ = awqg4_set(a, 12, 0) in
  let _ = awqg4_set(a, 13, 0) in
  let _ = awqg4_set(a, 14, 0) in
  let _ = awqg4_set(a, 26, 0) in
  let _ = iterate(awqg4_group_step, grps, a) in
  let _ = awqg4_set(a, 13, (total > 0) ? (awqg4_get(a, 26) / total) : 0) in
  let _ = awqg4_set(a, 27, awqg4_fnv_basis()) in
  let _ = iterate(awqg4_hash_tel_step, 6, a) in
  let _ = iterate(awqg4_hash_pack_step, nwords, a) in
  let _ = iterate(awqg4_hash_dq_step, total, a) in
  let _ = awqg4_set(a, 14, awqg4_get(a, 27)) in
  awqg4_get(a, 14);
