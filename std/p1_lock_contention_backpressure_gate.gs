fn contention_admission_check(writers: int, max_writers: int, lock_conflicts: int, retries_exhausted: int, all_committed: int) -> int =
    (writers < 8 || writers > 2048) ? 101
    : ((writers > max_writers) ? 102
    : ((lock_conflicts != 0) ? 103
    : ((retries_exhausted != 0) ? 104
    : ((all_committed != 1) ? 105
    : 0))));

fn timeout_backpressure_check(wait_ms: int, budget_ms: int, backpressure_applied: int, retry_after_ms: int, dropped_silent: int) -> int =
    (dropped_silent != 0) ? 111
    : ((budget_ms <= 0) ? 112
    : ((wait_ms > budget_ms && backpressure_applied != 1) ? 113
    : ((backpressure_applied == 1 && retry_after_ms <= 0) ? 114
    : 0)));

fn stale_index_cleanup_check(orphan_idx_cnt: int, dead_owner_cnt: int, cleaned_cnt: int, live_idx_touched: int, fd_delta: int) -> int =
    (live_idx_touched != 0) ? 121
    : ((orphan_idx_cnt > dead_owner_cnt) ? 122
    : ((cleaned_cnt != orphan_idx_cnt) ? 123
    : ((fd_delta != 0) ? 124
    : 0)));

fn abort_recovery_check(aborted_mid_commit: int, base_tree_intact: int, replayed_ok: int, det_match: int, elf_count: int) -> int =
    (base_tree_intact != 1) ? 131
    : ((aborted_mid_commit != 0 && replayed_ok != 1) ? 132
    : ((det_match != 1) ? 133
    : ((elf_count != 7) ? 134
    : 0)));

fn combined_contention_gate(m1: int, m2: int, m3: int, m4: int) -> int =
    (m1 != 0) ? 141
    : ((m2 != 0) ? 142
    : ((m3 != 0) ? 143
    : ((m4 != 0) ? 144
    : 0)));

fn burst_epoch_rollback_check(writers: int, committed: int, dupes: int, epoch_before: int, epoch_after: int, rollback_ok: int, p95_ms: int) -> int =
    (writers < 24) ? 151
    : ((committed != writers) ? 152
    : ((dupes != 0) ? 153
    : ((epoch_after != epoch_before) ? 154
    : ((rollback_ok != 1) ? 155
    : ((p95_ms > 500) ? 156
    : 0)))));

fn compaction_merkle_check(writers: int, committed: int, dupes: int, merkle_match: int, trunc_recovered: int, compact_ok: int, p95_ms: int) -> int =
    (writers < 32) ? 161
    : ((committed != writers) ? 162
    : ((dupes != 0) ? 163
    : ((merkle_match != 1) ? 164
    : ((trunc_recovered != 1) ? 165
    : ((compact_ok != 1) ? 166
    : ((p95_ms > 500) ? 167
    : 0))))));

fn torn_write_fairness_check(writers: int, committed: int, dupes: int, merkle_match: int, torn_recovered: int, starved_cnt: int, max_wait_ms: int) -> int =
    (writers < 64) ? 171
    : ((committed != writers) ? 172
    : ((dupes != 0) ? 173
    : ((merkle_match != 1) ? 174
    : ((torn_recovered != 1) ? 175
    : ((starved_cnt != 0) ? 176
    : ((max_wait_ms > 1000) ? 177
    : 0))))));

fn storm_checkpoint_check(writers: int, committed: int, dupes: int, merkle_match: int, lock_corrupt_rec: int, ckpt_ok: int, max_wait_ms: int) -> int =
    (writers < 128) ? 181
    : ((committed != writers) ? 182
    : ((dupes != 0) ? 183
    : ((merkle_match != 1) ? 184
    : ((lock_corrupt_rec != 1) ? 185
    : ((ckpt_ok != 1) ? 186
    : ((max_wait_ms > 2000) ? 187
    : 0))))));

fn wal_rotation_replay_check(writers: int, committed: int, dupes: int, merkle_match: int, rot_abort_rec: int, segs_rotated: int, max_wait_ms: int) -> int =
    (writers < 256) ? 191
    : ((committed != writers) ? 192
    : ((dupes != 0) ? 193
    : ((merkle_match != 1) ? 194
    : ((rot_abort_rec != 1) ? 195
    : ((segs_rotated < 4) ? 196
    : ((max_wait_ms > 2000) ? 197
    : 0))))));

fn gc_crash_fuzz_check(writers: int, committed: int, dupes: int, merkle_match: int, gc_segs_reclaimed: int, fuzz_rec_ok: int, max_wait_ms: int) -> int =
    (writers < 512) ? 201
    : ((committed != writers) ? 202
    : ((dupes != 0) ? 203
    : ((merkle_match != 1) ? 204
    : ((gc_segs_reclaimed < 4) ? 205
    : ((fuzz_rec_ok != 1) ? 206
    : ((max_wait_ms > 3000) ? 207
    : 0))))));

fn swarm1024_merkle_proof_check(writers: int, committed: int, dupes: int, proofs_ok: int, proofs_total: int, gc_reclaimed: int, max_wait_ms: int) -> int =
    (writers < 1024) ? 211
    : ((committed != writers) ? 212
    : ((dupes != 0) ? 213
    : ((proofs_total < 16) ? 214
    : ((proofs_ok != proofs_total) ? 215
    : ((gc_reclaimed < 8) ? 216
    : ((max_wait_ms > 5000) ? 217
    : 0))))));

fn dual_shard_2048_check(writers: int, committed: int, dupes: int, shard_barrier_ok: int, consistency_ok: int, crash_rec_ok: int, max_wait_ms: int) -> int =
    (writers < 2048) ? 221
    : ((committed != writers) ? 222
    : ((dupes != 0) ? 223
    : ((shard_barrier_ok != 1) ? 224
    : ((consistency_ok != 1) ? 225
    : ((crash_rec_ok != 1) ? 226
    : ((max_wait_ms > 5000) ? 227
    : 0))))));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 1) ? contention_admission_check(a1, a2, a3, a4, a5)
    : ((mode == 2) ? timeout_backpressure_check(a1, a2, a3, a4, a5)
    : ((mode == 3) ? stale_index_cleanup_check(a1, a2, a3, a4, a5)
    : ((mode == 4) ? abort_recovery_check(a1, a2, a3, a4, a5)
    : ((mode == 5) ? combined_contention_gate(a1, a2, a3, a4)
    : ((mode == 6) ? burst_epoch_rollback_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 7) ? compaction_merkle_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 8) ? torn_write_fairness_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 9) ? storm_checkpoint_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 10) ? wal_rotation_replay_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 11) ? gc_crash_fuzz_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 12) ? swarm1024_merkle_proof_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 13) ? dual_shard_2048_check(a1, a2, a3, a4, a5, a6, a7)
    : 250))))))))))));
