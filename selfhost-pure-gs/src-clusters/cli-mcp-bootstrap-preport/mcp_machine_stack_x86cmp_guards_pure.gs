fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn stack_amount_ok(amount: int, align: int) -> int =
  (amount > 0 && align > 0 && (amount % align) == 0) ? 1 : 0;

fn stack_alloc_ok(phase: int, amount: int, align: int, stack_bytes: int, max_bytes: int) -> int =
  (phase < 0 || phase > 2 || stack_bytes < 0 || max_bytes < 0) ? 0 :
  (phase == 0 && stack_amount_ok(amount, align) == 1 && (stack_bytes + amount) <= max_bytes) ? 1 : 0;

fn stack_access_ok(phase: int, offset: int, word_bytes: int, stack_bytes: int) -> int =
  (phase < 0 || phase > 2 || offset < 0 || word_bytes <= 0 || stack_bytes < 0) ? 0 :
  (phase == 1 && (offset % word_bytes) == 0 && (offset + word_bytes) <= stack_bytes) ? 1 : 0;

fn stack_release_ok(amount: int, align: int, released: int, stack_bytes: int) -> int =
  (released < 0 || stack_bytes < 0) ? 0 :
  (stack_amount_ok(amount, align) == 1 && (released + amount) <= stack_bytes) ? 1 : 0;

fn x86_rex_valid(rex: int) -> int =
  (rex >= 72 && rex <= 79 && (rex % 4) < 2) ? 1 : 0;

fn x86_cmp_op_kind(opcode: int, reg: int, has_const: int) -> int =
  (opcode < 0 || reg < 0 || reg > 15 || is_bool(has_const) == 0) ? 0 :
  (opcode == 131 || opcode == 129) ? ((has_const == 0 && reg == 7) ? 1 : 0) :
  (opcode == 57) ? ((reg == 11) ? ((has_const == 1) ? 2 : 0) : ((has_const == 0) ? 3 : 0)) : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26602) ? (
    (op == 0) ? stack_amount_ok(a1, a2) :
    (op == 1) ? stack_alloc_ok(a1, a2, a3, a4, a5) :
    (op == 2) ? stack_access_ok(a1, a2, a3, a4) :
    (op == 3) ? stack_release_ok(a1, a2, a3, a4) :
    (op == 4) ? x86_rex_valid(a1) :
    (op == 5) ? x86_cmp_op_kind(a1, a2, a3) : 0
  ) : 0;
