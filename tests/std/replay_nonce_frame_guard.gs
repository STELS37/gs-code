fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn monotonic_epoch_nonce_check(cur_epoch: int, msg_epoch: int, last_nonce: int, msg_nonce: int, max_epoch_skew: int) -> int =
    (msg_epoch < cur_epoch) ? 101
    : ((msg_epoch > cur_epoch && (msg_epoch - cur_epoch) > max_epoch_skew) ? 102
    : ((msg_epoch == cur_epoch && msg_nonce == last_nonce) ? 103
    : ((msg_epoch == cur_epoch && msg_nonce < last_nonce) ? 104
    : 0)));

fn sliding_window_dedup_check(high_seq: int, msg_seq: int, window_size: int, seen_bit: int) -> int =
    (window_size == 0 || window_size > 64) ? 201
    : ((msg_seq == 0) ? 202
    : ((msg_seq > high_seq) ? 0
    : (((high_seq - msg_seq) >= window_size) ? 203
    : ((seen_bit != 0) ? 204
    : 0))));

fn frame_mac_verify(expected_tag_hi: int, expected_tag_lo: int, got_tag_hi: int, got_tag_lo: int, mac_present: int, algo_id: int) -> int =
    (algo_id == 0 || algo_id > 2) ? 301
    : ((mac_present == 0) ? 302
    : ((expected_tag_hi == 0 && expected_tag_lo == 0) ? 303
    : ((expected_tag_hi != got_tag_hi || expected_tag_lo != got_tag_lo) ? 304
    : 0)));

fn session_replay_gate(r1: int, r2: int, r3: int) -> int =
    (r1 != 0) ? 401
    : ((r2 != 0) ? 402
    : ((r3 != 0) ? 403
    : 0));

fn key_rotation_window_check(key_epoch: int, msg_epoch: int, grace_epochs: int, revoked_flag: int) -> int =
    (revoked_flag != 0) ? 501
    : ((msg_epoch > key_epoch) ? 502
    : (((key_epoch - msg_epoch) > grace_epochs) ? 503
    : 0));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? monotonic_epoch_nonce_check(a1, a2, a3, a4, a5)
    : ((mode == 2) ? sliding_window_dedup_check(a1, a2, a3, a4)
    : ((mode == 3) ? frame_mac_verify(a1, a2, a3, a4, a5, a6)
    : ((mode == 4) ? session_replay_gate(a1, a2, a3)
    : ((mode == 5) ? key_rotation_window_check(a1, a2, a3, a4)
    : 999)))));
