// Pure-GS pointwise graph admission, extent & cost-cut core
// Extracted from gs-code/src/native-pointwise-graph.mjs (11,012 B, 223 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn pg_and(a: int, b: int) -> int =
  (a != 0) ? ((b != 0) ? 1 : 0) : 0;

fn pg_sub_step(v: int, k: int) -> int =
  (v >= k) ? (v - k) : v;

fn pg_mod32_4096(n: int) -> int =
  pg_sub_step(
    pg_sub_step(
      pg_sub_step(
        pg_sub_step(
          pg_sub_step(
            pg_sub_step(
              pg_sub_step(n, 2048),
              1024),
            512),
          256),
        128),
      64),
    32);

fn pg_scalar_type_ok(t: int) -> int =
  (t == 1) ? 1 : ((t == 2) ? 1 : 0);

fn pg_scalar_op_ok(op_id: int) -> int =
  (op_id >= 1) ? ((op_id <= 16) ? 1 : 0) : 0;

fn pg_step_sig_ok(is_map: int, req_len: int, is_total: int, p0_type: int, p1_type: int, res_type: int) -> int =
  (req_len == 0) ?
    ((is_total != 0) ?
      ((p1_type == 1) ?
        ((is_map != 0) ?
          pg_and((p0_type == 1) ? 1 : 0, (res_type == 1) ? 1 : 0) :
          pg_and((p0_type == 3) ? 1 : 0, (res_type == 3) ? 1 : 0)) :
        0) :
      0) :
    0;

fn pg_stage_ok(has_owner: int, res_type: int, is_total: int, e_op_kind: int, seed_ok: int, step_ok: int, cap_ok: int) -> int =
  (has_owner != 0) ?
    ((res_type == 3) ?
      ((is_total != 0) ?
        ((e_op_kind == 1) ?
          pg_and(pg_and(seed_ok, step_ok), cap_ok) :
          ((e_op_kind == 2) ?
            pg_and(pg_and(seed_ok, step_ok), cap_ok) :
            0)) :
        0) :
      0) :
    0;

fn pg_candidate_sig_ok(has_fn: int, res_type: int, has_ints_param: int, is_total: int) -> int =
  (has_fn != 0) ?
    ((has_ints_param != 0) ?
      ((is_total != 0) ?
        ((res_type >= 1) ? ((res_type <= 3) ? 1 : 0) : 0) :
        0) :
      0) :
    0;

fn pg_pointwise_extent(count: int, length: int) -> int =
  (length < 0) ?
    (0 - 1) :
    ((count <= 0) ? 0 : ((count <= length) ? count : length));

fn pg_cell_in_bounds(i: int, length: int) -> int =
  (i >= 0) ? ((i < length) ? 1 : 0) : 0;

fn pg_cell_bypass(i: int, active: int) -> int =
  (i >= active) ? 1 : 0;

fn pg_step_tick(steps: int) -> int =
  ((steps + 1) > 32768) ? (0 - 1) : (steps + 1);

fn pg_cell_admit(cells: int, reserve_ok: int) -> int =
  ((cells + 1) > 4096) ?
    (0 - 1) :
    ((pg_mod32_4096(cells + 1) == 1) ?
      ((reserve_ok != 0) ? (cells + 1) : (0 - 1)) :
      (cells + 1));

fn pg_scheduled_add(count: int) -> int =
  (count > 0) ? count : 0;

fn pg_scheduled_ok(scheduled: int) -> int =
  (scheduled >= 64) ? 1 : 0;

fn pg_output_cells_ok(output_cells: int, scheduled: int) -> int =
  (output_cells <= 4096) ? (((output_cells * 4) <= scheduled) ? 1 : 0) : 0;

fn pg_updates_ok(updates: int, scheduled: int) -> int =
  ((updates * 4) <= scheduled) ? 1 : 0;

fn pg_eliminated_updates(planned: int, updates: int) -> int =
  planned - updates;

fn pg_eliminated_iters(scheduled: int, updates: int) -> int =
  scheduled - updates;

fn pg_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? pg_scalar_type_ok(a) :
  ((op == 1) ? pg_scalar_op_ok(a) :
   ((op == 2) ? pg_step_sig_ok(a, b, c, d, e, f) :
    ((op == 3) ? pg_stage_ok(a, b, c, d, e, f, g) :
     ((op == 4) ? pg_candidate_sig_ok(a, b, c, d) :
      ((op == 5) ? pg_pointwise_extent(a, b) :
       ((op == 6) ? pg_cell_in_bounds(a, b) :
        pg_cell_bypass(a, b)))))));

fn pg_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? pg_step_tick(a) :
  ((op == 9) ? pg_cell_admit(a, b) :
   ((op == 10) ? pg_scheduled_add(a) :
    ((op == 11) ? pg_scheduled_ok(a) :
     ((op == 12) ? pg_output_cells_ok(a, b) :
      ((op == 13) ? pg_updates_ok(a, b) :
       ((op == 14) ? pg_eliminated_updates(a, b) :
        ((op == 15) ? pg_eliminated_iters(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? pg_dispatch_lo(op, a, b, c, d, e, f, g) : pg_dispatch_hi(op, a, b, c, d, e, f, g);
