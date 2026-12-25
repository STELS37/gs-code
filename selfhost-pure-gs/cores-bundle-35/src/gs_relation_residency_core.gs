// Pure-GS relation residency admission, byte accounting & maintenance credit core
// Extracted from gs-code/src/native-relation-residency.mjs (11,064 B, 234 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: rr_enabled(max_entries, max_bytes)
//   1: rr_config_valid(max_entries, max_bytes, idle_ops, min_work)
//   2: rr_charge_key(key_len)
//   3: rr_probation_size(key_len)
//   4: rr_probation_admit(key_len, prob_limit)
//   5: rr_expired(clock, last, idle_ops)
//   6: rr_trace_add(used, key_len)
//   7: rr_trace_overflow(used, key_len, max_bytes)
//   8: rr_avoided_work(derived, bucket, group_rows, join_pairs)
//   9: rr_admit_action(avoided, min_work, repeated)
//  10: rr_entry_size(key_len, row_bytes, managed, trace_bytes)
//  11: rr_entry_fits(overflow, size, max_bytes)
//  12: rr_benefit(avoided)
//  13: rr_maint_cap(scale, benefit)
//  14: rr_maint_credit_add(credit, benefit, cap)
//  15: rr_maint_credit_spend(credit, spent)

fn rr_enabled(max_entries: int, max_bytes: int) -> int =
  (max_entries > 0) ? ((max_bytes > 0) ? 1 : 0) : 0;

fn rr_config_valid(max_entries: int, max_bytes: int, idle_ops: int, min_work: int) -> int =
  (max_entries < 0) ? 0 :
  ((max_bytes < 0) ? 0 :
   ((idle_ops < 1) ? 0 :
    ((min_work < 0) ? 0 : 1)));

fn rr_charge_key(key_len: int) -> int =
  (key_len < 0) ? (0 - 1) : (2 * key_len);

fn rr_probation_size(key_len: int) -> int =
  (key_len < 0) ? (0 - 1) : (96 + 2 * key_len);

fn rr_probation_admit(key_len: int, prob_limit: int) -> int =
  (key_len < 0) ? 0 :
  ((prob_limit < 0) ? 0 :
   ((96 + 2 * key_len <= prob_limit) ? 1 : 0));

fn rr_expired(clock: int, last: int, idle_ops: int) -> int =
  (clock < last) ? 0 :
  ((clock - last > idle_ops) ? 1 : 0);

fn rr_trace_add(used: int, key_len: int) -> int =
  (used < 0) ? (0 - 1) :
  ((key_len < 0) ? (0 - 1) : (used + 128 + 2 * key_len));

fn rr_trace_overflow(used: int, key_len: int, max_bytes: int) -> int =
  (used < 0) ? 1 :
  ((key_len < 0) ? 1 :
   ((used + 128 + 2 * key_len > max_bytes) ? 1 : 0));

fn rr_avoided_work(derived: int, bucket: int, group_rows: int, join_pairs: int) -> int =
  (derived < 0) ? (0 - 1) :
  ((bucket < 0) ? (0 - 1) :
   ((group_rows < 0) ? (0 - 1) :
    ((join_pairs < 0) ? (0 - 1) : (derived + bucket + 2 * group_rows + 3 * join_pairs))));

fn rr_admit_action(avoided: int, min_work: int, repeated: int) -> int =
  (avoided < min_work) ? 0 :
  ((repeated == 0) ? 1 : 2);

fn rr_entry_size(key_len: int, row_bytes: int, managed: int, trace_bytes: int) -> int =
  (key_len < 0) ? (0 - 1) :
  ((row_bytes < 0) ? (0 - 1) :
   ((trace_bytes < 0) ? (0 - 1) :
    (192 + 2 * key_len + row_bytes + ((managed != 0) ? 128 : trace_bytes))));

fn rr_entry_fits(overflow: int, size: int, max_bytes: int) -> int =
  (overflow != 0) ? 0 :
  ((size < 0) ? 0 :
   ((size <= max_bytes) ? 1 : 0));

fn rr_benefit(avoided: int) -> int =
  (avoided >= 32) ? avoided : 32;

fn rr_maint_cap(scale: int, benefit: int) -> int =
  4 * ((scale >= benefit) ? scale : benefit);

fn rr_maint_credit_add(credit: int, benefit: int, cap: int) -> int =
  (credit + benefit <= cap) ? (credit + benefit) : cap;

fn rr_maint_credit_spend(credit: int, spent: int) -> int =
  (credit <= spent) ? 0 : (credit - spent);

fn rr_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? rr_enabled(a, b) :
  ((op == 1) ? rr_config_valid(a, b, c, d) :
   ((op == 2) ? rr_charge_key(a) :
    ((op == 3) ? rr_probation_size(a) :
     ((op == 4) ? rr_probation_admit(a, b) :
      ((op == 5) ? rr_expired(a, b, c) :
       ((op == 6) ? rr_trace_add(a, b) :
        rr_trace_overflow(a, b, c)))))));

fn rr_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? rr_avoided_work(a, b, c, d) :
  ((op == 9) ? rr_admit_action(a, b, c) :
   ((op == 10) ? rr_entry_size(a, b, c, d) :
    ((op == 11) ? rr_entry_fits(a, b, c) :
     ((op == 12) ? rr_benefit(a) :
      ((op == 13) ? rr_maint_cap(a, b) :
       ((op == 14) ? rr_maint_credit_add(a, b, c) :
        ((op == 15) ? rr_maint_credit_spend(a, b) : (0 - 999))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? rr_dispatch_lo(op, a, b, c, d) : rr_dispatch_hi(op, a, b, c, d);
