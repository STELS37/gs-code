fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn secret_redaction_check(token_present: int, leaked_count: int, unmasked_len: int, redaction_applied: int, diag_stream_id: int) -> int =
    (diag_stream_id == 0 || diag_stream_id > 3) ? 101
    : ((token_present != 0 && redaction_applied == 0) ? 102
    : ((leaked_count != 0) ? 103
    : ((unmasked_len != 0) ? 104
    : 0)));

fn buffer_zero_reuse_check(buf_size: int, zeroed_bytes: int, dirty_epoch: int, reuse_count: int, wipe_verified: int) -> int =
    (buf_size == 0) ? 201
    : ((reuse_count != 0 && zeroed_bytes < buf_size) ? 202
    : ((reuse_count != 0 && wipe_verified == 0) ? 203
    : ((dirty_epoch != 0) ? 204
    : 0)));

fn phase_deadline_check(elapsed_ms: int, phase_limit_ms: int, loop_iters: int, max_iters: int, stalled_flag: int) -> int =
    (phase_limit_ms == 0 || max_iters == 0) ? 301
    : ((stalled_flag != 0) ? 302
    : ((elapsed_ms > phase_limit_ms) ? 303
    : ((loop_iters > max_iters) ? 304
    : 0)));

fn combined_secret_deadline_gate(r1: int, r2: int, r3: int) -> int =
    (r1 != 0) ? 401
    : ((r2 != 0) ? 402
    : ((r3 != 0) ? 403
    : 0));

fn key_lifetime_check(created_ms: int, now_ms: int, max_ttl_ms: int, zeroed_on_expiry: int) -> int =
    (max_ttl_ms == 0) ? 501
    : ((now_ms < created_ms) ? 502
    : (((now_ms - created_ms) > max_ttl_ms && zeroed_on_expiry == 0) ? 503
    : (((now_ms - created_ms) > max_ttl_ms) ? 504
    : 0)));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? secret_redaction_check(a1, a2, a3, a4, a5)
    : ((mode == 2) ? buffer_zero_reuse_check(a1, a2, a3, a4, a5)
    : ((mode == 3) ? phase_deadline_check(a1, a2, a3, a4, a5)
    : ((mode == 4) ? combined_secret_deadline_gate(a1, a2, a3)
    : ((mode == 5) ? key_lifetime_check(a1, a2, a3, a4)
    : 999)))));
