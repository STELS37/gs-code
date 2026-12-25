// Pure-GS sequence demand delta coordinate & lineage budget admission slice
// Extracted from gs-code/src/native-sequence-demand.mjs lines 269-298, 379-420 (204,693 B, 3,639 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn dl_delta_shifted_add(shift: int, at: int, last: int, shifted: int) -> int =
  (shift != 0) ? (shifted + (at - last)) : shifted;

fn dl_delta_next_pos(at: int, shift: int) -> int =
  at + shift;

fn dl_delta_shift_step(shift: int, insert_len: int, remove_len: int) -> int =
  shift + insert_len - remove_len;

fn dl_delta_last_step(at: int, remove_len: int) -> int =
  at + remove_len;

fn dl_delta_tail_shifted(shift: int, base_len: int, last: int, shifted: int) -> int =
  (shift != 0) ? (shifted + (base_len - last)) : shifted;

fn dl_delta_len_ok(next_len: int, delta_len: int) -> int =
  (next_len == delta_len) ? 1 : 0;

fn dl_prune_needed(lineage_len: int, lineage_bytes: int, limit: int) -> int =
  (lineage_len > 0) ?
    ((lineage_bytes > limit) ? 1 : ((lineage_len > 128) ? 1 : 0)) : 0;

fn dl_remember_enabled(retain: int, incr: int) -> int =
  (retain != 0) ? ((incr != 0) ? 1 : 0) : 0;

fn dl_lineage_limit(budget_eighth: int) -> int =
  (budget_eighth <= 1048576) ? budget_eighth : 1048576;

fn dl_lineage_max(limit: int) -> int =
  (limit <= 65536) ? limit : 65536;

fn dl_lineage_est_bytes(edits: int, removed: int, inserted: int) -> int =
  128 + 64 * edits + 40 * (removed + inserted);

fn dl_lineage_admit_initial(max_bytes: int, edits: int, removed: int, inserted: int) -> int =
  (max_bytes != 0) ?
    ((dl_lineage_est_bytes(edits, removed, inserted) <= max_bytes) ? 1 : 0) : 0;

fn dl_lineage_val_add(bytes: int, val_bytes: int) -> int =
  bytes + 8 + val_bytes;

fn dl_lineage_fits_max(bytes: int, max_bytes: int) -> int =
  (bytes <= max_bytes) ? 1 : 0;

fn dl_lineage_prune_target(limit: int, bytes: int) -> int =
  (limit > (bytes + 128)) ? (limit - bytes - 128) : 0;

fn dl_lineage_entry_bytes(bytes: int) -> int =
  bytes + 128;

fn dl_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? dl_delta_shifted_add(a, b, c, d) :
  ((op == 1) ? dl_delta_next_pos(a, b) :
   ((op == 2) ? dl_delta_shift_step(a, b, c) :
    ((op == 3) ? dl_delta_last_step(a, b) :
     ((op == 4) ? dl_delta_tail_shifted(a, b, c, d) :
      ((op == 5) ? dl_delta_len_ok(a, b) :
       ((op == 6) ? dl_prune_needed(a, b, c) :
        dl_remember_enabled(a, b)))))));

fn dl_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? dl_lineage_limit(a) :
  ((op == 9) ? dl_lineage_max(a) :
   ((op == 10) ? dl_lineage_admit_initial(a, b, c, d) :
    ((op == 11) ? dl_lineage_est_bytes(a, b, c) :
     ((op == 12) ? dl_lineage_val_add(a, b) :
      ((op == 13) ? dl_lineage_fits_max(a, b) :
       ((op == 14) ? dl_lineage_prune_target(a, b) :
        ((op == 15) ? dl_lineage_entry_bytes(a) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? dl_dispatch_lo(op, a, b, c, d) : dl_dispatch_hi(op, a, b, c, d);
