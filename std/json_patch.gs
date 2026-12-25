// std/json_patch.gs — RFC 6902 JSON Patch operation validator contract (S1-native pure GS)
// Ops: 1=add, 2=remove, 3=replace, 4=move, 5=copy, 6=test; max_ops=256.

fn jpatch_max_ops() -> int = 256;

fn jpatch_op_requires_value(op: int) -> int =
  (op == 1 || op == 3 || op == 6) ? 1 : 0;

fn jpatch_op_requires_from(op: int) -> int =
  (op == 4 || op == 5) ? 1 : 0;

fn jpatch_op_valid(op: int) -> int =
  (op >= 1 && op <= 6) ? 1 : 0;

fn jpatch_count_ok(n: int) -> int =
  (n >= 0 && n <= jpatch_max_ops()) ? 1 : 0;
