fn assert_eq_i64(got: int, expected: int) -> int =
    (got == expected) ? 1 : 0;

fn assert_range(val: int, lo: int, hi: int) -> int =
    (val < lo) ? 0
    : (val > hi) ? 0
    : 1;

fn assert_bool(val: int, expected_nonzero: int) -> int =
    (expected_nonzero != 0) ? ((val != 0) ? 1 : 0)
    : ((val == 0) ? 1 : 0);

fn batch_summary(total: int, passed: int, failed: int, skipped: int, min_required: int) -> int =
    (total < min_required) ? 10
    : (failed != 0) ? 11
    : (skipped != 0) ? 12
    : (passed != total) ? 13
    : 1;

fn exit_code_gate(rc: int, allow_nonzero_flag: int) -> int =
    (rc == 0) ? 1
    : (allow_nonzero_flag == 1) ? 2
    : 0;

fn check_sha_count(ok_count: int, total_count: int, expected_min: int) -> int =
    (total_count < expected_min) ? 0
    : (ok_count != total_count) ? 0
    : 1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? assert_eq_i64(a1, a2)
    : (mode == 1) ? assert_range(a1, a2, a3)
    : (mode == 2) ? assert_bool(a1, a2)
    : (mode == 3) ? batch_summary(a1, a2, a3, a4, a5)
    : (mode == 4) ? exit_code_gate(a1, a2)
    : (mode == 5) ? check_sha_count(a1, a2, a3)
    : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
