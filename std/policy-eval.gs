// Canonical GS Standard Library: std/policy-eval (ABI v1)
// Pure scalar policy, range, boolean predicate, and quorum primitives
// compatible with zero-libc native ELF64 compilation.
fn std_is_bool(x:int) -> int = x == 0 || x == 1 ? 1 : 0;
fn std_in_range(x:int, lo:int, hi:int) -> int = x >= lo && x <= hi ? 1 : 0;
fn std_role_ge(role_id:int, required_level:int) -> int = role_id >= required_level ? 1 : 0;
fn std_within_grace(elapsed:int, limit:int, grace:int) -> int = elapsed <= limit + grace ? 1 : 0;
fn std_quorum_ok(approvals:int, required:int) -> int = required > 0 && approvals >= required ? 1 : 0;
fn std_bool_all3(a:int, b:int, c:int) -> int = a == 1 && b == 1 && c == 1 ? 1 : 0;
