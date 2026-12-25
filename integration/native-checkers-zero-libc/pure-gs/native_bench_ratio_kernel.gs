// Pure-GS Zero-Libc Bench Ratio Median & Paired-Speedup Kernel (C-FREEZE: zero C).
// Non-recursive fixed-point scaled-integer mirror of native_bench_ratio_checker.c.
// Supports up to 16 median samples or 8 paired (b, c) speedup pairs in the 64-i32 region.

fn swap_gt(buf: ints, off: int, j: int, lim: int) -> ints =
  (j >= lim) ? buf : (
    let a = ints_get(buf, off + j, 0) in
    let b = ints_get(buf, off + j + 1, 0) in
    (a > b) ? ints_set(ints_set(buf, off + j, b), off + j + 1, a) : buf
  );

fn pass_4(buf: ints, off: int, j: int, lim: int) -> ints =
  swap_gt(swap_gt(swap_gt(swap_gt(buf, off, j, lim), off, j + 1, lim), off, j + 2, lim), off, j + 3, lim);

fn pass_16(buf: ints, off: int, lim: int) -> ints =
  pass_4(pass_4(pass_4(pass_4(buf, off, 0, lim), off, 4, lim), off, 8, lim), off, 12, lim);

fn sort_4(buf: ints, off: int, lim: int) -> ints =
  pass_16(pass_16(pass_16(pass_16(buf, off, lim), off, lim), off, lim), off, lim);

fn sort_16(buf: ints, n: int) -> ints =
  let lim = n - 1 in
  sort_4(sort_4(sort_4(sort_4(buf, 5, lim), 5, lim), 5, lim), 5, lim);

fn pos_at(buf: ints, off: int, i: int, n: int) -> int =
  (i >= n) ? 1 : ((ints_get(buf, off + i, 0) > 0) ? 1 : 0);

fn pos_4(buf: ints, off: int, i: int, n: int) -> int =
  pos_at(buf, off, i, n) & pos_at(buf, off, i + 1, n) &
  pos_at(buf, off, i + 2, n) & pos_at(buf, off, i + 3, n);

fn pos_16(buf: ints, off: int, n: int) -> int =
  pos_4(buf, off, 0, n) & pos_4(buf, off, 4, n) &
  pos_4(buf, off, 8, n) & pos_4(buf, off, 12, n);

fn ratio_at(buf: ints, i: int, n: int) -> ints =
  (i >= n) ? buf : (
    let b = ints_get(buf, 5 + 2 * i, 0) in
    let c = ints_get(buf, 5 + 2 * i + 1, 0) in
    ints_set(buf, 5 + i, (b * 1000) / c)
  );

fn ratios_8(buf: ints, n: int) -> ints =
  ratio_at(ratio_at(ratio_at(ratio_at(
    ratio_at(ratio_at(ratio_at(ratio_at(buf, 0, n), 1, n), 2, n), 3, n),
    4, n), 5, n), 6, n), 7, n);

fn abs_diff(a: int, b: int) -> int =
  (a >= b) ? (a - b) : (b - a);

fn finish_stats(buf: ints, n: int, has_assert: int, assert_med: int, tol: int) -> ints =
  let s = sort_16(buf, n) in
  let mn = ints_get(s, 5, 0) in
  let mx = ints_get(s, 5 + n - 1, 0) in
  let half = n / 2 in
  let med = ((n & 1) == 1)
    ? ints_get(s, 5 + half, 0)
    : ((ints_get(s, 5 + half - 1, 0) + ints_get(s, 5 + half, 0)) / 2) in
  let status = (has_assert == 1 && abs_diff(med, assert_med) > tol) ? 5 : 0 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, status),
          1, med),
        2, mn),
      3, mx),
    4, n);

fn native_bench_ratio_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  let n = ints_get(buf, 1, 0) in
  let has_assert = ints_get(buf, 2, 0) in
  let assert_med = ints_get(buf, 3, 0) in
  let tol = ints_get(buf, 4, 0) in
  (mode == 0) ? (
    (n <= 0 || n > 16) ? ints_set(buf, 0, 3) : (
      (pos_16(buf, 5, n) == 0) ? ints_set(buf, 0, 2) :
        finish_stats(buf, n, has_assert, assert_med, tol)
    )
  ) : (
    (n <= 0 || n > 8) ? ints_set(buf, 0, 3) : (
      (pos_16(buf, 5, 2 * n) == 0) ? ints_set(buf, 0, 2) : (
        let rb = ratios_8(buf, n) in
        finish_stats(rb, n, has_assert, assert_med, tol)
      )
    )
  );
