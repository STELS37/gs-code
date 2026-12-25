// Pure-GS parallel affine fold workspace, worker-limit & admission core
// Extracted from gs-code/src/native-fold-parallel.mjs (10,450 B, 159 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn fp_min2(a: int, b: int) -> int =
  (a <= b) ? a : b;

fn fp_max2(a: int, b: int) -> int =
  (a >= b) ? a : b;

fn fp_rem2(v: int, k: int) -> int =
  (v >= k) ? (v - k) : v;

fn fp_div2_1k(n: int) -> int =
  ((n >= 512) ? 256 : 0) +
  ((fp_rem2(n, 512) >= 256) ? 128 : 0) +
  ((fp_rem2(fp_rem2(n, 512), 256) >= 128) ? 64 : 0) +
  ((fp_rem2(fp_rem2(fp_rem2(n, 512), 256), 128) >= 64) ? 32 : 0) +
  ((fp_rem2(fp_rem2(fp_rem2(fp_rem2(n, 512), 256), 128), 64) >= 32) ? 16 : 0) +
  ((fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(n, 512), 256), 128), 64), 32) >= 16) ? 8 : 0) +
  ((fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(n, 512), 256), 128), 64), 32), 16) >= 8) ? 4 : 0) +
  ((fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(n, 512), 256), 128), 64), 32), 16), 8) >= 4) ? 2 : 0) +
  ((fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(fp_rem2(n, 512), 256), 128), 64), 32), 16), 8), 4) >= 2) ? 1 : 0);

fn fp_str_bytes(len: int) -> int =
  24 + len * 2;

fn fp_bigint_bytes(hex_len: int) -> int =
  24 + fp_div2_1k(hex_len + 1);

fn fp_arr_elem_bytes(elem_bytes: int) -> int =
  8 + elem_bytes;

fn fp_arr_base_bytes() -> int =
  24;

fn fp_scalar_bytes() -> int =
  8;

fn fp_per_worker_bytes(source_len: int, cap_bytes: int, cfg_bytes: int) -> int =
  4096 + source_len * 4 + cap_bytes + cfg_bytes;

fn fp_workspace_bytes(input_bytes: int, per_worker: int, workers: int) -> int =
  input_bytes * 2 + per_worker * workers;

fn fp_workers_valid(is_auto: int, workers: int) -> int =
  (is_auto != 0) ? 1 : ((workers >= 1) ? 1 : 0);

fn fp_flags(fixed_mul: int, zero_off: int) -> int =
  ((fixed_mul != 0) ? 1 : 0) + ((zero_off != 0) ? 2 : 0);

fn fp_worker_limit(is_auto: int, workers: int, avail: int, n: int) -> int =
  fp_min2((is_auto != 0) ? 1 : workers, fp_min2(avail, fp_max2(n, 1)));

fn fp_run_local_vec(limit: int, const_tr: int, zero_mul: int) -> int =
  (limit <= 1) ? 1 : ((const_tr != 0) ? 1 : ((zero_mul != 0) ? 1 : 0));

fn fp_run_local_scalar(limit: int, factor_zero: int, zero_off: int, fixed_mul: int) -> int =
  (limit <= 1) ? 1 :
  ((factor_zero != 0) ? 1 :
   ((zero_off != 0) ? ((fixed_mul != 0) ? 1 : 0) : 0));

fn fp_parallel_fits(feasible: int, evicted_ns: int) -> int =
  (feasible != 0) ? ((evicted_ns == 0) ? 1 : 0) : 0;

fn fp_halve_workers(limit: int) -> int =
  (limit <= 1) ? limit : fp_div2_1k(limit);

fn fp_effective_limit(limit: int, n: int, prefix: int) -> int =
  fp_min2(limit, n - prefix);

fn fp_copied_elements(n: int, prefix: int) -> int =
  n - prefix;

fn fp_dispatch_lo(op: int, a: int, b: int, c: int) -> int =
  (op == 0) ? fp_str_bytes(a) :
  ((op == 1) ? fp_bigint_bytes(a) :
   ((op == 2) ? fp_arr_elem_bytes(a) :
    ((op == 3) ? fp_arr_base_bytes() :
     ((op == 4) ? fp_scalar_bytes() :
      ((op == 5) ? fp_per_worker_bytes(a, b, c) :
       ((op == 6) ? fp_workspace_bytes(a, b, c) :
        fp_workers_valid(a, b)))))));

fn fp_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? fp_flags(a, b) :
  ((op == 9) ? fp_worker_limit(a, b, c, d) :
   ((op == 10) ? fp_run_local_vec(a, b, c) :
    ((op == 11) ? fp_run_local_scalar(a, b, c, d) :
     ((op == 12) ? fp_parallel_fits(a, b) :
      ((op == 13) ? fp_halve_workers(a) :
       ((op == 14) ? fp_effective_limit(a, b, c) :
        ((op == 15) ? fp_copied_elements(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? fp_dispatch_lo(op, a, b, c) : fp_dispatch_hi(op, a, b, c, d);
