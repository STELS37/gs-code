fn parallel_cache_isolation_check(shared_port_cnt: int, shared_tmp_cnt: int, pid_isolated: int, env_clean: int, det_match: int) -> int =
    (shared_port_cnt != 0) ? 101
    : ((shared_tmp_cnt != 0) ? 102
    : ((pid_isolated != 1) ? 103
    : ((env_clean != 1) ? 104
    : ((det_match != 1) ? 105
    : 0))));

fn lock_recovery_check(stale_lock_found: int, owner_alive: int, sigkill_recovered: int, fd_delta: int, retry_ok: int) -> int =
    (stale_lock_found != 0 && owner_alive != 0) ? 111
    : ((sigkill_recovered != 1) ? 112
    : ((fd_delta != 0) ? 113
    : ((retry_ok != 1) ? 114
    : 0)));

fn concurrent_matrix_check(rounds: int, workers: int, total_ok: int, total_runs: int, hash_mismatches: int) -> int =
    (rounds < 3) ? 121
    : ((workers < 6) ? 122
    : ((total_runs < rounds * workers) ? 123
    : ((total_ok != total_runs) ? 124
    : ((hash_mismatches != 0) ? 125
    : 0))));

fn fail_closed_env_check(empty_env_ok: int, symlink_rejected: int, tamper_rejected: int, zero_libc: int, elf_count: int) -> int =
    (empty_env_ok != 1) ? 131
    : ((symlink_rejected != 1) ? 132
    : ((tamper_rejected != 1) ? 133
    : ((zero_libc != 1) ? 134
    : ((elf_count != 7) ? 135
    : 0))));

fn combined_parallel_gate(m1: int, m2: int, m3: int, m4: int) -> int =
    (m1 != 0) ? 141
    : ((m2 != 0) ? 142
    : ((m3 != 0) ? 143
    : ((m4 != 0) ? 144
    : 0)));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 1) ? parallel_cache_isolation_check(a1, a2, a3, a4, a5)
    : ((mode == 2) ? lock_recovery_check(a1, a2, a3, a4, a5)
    : ((mode == 3) ? concurrent_matrix_check(a1, a2, a3, a4, a5)
    : ((mode == 4) ? fail_closed_env_check(a1, a2, a3, a4, a5)
    : ((mode == 5) ? combined_parallel_gate(a1, a2, a3, a4)
    : 250))));
