// Pure-GS native-relation-reduce arena sizing, op admission & batch layout core
// Extracted from gs-code/src/native-relation-reduce.mjs (7,975 B, 155 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn nrr_capacity() -> int =
  128;

fn nrr_pages(length: int) -> int =
  (length <= 8192) ? 1 :
    ((length <= 16384) ? 2 :
      ((length <= 24576) ? 3 :
        ((length <= 32768) ? 4 :
          ((length <= 40960) ? 5 :
            ((length <= 49152) ? 6 :
              ((length <= 57344) ? 7 :
                ((length <= 65536) ? 8 : 9)))))));

fn nrr_pages_missing(needed: int, cur: int) -> int =
  (needed > cur) ? (needed - cur) : 0;

fn nrr_type_ok(type_id: int) -> int =
  (type_id >= 0) ? ((type_id <= 2) ? 1 : 0) : 0;

fn nrr_op_ok(op_id: int) -> int =
  (op_id >= 0) ? ((op_id <= 26) ? 1 : 0) : 0;

fn nrr_text_op_ok(op_kind: int) -> int =
  (op_kind >= 0) ? ((op_kind <= 4) ? 1 : 0) : 0;

fn nrr_supported(type_id: int, op_id: int, has_text_arg: int, text_op_ok: int, children_ok: int) -> int =
  (nrr_type_ok(type_id) != 1) ? 0 :
    ((nrr_op_ok(op_id) != 1) ? 0 :
      ((children_ok != 1) ? 0 :
        (((type_id == 2) ? 1 : ((has_text_arg == 1) ? 1 : 0)) == 1) ?
          ((text_op_ok == 1) ? 1 : 0) : 1));

fn nrr_build_gate(is_group: int, extrema_len: int, all_supported: int) -> int =
  (is_group == 1) ? ((extrema_len == 0) ? ((all_supported == 1) ? 1 : 0) : 0) : 0;

fn nrr_header_len(sums_len: int) -> int =
  1 + sums_len;

fn nrr_base_offset(sums_len: int, consts_len: int) -> int =
  1 + sums_len + consts_len;

fn nrr_arena_len(sums_len: int, consts_len: int, fields_len: int) -> int =
  1 + sums_len + consts_len + (128 * fields_len);

fn nrr_field_cell_offset(base: int, field_slot: int, row_idx: int) -> int =
  base + (128 * field_slot) + row_idx;

fn nrr_cache_evict(size: int) -> int =
  (size > 512) ? 1 : 0;

fn nrr_agg_slot(is_count: int, sum_idx: int) -> int =
  (is_count == 1) ? 0 : (1 + sum_idx);

fn nrr_batch_ok(admitted: int, run_rc: int) -> int =
  (admitted == 1) ? ((run_rc == 1) ? 1 : 0) : 0;

fn nrr_batch_cells(chunk_len: int, fields_len: int) -> int =
  chunk_len * fields_len;

fn nrr_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? nrr_capacity() :
    ((op == 1) ? nrr_pages(a) :
      ((op == 2) ? nrr_pages_missing(a, b) :
        ((op == 3) ? nrr_type_ok(a) :
          ((op == 4) ? nrr_op_ok(a) :
            ((op == 5) ? nrr_text_op_ok(a) :
              ((op == 6) ? nrr_supported(a, b, c, d, e) :
                nrr_build_gate(a, b, c)))))));

fn nrr_dispatch_hi(op: int, a: int, b: int, c: int) -> int =
  (op == 8) ? nrr_header_len(a) :
    ((op == 9) ? nrr_base_offset(a, b) :
      ((op == 10) ? nrr_arena_len(a, b, c) :
        ((op == 11) ? nrr_field_cell_offset(a, b, c) :
          ((op == 12) ? nrr_cache_evict(a) :
            ((op == 13) ? nrr_agg_slot(a, b) :
              ((op == 14) ? nrr_batch_ok(a, b) :
                ((op == 15) ? nrr_batch_cells(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? nrr_dispatch_lo(op, a, b, c, d, e) : nrr_dispatch_hi(op, a, b, c);
