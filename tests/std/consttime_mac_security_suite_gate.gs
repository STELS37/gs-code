fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn lane_nz(x: int) -> int = (x != 0) ? 1 : 0;

fn ct_acc4(d0: int, d1: int, d2: int, d3: int) -> int =
    lane_nz(d0) + lane_nz(d1) + lane_nz(d2) + lane_nz(d3);

fn ct_compare_check(d0: int, d1: int, d2: int, d3: int, len_a: int, len_b: int, early_exit_flag: int) -> int =
    (early_exit_flag != 0) ? 101
    : ((len_a == 0 || len_b == 0) ? 102
    : ((len_a != len_b) ? 103
    : ((ct_acc4(d0, d1, d2, d3) != 0) ? 104
    : 0)));

fn ct_mac_verify(tag_len: int, expected_len: int, acc_diff: int, mac_present: int, early_exit_flag: int, key_zero_flag: int) -> int =
    (early_exit_flag != 0) ? 201
    : ((key_zero_flag != 0) ? 202
    : ((mac_present == 0) ? 203
    : ((expected_len != 32 && expected_len != 64) ? 204
    : ((tag_len != expected_len) ? 205
    : ((acc_diff != 0) ? 206
    : 0)))));

fn suite_matrix_gate(g1: int, g2: int, g3: int, g4: int, g5: int, g6: int, g7: int) -> int =
    (g1 != 0) ? 301
    : ((g2 != 0) ? 302
    : ((g3 != 0) ? 303
    : ((g4 != 0) ? 304
    : ((g5 != 0) ? 305
    : ((g6 != 0) ? 306
    : ((g7 != 0) ? 307
    : 0))))));

fn suite_tail_gate(g8: int, g9: int, g10: int) -> int =
    (g8 != 0) ? 401
    : ((g9 != 0) ? 402
    : ((g10 != 0) ? 403
    : 0));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? ct_compare_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 2) ? ct_mac_verify(a1, a2, a3, a4, a5, a6)
    : ((mode == 3) ? suite_matrix_gate(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 4) ? suite_tail_gate(a1, a2, a3)
    : 999))));
