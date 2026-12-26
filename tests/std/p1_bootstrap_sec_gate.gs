fn openat_flags_check(flags: int, is_devnull: int, is_dir: int, require_cloexec: int) -> int =
    (is_devnull != 0) ? 0
    : (((flags / 131072) % 2 == 0) ? 101
    : ((require_cloexec != 0 && ((flags / 524288) % 2 == 0)) ? 102
    : ((is_dir != 0 && ((flags / 65536) % 2 == 0)) ? 103
    : 0)));

fn foreign_budget_gate(script_cnt: int, c_cnt: int, h_cnt: int, max_c: int, max_h: int) -> int =
    (script_cnt != 0) ? 111
    : ((max_c > 2 || max_h > 7) ? 114
    : ((c_cnt > max_c) ? 112
    : ((h_cnt > max_h) ? 113
    : 0)));

fn bootstrap_stage_gate(sha_ok: int, sha_bad: int, interp_cnt: int, needed_cnt: int, det_match: int) -> int =
    (sha_bad != 0) ? 121
    : ((sha_ok < 7) ? 122
    : ((interp_cnt != 0) ? 123
    : ((needed_cnt != 0) ? 124
    : ((det_match != 1) ? 125
    : 0))));

fn combined_p1_gate(m1: int, m2: int, m3: int) -> int =
    (m1 != 0) ? 131
    : ((m2 != 0) ? 132
    : ((m3 != 0) ? 133
    : 0));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 1) ? openat_flags_check(a1, a2, a3, a4)
    : ((mode == 2) ? foreign_budget_gate(a1, a2, a3, a4, a5)
    : ((mode == 3) ? bootstrap_stage_gate(a1, a2, a3, a4, a5)
    : ((mode == 4) ? combined_p1_gate(a1, a2, a3)
    : 250)));
