import std/math
import std/json_pointer
// std/json_patch.gs — RFC 6902 JSON Patch operation validator contract
// Pure GS module contract: reuses std/json_pointer, zero heap, strict op codes.
// Ops: INVALID=0, ADD=1, REMOVE=2, REPLACE=3, MOVE=4, COPY=5, TEST=6, MAX_OPS=256
// Status: OK=0, ERR_OP=-1, ERR_PATH=-2, ERR_FROM=-3, ERR_VAL=-4, ERR_COUNT=-5

fn jpatch_op_requires_value(op:int) -> int =
  (op == 1 || op == 3 || op == 6) ? 1 : 0;

fn jpatch_op_requires_from(op:int) -> int =
  (op == 4 || op == 5) ? 1 : 0;

fn jpatch_op_valid(op:int) -> int =
  (op >= 1 && op <= 6) ? 1 : 0;

fn jpatch_count_ok(n:int) -> int =
  (n >= 0 && n <= 256) ? 1 : 0;
