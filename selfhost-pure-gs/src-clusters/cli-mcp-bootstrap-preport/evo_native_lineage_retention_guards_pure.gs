fn lineage_prune_needed(lineage_len: int, lineage_bytes: int, limit: int) -> int =
  (lineage_len > 0 && (lineage_bytes > limit || lineage_len > 128)) ? 1 : 0;

fn lineage_limit_bytes(budget: int) -> int =
  (budget / 8) < 1048576 ? (budget / 8) : 1048576;

fn lineage_max_entry_bytes(limit: int) -> int =
  limit < 65536 ? limit : 65536;

fn lineage_retain_active(retain_history: int, incremental: int) -> int =
  (retain_history != 0 && incremental != 0) ? 1 : 0;

fn lineage_entry_est_bytes(edits_len: int, removed: int, inserted: int) -> int =
  128 + 64 * edits_len + 40 * (removed + inserted);

fn lineage_admit_ok(max_bytes: int, edits_len: int, removed: int, inserted: int) -> int =
  (max_bytes > 0 && (128 + 64 * edits_len + 40 * (removed + inserted)) <= max_bytes) ? 1 : 0;

fn lineage_bytes_after_evict(lineage_bytes: int, entry_bytes: int) -> int =
  lineage_bytes >= entry_bytes ? (lineage_bytes - entry_bytes) : 0;

fn lineage_should_miss(retain_history: int, incremental: int, max_bytes: int, est_bytes: int) -> int =
  (retain_history != 0 && incremental != 0 && (max_bytes == 0 || est_bytes > max_bytes)) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32301 :
  op == 1 ? lineage_prune_needed(a, b, c) :
  op == 2 ? lineage_limit_bytes(a) :
  op == 3 ? lineage_max_entry_bytes(a) :
  op == 4 ? lineage_retain_active(a, b) :
  op == 5 ? lineage_entry_est_bytes(a, b, c) :
  op == 6 ? lineage_admit_ok(a, b, c, d) :
  op == 7 ? lineage_bytes_after_evict(a, b) :
  op == 8 ? lineage_should_miss(a, b, c, d) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
