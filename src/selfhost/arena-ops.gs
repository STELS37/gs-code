// Shared pure-GS integer arena accessors & mutators (single source of truth).

fn arena_get(s:ints, i:int) -> int = ints_get(s, i, 0);
fn arena_get_or_neg1(s:ints, i:int) -> int = ints_get(s, i, -1);
fn arena_zero(s:ints, i:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(s, i, 0);
fn arena_zero_at(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn arena_set2(s:ints, a:int, b:int, c:int, d:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(ints_set(s, a, b), c, d);
fn arena_set0(s:ints, code:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(s, 0, code);
