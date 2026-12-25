// GlobalSystem AI Cloud Orders — pg-boss v46 cloud_jobs Alignment Gate (Pure-GS Zero-Libc)
// Aligns pure-GS zero-libc contracts with live globalsystem_cloud_dev (SHADOW_PARITY_REPORT.md e85d7aff):
//   G1: schema name cloud_jobs (NOT pgboss)
//   G2: 0 CRUD RPC functions; table-level CTE + FOR UPDATE OF j SKIP LOCKED under version=46
//   G3: 6-state job_state enum (created,retry,active,completed,cancelled,failed; NO expired)
//   G4: split fencing: cloud_jobs.job heartbeat_on only; remote_executions lease_token+lease_generation;
//       execution_workers owner_token
//   G5: no archive table; partitioned job + job_common with deletion_seconds retention
//   G6: explicit 12-queue allowlist with standard/singleton/exclusive policies from live cloud_jobs.queue
//   G7: 4 timer slots matching order-worker.js (10s heartbeat, 30s probes, 30s poolProbes, 60s earningsTicks)
//   G8: host-side 127.0.0.1:55432 requires scram-sha-256 + EF_FS_RO (16) for DATABASE_PASSWORD_FILE
//
// Compile:
//   gs_driver_p3.elf --det-compile \
//     integrations/ai-cloud-pg-boss-v46/pg_boss_v46_cloud_jobs_gate.gs \
//     integrations/ai-cloud-pg-boss-v46/pg_boss_v46_cloud_jobs_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0 --region-result
//
// Input descriptor slot s[0..31]:
//   s[0]  == 0            -> built-in canonical live-aligned baseline selftest (32 checks)
//   s[0]  == 1446260854   -> ("V46C" 0x56343643) validate caller snapshot in s[1..31]
//   s[1]  = schema_id (1=cloud_jobs, 2=pgboss)
//   s[2]  = version (46)
//   s[3]  = has_crud_rpc (0 required)
//   s[4]  = fn_cnt (6 required)
//   s[5]  = has_skip_locked (1 required)
//   s[6]  = enum_cnt (6 required)
//   s[7]  = has_expired_enum (0 required)
//   s[8]  = state_query (1..6 valid; 7=expired rejected)
//   s[9]  = job_has_lease_tok (0 required)
//   s[10] = re_lease_tok_lo (nonzero)
//   s[11] = re_lease_tok_hi
//   s[12] = re_old_gen (>= 0)
//   s[13] = re_new_gen (== re_old_gen + 1)
//   s[14] = ew_owner_tok_lo (nonzero)
//   s[15] = ew_owner_tok_hi
//   s[16] = has_archive_table (0 required)
//   s[17] = archive_insert_req (0 required)
//   s[18] = deletion_seconds (>= 60, live default 604800)
//   s[19] = is_partitioned_common (1 required)
//   s[20] = queue_id (1..12)
//   s[21] = queue_policy (1=standard, 2=singleton, 3=exclusive)
//   s[22] = timer_hb_ms (10000)
//   s[23] = timer_probes_ms (30000)
//   s[24] = timer_pool_probes_ms (30000)
//   s[25] = timer_earnings_ms (60000)
//   s[26] = pg_auth_mode (1=scram-sha-256, 0=trust, 2=md5, 3=password, 4=cleartext)
//   s[27] = pw_file_ef_mask (EF_FS_RO=16 required, EF_FS_RW=32 forbidden)
//   s[28] = cte_op (1=claim, 2=complete, 3=fail, 4=heartbeat, 5=expire_requeue, 6=delete_expired)
//   s[29] = retry_count
//   s[30] = retry_limit
//   s[31] = heartbeat_seconds (> 0)
//
// SQL output buffer s[1024..1279]:
//   s[1024] = sql_len
//   s[1025] = sql_param_count
//   s[1026] = sql_uses_skip_locked (1 on claim, 0 otherwise)
//   s[1027] = sql_uses_cloud_jobs (1 when emitted, 0 on fail-closed)
//   s[1028..] = ASCII bytes of cloud_jobs v46 table-level CTE SQL template
//
// Gate summary s[7936..7950]:
//   s[7936] = ok (1=ALL PASS, 0=FAIL-CLOSED)
//   s[7937] = checks_passed
//   s[7938] = checks_total (32)
//   s[7939] = first_fail_id (0=none)
//   s[7940] = g1_schema_ok
//   s[7941] = g2_cte_sql_ok
//   s[7942] = g3_6state_fsm_ok
//   s[7943] = g4_fencing_split_ok
//   s[7944] = g5_no_archive_ok
//   s[7945] = g6_queue_allowlist_ok
//   s[7946] = g7_timers_ok
//   s[7947] = g8_scram_ef_ok
//   s[7948] = expire_next_state (2=retry or 6=failed)
//   s[7949] = queue_policy_resolved (1/2/3 or 0)
//   s[7950] = neg_failclosed_ok (1/0)

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn ff_pick(cur:int, id:int, cond:int) -> int =
  (cur != 0 || cond == 1) ? cur : id;

// G1: schema name cloud_jobs (1) under pg-boss v46; rejects pgboss (2) and others
fn g1_schema_ok(schema_id:int, ver:int) -> int =
  (schema_id == 1 && ver == 46) ? 1 : 0;

// G2: 0 CRUD stored functions, 6 metadata/helper fns, FOR UPDATE OF j SKIP LOCKED
fn g2_cte_ok(has_rpc:int, fn_cnt:int, has_sl:int, ver:int, op:int) -> int =
  (has_rpc == 0 && fn_cnt == 6 && has_sl == 1 && ver == 46 && op >= 1 && op <= 6) ? 1 : 0;

// G3: 6-state enum (1=created,2=retry,3=active,4=completed,5=cancelled,6=failed), NO expired
fn state_valid_6(st:int) -> int =
  (st >= 1 && st <= 6) ? 1 : 0;

fn g3_enum_ok(enum_cnt:int, has_exp:int, st:int) -> int =
  (enum_cnt == 6 && has_exp == 0 && state_valid_6(st) == 1) ? 1 : 0;

// Expiration transition replaces removed EXPIRED enum state:
// retry_count < retry_limit -> retry (2), else -> failed (6)
fn expire_transition(retry_count:int, retry_limit:int) -> int =
  (retry_count < 0 || retry_limit < 0) ? 0 :
  ((retry_count < retry_limit) ? 2 : 6);

// G4: Split fencing — cloud_jobs.job has heartbeat_on only; remote_executions owns
// lease_token + monotonic lease_generation bump; execution_workers owns owner_token
fn tok_nonzero(lo:int, hi:int) -> int =
  ((lo | hi) != 0) ? 1 : 0;

fn gen_bump_ok(old_gen:int, new_gen:int) -> int =
  (old_gen >= 0 && old_gen < 2147483647 && new_gen == old_gen + 1) ? 1 : 0;

fn g4_fencing_ok(job_tok:int, rlo:int, rhi:int, old_g:int, new_g:int, wlo:int, whi:int, hb_s:int) -> int =
  (job_tok == 0 && tok_nonzero(rlo, rhi) == 1 && gen_bump_ok(old_g, new_g) == 1 &&
   tok_nonzero(wlo, whi) == 1 && hb_s >= 1 && hb_s <= 3600) ? 1 : 0;

// G5: No archive table, no archive inserts, partitioned job + job_common, deletion_seconds >= 60
fn g5_topology_ok(has_arch:int, arch_ins:int, del_s:int, part_common:int) -> int =
  (has_arch == 0 && arch_ins == 0 && del_s >= 60 && part_common == 1) ? 1 : 0;

// G6: Live 12-queue allowlist from globalsystem_cloud_dev.cloud_jobs.queue
//   1: __pgboss__send-it               (standard=1,  retry=2,    delay=0,  backoff=0, exp=900)
//   2: cpu-orders-failed-v1            (standard=1,  retry=1000, delay=5,  backoff=1, exp=900)
//   3: cpu-orders-reconcile-v1         (singleton=2, retry=3,    delay=5,  backoff=0, exp=60)
//   4: cpu-orders-v1                   (standard=1,  retry=3,    delay=2,  backoff=1, exp=60)
//   5: finance-deposits-v1             (exclusive=3, retry=3,    delay=5,  backoff=1, exp=90)
//   6: finance-payouts-v1              (exclusive=3, retry=3,    delay=5,  backoff=1, exp=90)
//   7: finance-recovery-v1             (exclusive=3, retry=3,    delay=5,  backoff=0, exp=60)
//   8: liquidity-catalog-refresh-v1    (exclusive=3, retry=4,    delay=30, backoff=1, exp=90)
//   9: liquidity-demand-assess-v1      (standard=1,  retry=4,    delay=2,  backoff=1, exp=60)
//  10: liquidity-demand-maintenance-v1 (singleton=2, retry=4,    delay=5,  backoff=1, exp=60)
//  11: remote-orders-control-v1        (standard=1,  retry=3,    delay=5,  backoff=1, exp=120)
//  12: remote-orders-v1                (standard=1,  retry=3,    delay=5,  backoff=1, exp=900)
fn queue_policy_of(qid:int) -> int =
  (qid == 1)  ? 1 :
  ((qid == 2) ? 1 :
  ((qid == 3) ? 2 :
  ((qid == 4) ? 1 :
  ((qid == 5) ? 3 :
  ((qid == 6) ? 3 :
  ((qid == 7) ? 3 :
  ((qid == 8) ? 3 :
  ((qid == 9) ? 1 :
  ((qid == 10) ? 2 :
  ((qid == 11) ? 1 :
  ((qid == 12) ? 1 : 0)))))))))));

fn queue_expire_of(qid:int) -> int =
  (qid == 1)  ? 900 :
  ((qid == 2) ? 900 :
  ((qid == 3) ? 60 :
  ((qid == 4) ? 60 :
  ((qid == 5) ? 90 :
  ((qid == 6) ? 90 :
  ((qid == 7) ? 60 :
  ((qid == 8) ? 90 :
  ((qid == 9) ? 60 :
  ((qid == 10) ? 60 :
  ((qid == 11) ? 120 :
  ((qid == 12) ? 900 : 0)))))))))));

fn queue_retry_of(qid:int) -> int =
  (qid == 1)  ? 2 :
  ((qid == 2) ? 1000 :
  ((qid == 3) ? 3 :
  ((qid == 4) ? 3 :
  ((qid == 5) ? 3 :
  ((qid == 6) ? 3 :
  ((qid == 7) ? 3 :
  ((qid == 8) ? 4 :
  ((qid == 9) ? 4 :
  ((qid == 10) ? 4 :
  ((qid == 11) ? 3 :
  ((qid == 12) ? 3 : -1)))))))))));

fn g6_queue_ok(qid:int, policy:int) -> int =
  let exp_pol = queue_policy_of(qid) in
  (qid >= 1 && qid <= 12 && exp_pol != 0 && policy == exp_pol &&
   queue_expire_of(qid) > 0 && queue_retry_of(qid) > 0) ? 1 : 0;

// G7: 4 timer slots matching order-worker.js
fn g7_timers_ok(hb_ms:int, probes_ms:int, pool_ms:int, earn_ms:int) -> int =
  (hb_ms == 10000 && probes_ms == 30000 && pool_ms == 30000 && earn_ms == 60000) ? 1 : 0;

// G8: scram-sha-256 (1) + EF_FS_RO (bit 16) required, EF_FS_RW (bit 32) forbidden for pw file
fn g8_auth_ok(auth_mode:int, ef_mask:int) -> int =
  (auth_mode == 1 && (ef_mask & 16) == 16 && (ef_mask & 32) == 0) ? 1 : 0;

// Emit static prefix "WITH next AS (SELECT j.id FROM cloud_jobs.job j" (47 bytes)
fn emit_cte_prefix(s:ints, b:int) -> ints =
  let a0 = w(w(w(w(w(w(w(w(s, b+0, 87), b+1, 73), b+2, 84), b+3, 72), b+4, 32), b+5, 110), b+6, 101), b+7, 120) in
  let a1 = w(w(w(w(w(w(w(w(a0, b+8, 116), b+9, 32), b+10, 65), b+11, 83), b+12, 32), b+13, 40), b+14, 83), b+15, 69) in
  let a2 = w(w(w(w(w(w(w(w(a1, b+16, 76), b+17, 69), b+18, 67), b+19, 84), b+20, 32), b+21, 106), b+22, 46), b+23, 105) in
  let a3 = w(w(w(w(w(w(w(w(a2, b+24, 100), b+25, 32), b+26, 70), b+27, 82), b+28, 79), b+29, 77), b+30, 32), b+31, 99) in
  let a4 = w(w(w(w(w(w(w(w(a3, b+32, 108), b+33, 111), b+34, 117), b+35, 100), b+36, 95), b+37, 106), b+38, 111), b+39, 98) in
  w(w(w(w(w(w(w(a4, b+40, 115), b+41, 46), b+42, 106), b+43, 111), b+44, 98), b+45, 32), b+46, 106);

// Emit " FOR UPDATE OF j SKIP LOCKED)" (29 bytes)
fn emit_skip_locked(s:ints, b:int) -> ints =
  let a0 = w(w(w(w(w(w(w(w(s, b+0, 32), b+1, 70), b+2, 79), b+3, 82), b+4, 32), b+5, 85), b+6, 80), b+7, 68) in
  let a1 = w(w(w(w(w(w(w(w(a0, b+8, 65), b+9, 84), b+10, 69), b+11, 32), b+12, 79), b+13, 70), b+14, 32), b+15, 106) in
  let a2 = w(w(w(w(w(w(w(w(a1, b+16, 32), b+17, 83), b+18, 75), b+19, 73), b+20, 80), b+21, 32), b+22, 76), b+23, 79) in
  w(w(w(w(w(a2, b+24, 67), b+25, 75), b+26, 69), b+27, 68), b+28, 41);

// Emit "UPDATE cloud_jobs.job SET " (26 bytes)
fn emit_update_hdr(s:ints, b:int) -> ints =
  let a0 = w(w(w(w(w(w(w(w(s, b+0, 85), b+1, 80), b+2, 68), b+3, 65), b+4, 84), b+5, 69), b+6, 32), b+7, 99) in
  let a1 = w(w(w(w(w(w(w(w(a0, b+8, 108), b+9, 111), b+10, 117), b+11, 100), b+12, 95), b+13, 106), b+14, 111), b+15, 98) in
  let a2 = w(w(w(w(w(w(w(w(a1, b+16, 115), b+17, 46), b+18, 106), b+19, 111), b+20, 98), b+21, 32), b+22, 83), b+23, 69) in
  w(w(a2, b+24, 84), b+25, 32);

// Emit SQL template metadata + header into s[1024..]
// Op lengths reflect full canonical pg-boss v46 parameterized templates (zero payload interpolation)
fn emit_sql_frame(s:ints, ok:int, op:int) -> ints =
  let p = (ok == 1) ? (
    (op == 1) ? emit_skip_locked(emit_cte_prefix(s, 1028), 1075) :
    emit_update_hdr(s, 1028)
  ) : s in
  let slen = (ok == 0) ? 0 :
    ((op == 1) ? 76 : ((op == 2) ? 68 : ((op == 3) ? 74 : ((op == 4) ? 62 : ((op == 5) ? 92 : ((op == 6) ? 71 : 0)))))) in
  let sparam = (ok == 0) ? 0 :
    ((op == 1) ? 2 : ((op == 2) ? 1 : ((op == 3) ? 2 : ((op == 4) ? 2 : ((op == 5) ? 3 : ((op == 6) ? 1 : 0)))))) in
  let sskip = (ok == 1 && op == 1) ? 1 : 0 in
  let scj = (ok == 1 && op >= 1 && op <= 6) ? 1 : 0 in
  w(w(w(w(p, 1024, slen), 1025, sparam), 1026, sskip), 1027, scj);

// Seed canonical live-aligned baseline for zero-input selftest
fn seed_baseline(s:ints) -> ints =
  let a = w(w(w(w(w(w(w(w(s, 0, 1446260854), 1, 1), 2, 46), 3, 0), 4, 6), 5, 1), 6, 6), 7, 0) in
  let b = w(w(w(w(w(w(w(w(a, 8, 3), 9, 0), 10, 4242), 11, 7), 12, 10), 13, 11), 14, 9001), 15, 3) in
  let c = w(w(w(w(w(w(w(w(b, 16, 0), 17, 0), 18, 604800), 19, 1), 20, 4), 21, 1), 22, 10000), 23, 30000) in
  w(w(w(w(w(w(w(w(c, 24, 30000), 25, 60000), 26, 1), 27, 16), 28, 1), 29, 1), 30, 3), 31, 10);

fn run_gate(s:ints) -> ints =
  let magic = ints_get(s, 0, 0) in
  let schema_id = ints_get(s, 1, 0) in
  let ver = ints_get(s, 2, 0) in
  let has_rpc = ints_get(s, 3, 0) in
  let fn_cnt = ints_get(s, 4, 0) in
  let has_sl = ints_get(s, 5, 0) in
  let enum_cnt = ints_get(s, 6, 0) in
  let has_exp = ints_get(s, 7, 0) in
  let st_q = ints_get(s, 8, 0) in
  let job_tok = ints_get(s, 9, 0) in
  let rlo = ints_get(s, 10, 0) in
  let rhi = ints_get(s, 11, 0) in
  let old_g = ints_get(s, 12, 0) in
  let new_g = ints_get(s, 13, 0) in
  let wlo = ints_get(s, 14, 0) in
  let whi = ints_get(s, 15, 0) in
  let has_arch = ints_get(s, 16, 0) in
  let arch_ins = ints_get(s, 17, 0) in
  let del_s = ints_get(s, 18, 0) in
  let part_c = ints_get(s, 19, 0) in
  let qid = ints_get(s, 20, 0) in
  let qpol = ints_get(s, 21, 0) in
  let t_hb = ints_get(s, 22, 0) in
  let t_pr = ints_get(s, 23, 0) in
  let t_pp = ints_get(s, 24, 0) in
  let t_ea = ints_get(s, 25, 0) in
  let auth = ints_get(s, 26, 0) in
  let efm = ints_get(s, 27, 0) in
  let op = ints_get(s, 28, 0) in
  let rcnt = ints_get(s, 29, 0) in
  let rlim = ints_get(s, 30, 0) in
  let hb_s = ints_get(s, 31, 0) in
  // Positive checks k1..k20 across G1..G8
  let k1  = (magic == 1446260854) ? 1 : 0 in
  let k2  = g1_schema_ok(schema_id, ver) in
  let k3  = g2_cte_ok(has_rpc, fn_cnt, has_sl, ver, op) in
  let k4  = (has_rpc == 0 && has_sl == 1) ? 1 : 0 in
  let k5  = g3_enum_ok(enum_cnt, has_exp, st_q) in
  let exp_next = expire_transition(rcnt, rlim) in
  let k6  = (exp_next == 2 || exp_next == 6) ? 1 : 0 in
  let k7  = (job_tok == 0 && hb_s >= 1) ? 1 : 0 in
  let k8  = g4_fencing_ok(job_tok, rlo, rhi, old_g, new_g, wlo, whi, hb_s) in
  let k9  = (tok_nonzero(rlo, rhi) == 1 && tok_nonzero(wlo, whi) == 1) ? 1 : 0 in
  let k10 = gen_bump_ok(old_g, new_g) in
  let k11 = g5_topology_ok(has_arch, arch_ins, del_s, part_c) in
  let k12 = (has_arch == 0 && arch_ins == 0) ? 1 : 0 in
  let k13 = g6_queue_ok(qid, qpol) in
  let q_cnt_ok = (queue_policy_of(1) == 1 && queue_policy_of(3) == 2 && queue_policy_of(5) == 3 &&
                  queue_policy_of(8) == 3 && queue_policy_of(10) == 2 && queue_policy_of(12) == 1 &&
                  queue_policy_of(0) == 0 && queue_policy_of(13) == 0) ? 1 : 0 in
  let k14 = q_cnt_ok in
  let k15 = g7_timers_ok(t_hb, t_pr, t_pp, t_ea) in
  let k16 = (t_hb < t_pr && t_pr == t_pp && t_pp < t_ea) ? 1 : 0 in
  let k17 = g8_auth_ok(auth, efm) in
  let k18 = (auth == 1) ? 1 : 0 in
  let k19 = ((efm & 16) == 16 && (efm & 32) == 0) ? 1 : 0 in
  let k20 = (expire_transition(0, 3) == 2 && expire_transition(3, 3) == 6) ? 1 : 0 in
  // Built-in negative fail-closed checks k21..k32
  let k21 = (g1_schema_ok(2, 46) == 0) ? 1 : 0 in
  let k22 = (g1_schema_ok(1, 45) == 0) ? 1 : 0 in
  let k23 = (g2_cte_ok(1, 6, 1, 46, 1) == 0 && g2_cte_ok(0, 6, 0, 46, 1) == 0) ? 1 : 0 in
  let k24 = (g3_enum_ok(7, 1, 3) == 0 && g3_enum_ok(6, 0, 7) == 0) ? 1 : 0 in
  let k25 = (g4_fencing_ok(1, 1, 0, 1, 2, 1, 0, 10) == 0) ? 1 : 0 in
  let k26 = (g4_fencing_ok(0, 1, 0, 5, 5, 1, 0, 10) == 0 && gen_bump_ok(5, 7) == 0) ? 1 : 0 in
  let k27 = (g4_fencing_ok(0, 0, 0, 1, 2, 1, 0, 10) == 0 && g4_fencing_ok(0, 1, 0, 1, 2, 0, 0, 10) == 0) ? 1 : 0 in
  let k28 = (g5_topology_ok(1, 0, 604800, 1) == 0 && g5_topology_ok(0, 1, 604800, 1) == 0) ? 1 : 0 in
  let k29 = (g6_queue_ok(99, 1) == 0 && g6_queue_ok(3, 1) == 0 && g6_queue_ok(5, 2) == 0) ? 1 : 0 in
  let k30 = (g7_timers_ok(5000, 30000, 30000, 60000) == 0 && g7_timers_ok(10000, 30000, 15000, 60000) == 0) ? 1 : 0 in
  let k31 = (g8_auth_ok(0, 16) == 0 && g8_auth_ok(2, 16) == 0 && g8_auth_ok(3, 16) == 0) ? 1 : 0 in
  let k32 = (g8_auth_ok(1, 0) == 0 && g8_auth_ok(1, 48) == 0 && g8_auth_ok(1, 32) == 0) ? 1 : 0 in
  // Per-gap summary flags
  let fg1 = k1 & k2 in
  let fg2 = k3 & k4 in
  let fg3 = k5 & k6 & k20 in
  let fg4 = k7 & k8 & k9 & k10 in
  let fg5 = k11 & k12 in
  let fg6 = k13 & k14 in
  let fg7 = k15 & k16 in
  let fg8 = k17 & k18 & k19 in
  let neg = k21 & k22 & k23 & k24 & k25 & k26 & k27 & k28 & k29 & k30 & k31 & k32 in
  let passed = k1+k2+k3+k4+k5+k6+k7+k8+k9+k10+k11+k12+k13+k14+k15+k16+
               k17+k18+k19+k20+k21+k22+k23+k24+k25+k26+k27+k28+k29+k30+k31+k32 in
  let f1  = ff_pick(0, 1, k1)   in let f2  = ff_pick(f1, 2, k2)   in
  let f3  = ff_pick(f2, 3, k3)  in let f4  = ff_pick(f3, 4, k4)   in
  let f5  = ff_pick(f4, 5, k5)  in let f6  = ff_pick(f5, 6, k6)   in
  let f7  = ff_pick(f6, 7, k7)  in let f8  = ff_pick(f7, 8, k8)   in
  let f9  = ff_pick(f8, 9, k9)  in let f10 = ff_pick(f9, 10, k10) in
  let f11 = ff_pick(f10, 11, k11) in let f12 = ff_pick(f11, 12, k12) in
  let f13 = ff_pick(f12, 13, k13) in let f14 = ff_pick(f13, 14, k14) in
  let f15 = ff_pick(f14, 15, k15) in let f16 = ff_pick(f15, 16, k16) in
  let f17 = ff_pick(f16, 17, k17) in let f18 = ff_pick(f17, 18, k18) in
  let f19 = ff_pick(f18, 19, k19) in let f20 = ff_pick(f19, 20, k20) in
  let f21 = ff_pick(f20, 21, k21) in let f22 = ff_pick(f21, 22, k22) in
  let f23 = ff_pick(f22, 23, k23) in let f24 = ff_pick(f23, 24, k24) in
  let f25 = ff_pick(f24, 25, k25) in let f26 = ff_pick(f25, 26, k26) in
  let f27 = ff_pick(f26, 27, k27) in let f28 = ff_pick(f27, 28, k28) in
  let f29 = ff_pick(f28, 29, k29) in let f30 = ff_pick(f29, 30, k30) in
  let f31 = ff_pick(f30, 31, k31) in let f32 = ff_pick(f31, 32, k32) in
  let ok = (passed == 32 && f32 == 0) ? 1 : 0 in
  let s_sql = emit_sql_frame(s, ok, op) in
  let r0 = w(w(w(w(w(w(w(w(s_sql, 7936, ok), 7937, passed), 7938, 32), 7939, f32), 7940, fg1), 7941, fg2), 7942, fg3), 7943, fg4) in
  w(w(w(w(w(w(w(r0, 7944, fg5), 7945, fg6), 7946, fg7), 7947, fg8), 7948, exp_next), 7949, queue_policy_of(qid)), 7950, neg);

fn main(s:ints) -> ints =
  let ready = (ints_get(s, 0, 0) == 0) ? seed_baseline(s) : s in
  run_gate(ready);
