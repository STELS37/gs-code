fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn path_safety_check(path_len: int, max_len: int, has_nul: int, has_dotdot: int, is_abs: int, allow_abs: int, is_symlink: int) -> int =
    (max_len == 0) ? 101
    : ((path_len == 0) ? 102
    : ((path_len > max_len) ? 103
    : ((has_nul != 0) ? 104
    : ((has_dotdot != 0) ? 105
    : ((is_abs != 0 && allow_abs == 0) ? 106
    : ((is_symlink != 0) ? 107
    : 0))))));

fn argv_budget_check(argc: int, max_argc: int, arg_total_bytes: int, max_total_bytes: int, max_single_arg: int, max_single_limit: int, has_nul: int) -> int =
    (max_argc == 0 || max_total_bytes == 0 || max_single_limit == 0) ? 201
    : ((argc == 0) ? 202
    : ((argc > max_argc) ? 203
    : ((arg_total_bytes > max_total_bytes) ? 204
    : ((max_single_arg > max_single_limit) ? 205
    : ((has_nul != 0) ? 206
    : 0)))));

fn stdio_drain_check(fd_num: int, is_open: int, err_code: int, bytes_pending: int, max_drain: int) -> int =
    (fd_num > 2) ? 301
    : ((err_code == 32 || err_code == 104) ? 302
    : ((is_open == 0) ? 303
    : ((max_drain == 0) ? 304
    : ((bytes_pending > max_drain) ? 305
    : ((err_code != 0 && err_code != 4 && err_code != 11) ? 306
    : ((err_code == 4 || err_code == 11) ? 1
    : 0))))));

fn fd_lifecycle_check(opened_cnt: int, closed_cnt: int, active_limit: int, cloexec_missing: int) -> int =
    (closed_cnt > opened_cnt) ? 401
    : ((cloexec_missing != 0) ? 402
    : ((active_limit == 0) ? 403
    : (((opened_cnt - closed_cnt) > active_limit) ? 404
    : 0)));

fn env_entry_check(env_count: int, max_env: int, key_len: int, val_len: int, has_nul: int, has_eq: int) -> int =
    (max_env == 0) ? 501
    : ((env_count > max_env) ? 502
    : ((has_nul != 0) ? 503
    : ((has_eq == 0) ? 504
    : ((key_len == 0) ? 505
    : ((key_len > 255 || val_len > 65535) ? 506
    : 0)))));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? path_safety_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 2) ? argv_budget_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 3) ? stdio_drain_check(a1, a2, a3, a4, a5)
    : ((mode == 4) ? fd_lifecycle_check(a1, a2, a3, a4)
    : ((mode == 5) ? env_entry_check(a1, a2, a3, a4, a5, a6)
    : 999)))));
