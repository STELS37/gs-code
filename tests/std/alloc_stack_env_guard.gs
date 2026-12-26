fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn alloc_budget_check(used_bytes: int, req_bytes: int, budget_cap: int, spike_limit: int, alloc_count: int, max_allocs: int) -> int =
    (budget_cap == 0 || spike_limit == 0 || max_allocs == 0) ? 101
    : ((req_bytes == 0) ? 102
    : ((req_bytes > spike_limit) ? 103
    : ((used_bytes > budget_cap || req_bytes > (budget_cap - used_bytes)) ? 104
    : ((alloc_count >= max_allocs) ? 105
    : 0))));

fn stack_depth_check(depth: int, max_depth: int, frame_bytes: int, stack_used: int, stack_cap: int) -> int =
    (max_depth == 0 || stack_cap == 0) ? 201
    : ((depth > max_depth) ? 202
    : ((frame_bytes == 0) ? 203
    : ((stack_used > stack_cap || frame_bytes > (stack_cap - stack_used)) ? 204
    : 0)));

fn env_allowlist_check(in_allowlist: int, is_poisoned_ld: int, has_shell_meta: int, has_nul: int, val_len: int, max_val_len: int) -> int =
    (is_poisoned_ld != 0) ? 301
    : ((has_nul != 0) ? 302
    : ((has_shell_meta != 0) ? 303
    : ((in_allowlist == 0) ? 304
    : ((max_val_len == 0 || val_len > max_val_len) ? 305
    : 0))));

fn combined_resource_env_gate(r1: int, r2: int, r3: int) -> int =
    (r1 != 0) ? 401
    : ((r2 != 0) ? 402
    : ((r3 != 0) ? 403
    : 0));

fn rss_hwm_check(current_kb: int, peak_kb: int, soft_limit_kb: int, hard_limit_kb: int) -> int =
    (soft_limit_kb == 0 || hard_limit_kb == 0 || soft_limit_kb > hard_limit_kb) ? 501
    : ((current_kb > hard_limit_kb || peak_kb > hard_limit_kb) ? 502
    : ((current_kb > soft_limit_kb) ? 503
    : 0));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? alloc_budget_check(a1, a2, a3, a4, a5, a6)
    : ((mode == 2) ? stack_depth_check(a1, a2, a3, a4, a5)
    : ((mode == 3) ? env_allowlist_check(a1, a2, a3, a4, a5, a6)
    : ((mode == 4) ? combined_resource_env_gate(a1, a2, a3)
    : ((mode == 5) ? rss_hwm_check(a1, a2, a3, a4)
    : 999)))));
