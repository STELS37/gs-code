# std/json_patch.gs — RFC 6902 JSON Patch operation validator contract
# Pure GS module contract: reuses std/json_pointer, zero heap, strict op codes.

use "std/math"
use "std/json_pointer"

const JPATCH_OP_INVALID = 0
const JPATCH_OP_ADD     = 1
const JPATCH_OP_REMOVE  = 2
const JPATCH_OP_REPLACE = 3
const JPATCH_OP_MOVE    = 4
const JPATCH_OP_COPY    = 5
const JPATCH_OP_TEST    = 6

const JPATCH_MAX_OPS    = 256

const JPATCH_OK         = 0
const JPATCH_ERR_OP     = -1
const JPATCH_ERR_PATH   = -2
const JPATCH_ERR_FROM   = -3
const JPATCH_ERR_VAL    = -4
const JPATCH_ERR_COUNT  = -5

fn jpatch_op_requires_value(op) {
    if op == JPATCH_OP_ADD || op == JPATCH_OP_REPLACE || op == JPATCH_OP_TEST {
        return 1
    }
    return 0
}

fn jpatch_op_requires_from(op) {
    if op == JPATCH_OP_MOVE || op == JPATCH_OP_COPY {
        return 1
    }
    return 0
}

fn jpatch_op_valid(op) {
    if op >= JPATCH_OP_ADD && op <= JPATCH_OP_TEST {
        return 1
    }
    return 0
}

fn jpatch_count_ok(n) {
    if n >= 0 && n <= JPATCH_MAX_OPS {
        return 1
    }
    return 0
}
