fn evo_tag() -> int = 30501;

fn resident_admit(avoided: int, size: int, managed: int, bytes: int, max_bytes: int) -> int =
  (bytes + size) > max_bytes ? 0 :
  ((avoided < 32 ? 32 : avoided) + bytes + size + (managed != 0 ? 1 : 0));

fn credit_charge(credit: int, spent: int) -> int =
  spent >= credit ? 0 : (credit - spent);

fn patch_resize(bytes: int, old_bytes: int, key_bytes: int, row_bytes: int, max_bytes: int) -> int =
  old_bytes > bytes ? 0 :
  (((bytes - old_bytes) + 192 + key_bytes + row_bytes + 128) > max_bytes ? 999 :
  ((bytes - old_bytes) + 192 + key_bytes + row_bytes + 128));

fn estimated_bytes(bytes: int, probation_bytes: int) -> int =
  bytes + probation_bytes;

fn reclaim_deficit(bytes: int, probation_bytes: int, target: int) -> int =
  (bytes + probation_bytes) <= target ? 0 : ((bytes + probation_bytes) - target);

fn managed_projection(pos_count: int, has_mismatch: int) -> int =
  (pos_count == 0 || has_mismatch != 0) ? 0 : pos_count;

fn residency_enabled(max_entries: int, max_bytes: int) -> int =
  (max_entries > 0 && max_bytes > 0) ? 1 : 0;

fn incremental_updates_clamp(patches: int, fallbacks: int, max_updates: int) -> int =
  fallbacks >= patches ? 0 :
  ((patches - fallbacks) > max_updates ? max_updates : (patches - fallbacks));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? resident_admit(a, b, c, d, e) :
  op == 2 ? credit_charge(a, b) :
  op == 3 ? patch_resize(a, b, c, d, e) :
  op == 4 ? estimated_bytes(a, b) :
  op == 5 ? reclaim_deficit(a, b, c) :
  op == 6 ? managed_projection(a, b) :
  op == 7 ? residency_enabled(a, b) :
  op == 8 ? incremental_updates_clamp(a, b, c) :
  0;
