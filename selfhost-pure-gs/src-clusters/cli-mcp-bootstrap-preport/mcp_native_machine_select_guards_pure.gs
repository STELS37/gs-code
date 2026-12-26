fn selfhost_target_ok(is_x86: int, is_w32: int, has_collect_cand: int, has_collect_frag: int, has_replay: int) -> int =
  (is_x86 == 0 || is_w32 != 0 || has_collect_cand != 0 || has_collect_frag != 0 || has_replay != 0) ? 0 : 1;

fn selfhost_storage_ok(storage_is_regs: int, stack_bytes: int) -> int =
  (storage_is_regs != 0 && stack_bytes != 0) ? 0 : 1;

fn machine_cache_hit_eligible(collect_cand: int, frag_mode: int, has_cache_dir: int, has_entry: int) -> int =
  (collect_cand == 0 && frag_mode == 0 && has_cache_dir == 0 && has_entry != 0) ? 1 : 0;

fn machine_host_result_ok(abi_width: int, fits_host: int) -> int =
  (abi_width == 64 && fits_host == 0) ? 0 : 1;

fn machine_repr_mask(word_width: int, fits_u32: int, fits_s32: int, abi_w: int, fits_s64: int) -> int =
  ((word_width != 64 && fits_u32 != 0) ? 1 : 0) +
  ((word_width != 64 && fits_u32 == 0 && fits_s32 != 0) ? 2 : 0) +
  ((word_width != 32 && abi_w == 64 && fits_s64 != 0) ? 4 : 0);

fn machine_pressure_skip(is_pressure: int, chosen_is_source: int) -> int =
  (is_pressure != 0 && chosen_is_source != 0) ? 1 : 0;

fn machine_target_backend(target_code: int) -> int =
  target_code == 1 ? 1 : (target_code == 2 ? 2 : 3);

fn machine_recipe_kernel_ok(has_root: int, method_eq: int, has_cand: int, recipe_eq: int) -> int =
  (has_root == 0 || method_eq == 0) ? 0 :
  ((has_cand == 0 || recipe_eq == 0) ? 2 : 1);

fn machine_remember_frag_ok(collect_frags: int, has_key: int, has_work: int, has_recipe: int) -> int =
  (collect_frags != 0 && has_key != 0 && has_work != 0 && has_recipe != 0) ? 1 : 0;

fn machine_rank_pick(a_cost: int, b_cost: int, a_bytes: int, b_bytes: int) -> int =
  a_cost != b_cost ? (a_cost < b_cost ? 1 : 0) : (a_bytes < b_bytes ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28602 :
  (op == 2 ? selfhost_target_ok(a, b, c, d, e) :
  (op == 3 ? selfhost_storage_ok(a, b) :
  (op == 4 ? machine_cache_hit_eligible(a, b, c, d) :
  (op == 5 ? machine_host_result_ok(a, b) :
  (op == 6 ? machine_repr_mask(a, b, c, d, e) :
  (op == 7 ? machine_pressure_skip(a, b) :
  (op == 8 ? machine_target_backend(a) :
  (op == 9 ? machine_recipe_kernel_ok(a, b, c, d) :
  (op == 10 ? machine_remember_frag_ok(a, b, c, d) :
  (op == 11 ? machine_rank_pick(a, b, c, d) : 0))))))))));
