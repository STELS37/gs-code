// Pure-GS tensor WASM program lowering validation, alias & metric core
// Extracted from gs-code/src/native-tensor-wasm-program.mjs (10,608 B, 174 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn tw_sub_step(v: int, k: int) -> int =
  (v >= k) ? (v - k) : v;

fn tw_mod4_64k(n: int) -> int =
  tw_sub_step(
    tw_sub_step(
      tw_sub_step(
        tw_sub_step(
          tw_sub_step(
            tw_sub_step(
              tw_sub_step(
                tw_sub_step(
                  tw_sub_step(
                    tw_sub_step(
                      tw_sub_step(
                        tw_sub_step(
                          tw_sub_step(
                            tw_sub_step(n, 32768),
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

fn tw_uleb_bytes(n: int) -> int =
  (n < 0) ? (0 - 1) :
  ((n < 128) ? 1 :
   ((n < 16384) ? 2 :
    ((n < 2097152) ? 3 :
     ((n < 268435456) ? 4 : 5))));

fn tw_sleb_range_ok(n: int) -> int =
  (n <= 4294967295) ? 1 : 0;

fn tw_addr_offset(base: int, index: int) -> int =
  base + index * 4;

fn tw_supported_op(op_id: int) -> int =
  (op_id >= 1) ? ((op_id <= 15) ? 1 : 0) : 0;

fn tw_elem_bulk(n: int) -> int =
  n - tw_mod4_64k(n);

fn tw_elem_tail(n: int) -> int =
  tw_mod4_64k(n);

fn tw_elem_vectorizable(n: int, all_ok: int) -> int =
  ((n - tw_mod4_64k(n)) > 0) ? ((all_ok != 0) ? 1 : 0) : 0;

fn tw_matmul_vec(m: int, k: int, cols: int) -> int =
  m * k * (cols - tw_mod4_64k(cols));

fn tw_matmul_scalar(m: int, k: int, cols: int) -> int =
  m * k * tw_mod4_64k(cols);

fn tw_score_vec(m: int, cols: int, k: int) -> int =
  m * cols * (k - tw_mod4_64k(k));

fn tw_score_scalar(m: int, cols: int, k: int) -> int =
  m * cols * tw_mod4_64k(k);

fn tw_checked_offset_ok(offset: int, resident_base: int, bytes: int, byte_len: int) -> int =
  (offset >= resident_base) ?
    ((tw_mod4_64k(offset) == 0) ?
      ((bytes >= 4) ?
        (((offset + bytes) <= byte_len) ? 1 : 0) : 0) : 0) : 0;

fn tw_alias_safe(a: int, b: int, out: int, end: int, clear: int) -> int =
  (a < end) ?
    ((out < b) ?
      ((clear != 0) ? 0 :
        ((a != out) ? 0 :
          ((b != end) ? 0 : 1))) :
      1) :
    1;

fn tw_host_fallback(fusion: int, packed: int, gather: int, supported: int, args_mapped: int) -> int =
  (fusion != 0) ? 1 :
  ((packed != 0) ? 1 :
   ((gather != 0) ? 1 :
    ((supported == 0) ? 1 :
     ((args_mapped == 0) ? 1 : 0))));

fn tw_export_func_index(memo: int) -> int =
  (memo != 0) ? 6 : 4;

fn tw_rotary_pair_step(interleaved: int, half: int) -> int =
  (interleaved != 0) ? 1 : half;

fn tw_dispatch_lo(op: int, a: int, b: int, c: int) -> int =
  (op == 0) ? tw_uleb_bytes(a) :
  ((op == 1) ? tw_sleb_range_ok(a) :
   ((op == 2) ? tw_addr_offset(a, b) :
    ((op == 3) ? tw_supported_op(a) :
     ((op == 4) ? tw_elem_bulk(a) :
      ((op == 5) ? tw_elem_tail(a) :
       ((op == 6) ? tw_elem_vectorizable(a, b) :
        tw_matmul_vec(a, b, c)))))));

fn tw_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 8) ? tw_matmul_scalar(a, b, c) :
  ((op == 9) ? tw_score_vec(a, b, c) :
   ((op == 10) ? tw_score_scalar(a, b, c) :
    ((op == 11) ? tw_checked_offset_ok(a, b, c, d) :
     ((op == 12) ? tw_alias_safe(a, b, c, d, e) :
      ((op == 13) ? tw_host_fallback(a, b, c, d, e) :
       ((op == 14) ? tw_export_func_index(a) :
        ((op == 15) ? tw_rotary_pair_step(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? tw_dispatch_lo(op, a, b, c) : tw_dispatch_hi(op, a, b, c, d, e);
