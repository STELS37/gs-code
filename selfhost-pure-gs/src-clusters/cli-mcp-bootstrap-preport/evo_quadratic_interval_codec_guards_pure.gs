// Pure-GS port of src/evolution.mjs:18646-18745 (W242)
// quadraticIntegerInterval, integerSquareRoot, nativeFunctionIndex & programRoot guards
fn qi_term_valid(powers_len: int, exp0: int, same_idx: int) -> int =
  powers_len == 0 ? 1 : ((powers_len == 2 && exp0 >= 1 && exp0 <= 2 && same_idx != 0) ? 1 : 0);

fn qi_coeff_ok(a_nz: int, has_idx: int) -> int =
  (a_nz != 0 && has_idx != 0) ? 1 : 0;

fn disc_nonneg(b_sq: int, four_ac: int) -> int =
  b_sq >= four_ac ? 1 : 0;

fn qi_is_empty(d_neg: int, lower_gt_upper: int) -> int =
  (d_neg != 0 || lower_gt_upper != 0) ? 1 : 0;

fn isqrt_init_status(n_neg: int, n_zero: int) -> int =
  n_neg != 0 ? 0 : (n_zero != 0 ? 1 : 2);

fn isqrt_step_done(next: int, root: int) -> int =
  next >= root ? 1 : 0;

fn isqrt_step(n: int, r: int) -> int =
  (r + n / r) / 2 >= r ? r : (r + n / r) / 2;

fn isqrt_guess(n: int) -> int =
  n < 4 ? 2 : (n < 16 ? 4 : (n < 64 ? 8 : (n < 256 ? 16 :
  (n < 1024 ? 32 : (n < 4096 ? 64 : (n < 16384 ? 128 :
  (n < 65536 ? 256 : (n < 262144 ? 512 : (n < 1048576 ? 1024 : 32768)))))))));

fn isqrt_eval(n: int) -> int =
  n <= 0 ? 0 : (n == 1 ? 1 :
  isqrt_step(n, isqrt_step(n, isqrt_step(n, isqrt_step(n, isqrt_step(n, isqrt_guess(n)))))));

fn index_chunk_count(children_len: int) -> int =
  children_len <= 0 ? 1 : (children_len + 31) / 32;

fn index_chunk_reuse(has_old: int, len_eq: int, all_eq: int) -> int =
  (has_old != 0 && len_eq != 0 && all_eq != 0) ? 1 : 0;

fn object_hash_len_ok(is_str: int, str_len: int, all_lower_hex: int) -> int =
  (is_str != 0 && str_len == 64 && all_lower_hex != 0) ? 1 : 0;

fn program_root_include_sem(is_graph_schema: int) -> int =
  is_graph_schema != 0 ? 0 : 1;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? qi_term_valid(a, b, c) :
  mode == 1 ? qi_coeff_ok(a, b) :
  mode == 2 ? disc_nonneg(a, b) :
  mode == 3 ? qi_is_empty(a, b) :
  mode == 4 ? isqrt_init_status(a, b) :
  mode == 5 ? isqrt_step_done(a, b) :
  mode == 6 ? isqrt_eval(a) :
  mode == 7 ? index_chunk_count(a) :
  mode == 8 ? index_chunk_reuse(a, b, c) :
  mode == 9 ? object_hash_len_ok(a, b, c) :
  mode == 10 ? program_root_include_sem(a) :
  999;
