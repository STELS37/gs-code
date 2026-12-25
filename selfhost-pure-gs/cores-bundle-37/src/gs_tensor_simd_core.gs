// Pure-GS tensor SIMD validation, addressing, lane accounting & arena plan core
// Extracted from gs-code/src/native-tensor-simd.mjs (10,857 B, 194 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn ts_sub_step(v: int, k: int) -> int =
  (v >= k) ? (v - k) : v;

fn ts_mod4_64k(n: int) -> int =
  ts_sub_step(
    ts_sub_step(
      ts_sub_step(
        ts_sub_step(
          ts_sub_step(
            ts_sub_step(
              ts_sub_step(
                ts_sub_step(
                  ts_sub_step(
                    ts_sub_step(
                      ts_sub_step(
                        ts_sub_step(
                          ts_sub_step(
                            ts_sub_step(n, 32768),
                            16384),
                          8192),
                        4096),
                      2048),
                    1024),
                  512),
                256),
              128),
            64),
          32),
        16),
      8),
    4);

fn ts_alloc_needed(is_input: int, is_direct: int, is_ro: int, has_transfer: int) -> int =
  (is_input != 0) ?
    ((is_direct == 0) ? ((is_ro == 0) ? 1 : 0) : 0) :
    ((has_transfer == 0) ? 1 : 0);

fn ts_uleb_bytes(n: int) -> int =
  (n < 0) ? (0 - 1) :
  ((n < 128) ? 1 :
   ((n < 16384) ? 2 :
    ((n < 2097152) ? 3 :
     ((n < 268435456) ? 4 : 5))));

fn ts_addr_offset(ptr: int, row: int, width: int, col: int) -> int =
  ptr + (row * width + col) * 4;

fn ts_arena_size_ok(bytes: int) -> int =
  (bytes >= 0) ? ((bytes <= 4294967296) ? 1 : 0) : 0;

fn ts_memory_ok(bytes: int, mem_bytes: int) -> int =
  (bytes >= 0) ? ((mem_bytes >= bytes) ? 1 : 0) : 0;

fn ts_ranges_overlap(off_a: int, len_a: int, off_b: int, len_b: int) -> int =
  (off_a < (off_b + len_b)) ? ((off_b < (off_a + len_a)) ? 1 : 0) : 0;

fn ts_matmul_dims_ok(m: int, k: int, n: int, a_len: int, b_len: int, out_len: int) -> int =
  (m > 0) ?
    ((k > 0) ?
      ((n > 0) ?
        ((a_len == (m * k)) ?
          ((b_len == (k * n)) ?
            ((out_len == (m * n)) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn ts_matmul_vec_products(m: int, k: int, n: int) -> int =
  m * k * (n - ts_mod4_64k(n));

fn ts_matmul_scalar_products(m: int, k: int, n: int) -> int =
  m * k * ts_mod4_64k(n);

fn ts_scores_dims_ok(d: int, n: int, count: int, q_len: int, k_len: int, row_len: int) -> int =
  (d > 0) ?
    ((n > 0) ?
      ((count >= 0) ?
        ((count <= n) ?
          ((q_len == d) ?
            ((k_len == (d * n)) ?
              ((row_len == n) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn ts_scores_vec_products(count: int, d: int) -> int =
  count * (d - ts_mod4_64k(d));

fn ts_scores_scalar_products(count: int, d: int) -> int =
  count * ts_mod4_64k(d);

fn ts_bind_ok(active: int, guarded_memo: int, has_hooks: int, addr_len: int, resident_inputs: int) -> int =
  (active == 0) ?
    (((guarded_memo == 0) ? 1 : ((has_hooks != 0) ? 1 : 0)) == 1 ?
      ((addr_len == resident_inputs) ? 1 : 0) : 0) : 0;

fn ts_tensor_bytes_2d(d0: int, d1: int) -> int =
  d0 * d1 * 4;

fn ts_scratch_bytes(n: int) -> int =
  n * 4;

fn ts_release_input(uses_after: int, is_transfer: int, is_direct: int, is_ro: int) -> int =
  (uses_after == 0) ?
    ((is_transfer == 0) ?
      ((is_direct == 0) ?
        ((is_ro == 0) ? 1 : 0) : 0) : 0) : 0;

fn ts_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? ts_alloc_needed(a, b, c, d) :
  ((op == 1) ? ts_uleb_bytes(a) :
   ((op == 2) ? ts_addr_offset(a, b, c, d) :
    ((op == 3) ? ts_arena_size_ok(a) :
     ((op == 4) ? ts_memory_ok(a, b) :
      ((op == 5) ? ts_ranges_overlap(a, b, c, d) :
       ((op == 6) ? ts_matmul_dims_ok(a, b, c, d, e, f) :
        ts_matmul_vec_products(a, b, c)))))));

fn ts_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 8) ? ts_matmul_scalar_products(a, b, c) :
  ((op == 9) ? ts_scores_dims_ok(a, b, c, d, e, f) :
   ((op == 10) ? ts_scores_vec_products(a, b) :
    ((op == 11) ? ts_scores_scalar_products(a, b) :
     ((op == 12) ? ts_bind_ok(a, b, c, d, e) :
      ((op == 13) ? ts_tensor_bytes_2d(a, b) :
       ((op == 14) ? ts_scratch_bytes(a) :
        ((op == 15) ? ts_release_input(a, b, c, d) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? ts_dispatch_lo(op, a, b, c, d, e, f) : ts_dispatch_hi(op, a, b, c, d, e, f);
