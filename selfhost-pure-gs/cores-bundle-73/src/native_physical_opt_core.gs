fn is_exclusive(cell_mode:int) -> int =
  (cell_mode != 0) ? 1 : 0;

fn is_scratch(cell_mode:int) -> int =
  (cell_mode == 2) ? 1 : 0;

fn should_optimize(opt_flag:int) -> int =
  (opt_flag == 1) ? 1 : 0;

fn fwd_load_action(is_excl:int, has_known:int) -> int =
  (is_excl == 1) ? ((has_known == 1) ? 2 : 1) : 0;

fn fwd_store_invalidation(is_excl:int, is_dynamic:int, rel_not_disjoint:int) -> int =
  (is_excl == 1) ?
    ((is_dynamic == 1) ? ((rel_not_disjoint == 1) ? 2 : 0) : 1) : 0;

fn bwd_store_action(is_excl:int, is_scr:int, any_needed_alias:int, is_covered:int) -> int =
  (is_excl == 0) ? 1 :
  (is_scr == 1) ? ((any_needed_alias == 0) ? 0 : 2) :
  ((is_covered == 1) ? 0 : 3);

fn bwd_load_action(is_excl:int, is_scr:int, used:int) -> int =
  (is_excl == 0) ? 1 :
  (used == 0) ? 0 :
  ((is_scr == 1) ? 3 : 2);

fn bwd_let_action(used:int) -> int =
  (used == 1) ? 1 : 0;

fn bwd_cover_invalidate(is_dynamic:int, rel_not_disjoint:int) -> int =
  (is_dynamic == 0) ? 1 : ((rel_not_disjoint == 1) ? 1 : 0);

fn inc_forwarded(op:int, is_excl:int, has_known:int) -> int =
  (op == 1) ? ((is_excl == 1) ? ((has_known == 1) ? 1 : 0) : 0) : 0;

fn inc_dead_store(op:int, is_excl:int, is_scr:int, any_needed_alias:int, is_covered:int) -> int =
  (op == 2) ? ((bwd_store_action(is_excl, is_scr, any_needed_alias, is_covered) == 0) ? 1 : 0) : 0;

fn inc_unused_load(op:int, is_excl:int, used:int) -> int =
  (op == 1) ? ((is_excl == 1) ? ((used == 0) ? 1 : 0) : 0) : 0;

fn inc_dead_value(op:int, used:int) -> int =
  (op == 3) ? ((used == 0) ? 1 : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_exclusive(a) :
  (mode == 1) ? is_scratch(a) :
  (mode == 2) ? should_optimize(a) :
  (mode == 3) ? fwd_load_action(a, b) :
  (mode == 4) ? fwd_store_invalidation(a, b, c) :
  (mode == 5) ? bwd_store_action(a, b, c, d) :
  (mode == 6) ? bwd_load_action(a, b, c) :
  (mode == 7) ? bwd_let_action(a) :
  (mode == 8) ? bwd_cover_invalidate(a, b) :
  (mode == 9) ? inc_forwarded(a, b, c) :
  (mode == 10) ? inc_dead_store(a, b, c, d, e) :
  (mode == 11) ? inc_unused_load(a, b, c) :
  (mode == 12) ? inc_dead_value(a, b) : 0;
