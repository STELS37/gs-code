fn shape_valid(is_f32:int, m:int, k:int, alen:int) -> int =
  is_f32 == 0 ? 0 :
  m < 1 ? 0 :
  k < 1 ? 0 :
  alen == m * k ? 1 : 0;
fn eligible(m:int, k:int, n:int) -> int =
  m < 4 ? 0 :
  m > 2147483647 ? 0 :
  k < 8 ? 0 :
  n < 16 ? 0 :
  m * k * n >= 65536 ? 1 : 0;
fn rep_identity_valid(r:int, i:int, rep_of_r:int) -> int =
  r < 0 ? 0 :
  r > i ? 0 :
  rep_of_r == r ? 1 : 0;
fn reused_rows(m:int, unique:int) -> int = m >= unique ? m - unique : 0;
fn saved_products(skipped:int, k:int, n:int) -> int = skipped * k * n;
fn q32_1(x:int, s:int, q:int) -> int = x >= s ? q + 1 : q;
fn q32_2(x:int, s:int, q:int) -> int =
  q32_1(x >= s * 2 ? x - s * 2 : x, s, x >= s * 2 ? q + 2 : q);
fn q32_4(x:int, s:int, q:int) -> int =
  q32_2(x >= s * 4 ? x - s * 4 : x, s, x >= s * 4 ? q + 4 : q);
fn q32_8(x:int, s:int, q:int) -> int =
  q32_4(x >= s * 8 ? x - s * 8 : x, s, x >= s * 8 ? q + 8 : q);
fn q32(x:int, s:int) -> int =
  q32_8(x >= s * 16 ? x - s * 16 : x, s, x >= s * 16 ? 16 : 0);
fn div8_s0(x:int, q:int) -> int = q + q32(x, 8);
fn div8_s1(x:int, q:int) -> int = div8_s0(x - q32(x, 256) * 256, q + q32(x, 256) * 32);
fn div8_s2(x:int, q:int) -> int = div8_s1(x - q32(x, 8192) * 8192, q + q32(x, 8192) * 1024);
fn div8_s3(x:int, q:int) -> int = div8_s2(x - q32(x, 262144) * 262144, q + q32(x, 262144) * 32768);
fn div8_s4(x:int, q:int) -> int = div8_s3(x - q32(x, 8388608) * 8388608, q + q32(x, 8388608) * 1048576);
fn div8_s5(x:int, q:int) -> int = div8_s4(x - q32(x, 268435456) * 268435456, q + q32(x, 268435456) * 33554432);
fn ceil_div8(m:int) -> int = m <= 0 ? 0 : m >= 4294967289 ? 536870912 : div8_s5(m + 7, 0);
fn min_skipped(m:int) -> int = ceil_div8(m) >= 2 ? ceil_div8(m) : 2;
fn min_saved_cost(m:int, k:int, n:int, runs:int) -> int =
  4 * m * k + 2 * m * n + 2048 * runs;
fn plan_profitable(m:int, unique:int, k:int, n:int, runs:int) -> int =
  reused_rows(m, unique) < min_skipped(m) ? 0 :
  saved_products(reused_rows(m, unique), k, n) < min_saved_cost(m, k, n, runs) ? 0 : 1;
fn bucket_ok(blen:int) -> int = blen < 8 ? 1 : 0;
fn output_valid(is_f32:int, out_len:int, m:int, n:int, same_buf:int, a_off:int, a_end:int, o_off:int, o_end:int) -> int =
  is_f32 == 0 ? 0 :
  out_len != m * n ? 0 :
  same_buf == 0 ? 1 :
  a_off < o_end ? (o_off < a_end ? 0 : 1) : 1;
fn sample_pos_last(k:int) -> int = k > 0 ? k - 1 : 0;
fn run_inc(is_new_rep:int, prev_was_rep:int) -> int =
  is_new_rep == 0 ? 0 : prev_was_rep != 0 ? 0 : 1;
fn verified_words_step(is_self:int, k:int) -> int = is_self != 0 ? 0 : k;
fn fnv_const(which:int) -> int = which == 0 ? 2166136261 : 16777619;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? shape_valid(a, b, c, d) :
  op == 1 ? eligible(a, b, c) :
  op == 2 ? rep_identity_valid(a, b, c) :
  op == 3 ? reused_rows(a, b) :
  op == 4 ? saved_products(a, b, c) :
  op == 5 ? ceil_div8(a) :
  op == 6 ? min_skipped(a) :
  op == 7 ? min_saved_cost(a, b, c, d) :
  op == 8 ? plan_profitable(a, b, c, d, e) :
  op == 9 ? bucket_ok(a) :
  op == 10 ? output_valid(a, b, c, d, e, f, f + 16, g, g + 16) :
  op == 11 ? sample_pos_last(a) :
  op == 12 ? run_inc(a, b) :
  op == 13 ? verified_words_step(a, b) :
  op == 14 ? fnv_const(a) : 0;
