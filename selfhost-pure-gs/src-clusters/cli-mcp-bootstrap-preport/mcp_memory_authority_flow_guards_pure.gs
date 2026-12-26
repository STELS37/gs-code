fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn mem_dev_access_ok(has_reg: int, bytes_match: int, perm_ok: int) -> int =
  (is_bool(has_reg) == 0 || is_bool(bytes_match) == 0 || is_bool(perm_ok) == 0) ? 0 :
  (has_reg == 1 && bytes_match == 1 && perm_ok == 1) ? 1 : 0;

fn mem_authority_extent_ok(addr: int, bytes: int, limit: int) -> int =
  (addr < 0 || bytes < 1 || limit < addr) ? 0 :
  (bytes <= (limit - addr)) ? 1 : 0;

fn mem_authority_merge_action(has_prev: int, addr: int, prev_end: int) -> int =
  (is_bool(has_prev) == 0 || addr < 0 || prev_end < 0) ? 0 :
  (has_prev == 1 && addr <= prev_end) ? 1 : 2;

fn mem_authority_covers_ok(plan_match: int, addr: int, bytes: int, limit: int, perm_ok: int, inside_range: int) -> int =
  (is_bool(plan_match) == 0 || addr < 0 || bytes < 1 || limit < addr || is_bool(perm_ok) == 0 || is_bool(inside_range) == 0) ? 0 :
  (plan_match == 1 && bytes <= (limit - addr) && perm_ok == 1 && inside_range == 1) ? 1 : 0;

fn mem_flow_op_action(op_kind: int, is_volatile: int, is_owned: int) -> int =
  (op_kind < 0 || op_kind > 3 || is_bool(is_volatile) == 0 || is_bool(is_owned) == 0) ? 0 :
  (op_kind == 0) ? 0 :
  (op_kind == 1) ? 1 :
  (is_volatile == 1) ? 2 :
  (is_owned == 0) ? 3 : 4;

fn mem_flow_exclusive_ok(is_ram: int, has_r: int, has_w: int) -> int =
  (is_bool(is_ram) == 0 || is_bool(has_r) == 0 || is_bool(has_w) == 0) ? 0 :
  (is_ram == 1 && has_r == 1 && has_w == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26402) ? (
    (op == 0) ? mem_dev_access_ok(a1, a2, a3) :
    (op == 1) ? mem_authority_extent_ok(a1, a2, a3) :
    (op == 2) ? mem_authority_merge_action(a1, a2, a3) :
    (op == 3) ? mem_authority_covers_ok(a1, a2, a3, a4, a5, a6) :
    (op == 4) ? mem_flow_op_action(a1, a2, a3) :
    (op == 5) ? mem_flow_exclusive_ok(a1, a2, a3) : 0
  ) : 0;
