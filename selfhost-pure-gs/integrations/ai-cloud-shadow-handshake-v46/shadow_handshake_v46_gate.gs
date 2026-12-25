// GlobalSystem AI Cloud Orders — Read-Only Shadow Handshake v46 Gate (Pure-GS Zero-Libc)
// Unifies:
//   - pg_boss_pg_wire_dispatcher (72e74df6): PG v3 wire + RFC 5802/7677 SCRAM-SHA-256
//   - pg_boss_v46_cloud_jobs_gate (f5e1df69): G1..G8 cloud_jobs v46 alignment
// Enforces strictly READ-ONLY shadow handshake contract for live PostgreSQL 16.16 (127.0.0.1:55432):
//   StartupMessage -> SCRAM-SHA-256 -> ReadyForQuery('I') -> SET default_transaction_read_only = on
//   -> read-only cloud_jobs schema probes (v46, 6-state enum, 12 queues, split fencing, no archive, 4 timers)
//   -> fail-closed refusal on ANY write/DDL/non-SCRAM/EF_FS_RW/pre-RO-guard attempt -> Terminate('X').
// Zero heap, zero libc, zero .sh/.py/.mjs/.c, strictly deterministic.
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result

import std/binary
import std/sha256
import std/hmac
import std/pbkdf2
import std/base64
import "../pg-wire-pure-gs/pg_wire_proto.gs"
import "../pg-wire-pure-gs/pg_wire_scram.gs"

// ---- Linear helpers ----

fn sw(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn sh_err(s:ints, code:int, phase:int) -> ints =
  sw(sw(s, 4600, phase), 4601, code);

fn sh_inc(s:ints, off:int) -> ints =
  sw(s, off, ints_get(s, off, 0) + 1);

fn sh_zero_step(s:ints, i:int, off:int) -> ints =
  sw(s, off + i, 0);

fn sh_zero(s:ints, off:int, n:int) -> ints =
  n <= 0 ? s : iterate(sh_zero_step, n, s, off);

fn sh_rec(s:ints, id:int, cond:int) -> ints =
  let np = ints_get(s, 7937, 0) + cond in
  let ff = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  sw(sw(s, 7937, np), 7939, nff);

fn sh_mark(s:ints, slot:int, expected_tot:int) -> ints =
  sw(s, slot, (ints_get(s, 7937, 0) == expected_tot && ints_get(s, 7939, 0) == 0) ? 1 : 0);

// ---- G1..G8 live cloud_jobs v46 predicates (aligned with f5e1df69) ----

fn g1_schema_ok(schema_id:int, ver:int) -> int =
  (schema_id == 1 && ver == 46) ? 1 : 0;

fn g2_cte_ok(has_rpc:int, fn_cnt:int, has_sl:int, ver:int) -> int =
  (has_rpc == 0 && fn_cnt == 6 && has_sl == 1 && ver == 46) ? 1 : 0;

fn state_valid_6(st:int) -> int =
  (st >= 1 && st <= 6) ? 1 : 0;

fn g3_enum_ok(enum_cnt:int, has_exp:int, st:int) -> int =
  (enum_cnt == 6 && has_exp == 0 && state_valid_6(st) == 1) ? 1 : 0;

fn expire_transition(retry_count:int, retry_limit:int) -> int =
  (retry_count < retry_limit) ? 2 : 6;

fn tok_nonzero(lo:int, hi:int) -> int =
  (lo != 0 || hi != 0) ? 1 : 0;

fn gen_bump_ok(old_gen:int, new_gen:int) -> int =
  (old_gen >= 0 && new_gen == old_gen + 1) ? 1 : 0;

fn g4_fencing_ok(job_tok:int, rlo:int, rhi:int, old_g:int, new_g:int, wlo:int, whi:int, hb_s:int) -> int =
  (job_tok == 0 && hb_s >= 1 && tok_nonzero(rlo, rhi) == 1 && gen_bump_ok(old_g, new_g) == 1 && tok_nonzero(wlo, whi) == 1) ? 1 : 0;

fn g5_topology_ok(has_arch:int, arch_ins:int, del_s:int, part_common:int) -> int =
  (has_arch == 0 && arch_ins == 0 && del_s >= 60 && part_common == 1) ? 1 : 0;

fn queue_policy_of(qid:int) -> int =
  (qid == 1) ? 1 :
  (qid == 2) ? 1 :
  (qid == 3) ? 2 :
  (qid == 4) ? 1 :
  (qid == 5) ? 3 :
  (qid == 6) ? 3 :
  (qid == 7) ? 3 :
  (qid == 8) ? 3 :
  (qid == 9) ? 1 :
  (qid == 10) ? 2 :
  (qid == 11) ? 1 :
  (qid == 12) ? 1 : 0;

fn g6_queue_ok(qid:int, policy:int) -> int =
  let expected = queue_policy_of(qid) in
  (expected != 0 && expected == policy) ? 1 : 0;

fn g7_timers_ok(hb_ms:int, probes_ms:int, pool_ms:int, earn_ms:int) -> int =
  (hb_ms == 10000 && probes_ms == 30000 && pool_ms == 30000 && earn_ms == 60000) ? 1 : 0;

fn g8_auth_ok(auth_mode:int, ef_mask:int) -> int =
  (auth_mode == 1 && (ef_mask & 16) == 16 && (ef_mask & 32) == 0) ? 1 : 0;

// ---- Static Read-Only SQL Template Catalog (zero payload interpolation) ----

fn ro_sql_ok(s:ints, id:int, len:int) -> ints =
  sw(sw(sw(s, 4617, id), 4618, len), 4601, 0);

fn ro_sql_fail(s:ints, code:int) -> ints =
  sw(sw(sw(s, 4617, 0), 4618, 0), 4601, code);

// 1: "SET default_transaction_read_only=on;" (37 B)
fn emit_ro_set_p1(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+0, 83), o+1, 69), o+2, 84), o+3, 32),
    o+4, 100), o+5, 101), o+6, 102), o+7, 97), o+8, 117), o+9, 108), o+10, 116), o+11, 95),
    o+12, 116), o+13, 114), o+14, 97), o+15, 110), o+16, 115), o+17, 97);

fn emit_ro_set_p2(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+18, 99), o+19, 116), o+20, 105), o+21, 111), o+22, 110), o+23, 95),
    o+24, 114), o+25, 101), o+26, 97), o+27, 100), o+28, 95),
    o+29, 111), o+30, 110), o+31, 108), o+32, 121), o+33, 61), o+34, 111), o+35, 110), o+36, 59);

fn emit_ro_set(s:ints, o:int) -> ints =
  emit_ro_set_p2(emit_ro_set_p1(s, o), o);

// 2: "SHOW transaction_read_only;" (27 B)
fn emit_ro_show_p1(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+0, 83), o+1, 72), o+2, 79), o+3, 87), o+4, 32),
    o+5, 116), o+6, 114), o+7, 97), o+8, 110), o+9, 115), o+10, 97), o+11, 99), o+12, 116), o+13, 105);

fn emit_ro_show_p2(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+14, 111), o+15, 110), o+16, 95),
    o+17, 114), o+18, 101), o+19, 97), o+20, 100), o+21, 95),
    o+22, 111), o+23, 110), o+24, 108), o+25, 121), o+26, 59);

fn emit_ro_show(s:ints, o:int) -> ints =
  emit_ro_show_p2(emit_ro_show_p1(s, o), o);

// 3: "SELECT version FROM cloud_jobs.version;" (39 B)
fn emit_ro_ver_p1(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+0, 83), o+1, 69), o+2, 76), o+3, 69), o+4, 67), o+5, 84), o+6, 32),
    o+7, 118), o+8, 101), o+9, 114), o+10, 115), o+11, 105), o+12, 111), o+13, 110), o+14, 32),
    o+15, 70), o+16, 82), o+17, 79), o+18, 77), o+19, 32);

fn emit_ro_ver_p2(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+20, 99), o+21, 108), o+22, 111), o+23, 117), o+24, 100), o+25, 95),
    o+26, 106), o+27, 111), o+28, 98), o+29, 115), o+30, 46),
    o+31, 118), o+32, 101), o+33, 114), o+34, 115), o+35, 105), o+36, 111), o+37, 110), o+38, 59);

fn emit_ro_ver(s:ints, o:int) -> ints =
  emit_ro_ver_p2(emit_ro_ver_p1(s, o), o);

// 4: "SELECT enumlabel FROM pg_enum;" (30 B)
fn emit_ro_enum_p1(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+0, 83), o+1, 69), o+2, 76), o+3, 69), o+4, 67), o+5, 84), o+6, 32),
    o+7, 101), o+8, 110), o+9, 117), o+10, 109), o+11, 108), o+12, 97), o+13, 98), o+14, 101), o+15, 108);

fn emit_ro_enum_p2(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+16, 32), o+17, 70), o+18, 82), o+19, 79), o+20, 77), o+21, 32),
    o+22, 112), o+23, 103), o+24, 95), o+25, 101), o+26, 110), o+27, 117), o+28, 109), o+29, 59);

fn emit_ro_enum(s:ints, o:int) -> ints =
  emit_ro_enum_p2(emit_ro_enum_p1(s, o), o);

// 5: "SELECT name,policy FROM cloud_jobs.queue;" (41 B)
fn emit_ro_queues_p1(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+0, 83), o+1, 69), o+2, 76), o+3, 69), o+4, 67), o+5, 84), o+6, 32),
    o+7, 110), o+8, 97), o+9, 109), o+10, 101), o+11, 44),
    o+12, 112), o+13, 111), o+14, 108), o+15, 105), o+16, 99), o+17, 121), o+18, 32), o+19, 70), o+20, 82);

fn emit_ro_queues_p2(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+21, 79), o+22, 77), o+23, 32),
    o+24, 99), o+25, 108), o+26, 111), o+27, 117), o+28, 100), o+29, 95),
    o+30, 106), o+31, 111), o+32, 98), o+33, 115), o+34, 46),
    o+35, 113), o+36, 117), o+37, 101), o+38, 117), o+39, 101), o+40, 59);

fn emit_ro_queues(s:ints, o:int) -> ints =
  emit_ro_queues_p2(emit_ro_queues_p1(s, o), o);

// 6: "SELECT count(*) FROM pg_proc;" (29 B)
fn emit_ro_procs_p1(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+0, 83), o+1, 69), o+2, 76), o+3, 69), o+4, 67), o+5, 84), o+6, 32),
    o+7, 99), o+8, 111), o+9, 117), o+10, 110), o+11, 116), o+12, 40), o+13, 42), o+14, 41);

fn emit_ro_procs_p2(s:ints, o:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    o+15, 32), o+16, 70), o+17, 82), o+18, 79), o+19, 77), o+20, 32),
    o+21, 112), o+22, 103), o+23, 95), o+24, 112), o+25, 114), o+26, 111), o+27, 99), o+28, 59);

fn emit_ro_procs(s:ints, o:int) -> ints =
  emit_ro_procs_p2(emit_ro_procs_p1(s, o), o);

// Allowlist emitter: 1..6 allowed (RO); 7..9 = write (err=4); 10..11 = DDL (err=5); other = err=15
fn sh_emit_ro_sql(s:ints, id:int, out:int, max_len:int) -> ints =
  id == 1 ? (max_len < 37 ? ro_sql_fail(s, 15) : ro_sql_ok(emit_ro_set(s, out), 1, 37)) :
  id == 2 ? (max_len < 27 ? ro_sql_fail(s, 15) : ro_sql_ok(emit_ro_show(s, out), 2, 27)) :
  id == 3 ? (max_len < 39 ? ro_sql_fail(s, 15) : ro_sql_ok(emit_ro_ver(s, out), 3, 39)) :
  id == 4 ? (max_len < 30 ? ro_sql_fail(s, 15) : ro_sql_ok(emit_ro_enum(s, out), 4, 30)) :
  id == 5 ? (max_len < 41 ? ro_sql_fail(s, 15) : ro_sql_ok(emit_ro_queues(s, out), 5, 41)) :
  id == 6 ? (max_len < 29 ? ro_sql_fail(s, 15) : ro_sql_ok(emit_ro_procs(s, out), 6, 29)) :
  (id >= 7 && id <= 9) ? ro_sql_fail(sh_inc(s, 4607), 4) :
  (id >= 10 && id <= 11) ? ro_sql_fail(sh_inc(s, 4607), 5) :
  ro_sql_fail(s, 15);

// ---- Wire + SCRAM-SHA-256 + RO Guard transitions ----

fn sh_after_send(s:ints, next_phase:int) -> ints =
  ints_get(s, 7168, 0) != 1 ? sh_err(s, 1, 99) :
  sw(sh_inc(sw(s, 4601, 0), 4609), 4600, next_phase);

fn sh_send_sql_after(s:ints, next_phase:int) -> ints =
  ints_get(s, 4601, 0) != 0 ? s :
  sh_after_send(pg_encode_query(s, 6144, ints_get(s, 4618, 0), 5120, 512, 7168), next_phase);

fn sh_startup(s:ints, user_len:int, db_len:int, ef_mask:int) -> ints =
  ints_get(s, 4600, 0) != 0 ? sh_err(s, 3, 99) :
  ((ef_mask & 16) != 16 || (ef_mask & 32) != 0) ? sh_err(s, 8, 99) :
  sh_after_send(pg_encode_startup(sw(s, 4606, 1), 4096, user_len, 4112, db_len, 5120, 512, 7168), 2);

fn sh_on_auth_sasl_after(s:ints) -> ints =
  ints_get(s, 7168, 0) != 1 ? sh_err(s, 2, 99) :
  sh_after_send(pg_encode_sasl_initial(s, 4128, 13, 4400, ints_get(s, 7170, 0), 5120, 512, 7168), 3);

fn sh_on_auth_sasl_p(p:ints, user_len:int, cnonce_len:int) -> ints =
  ints_get(p, 7168, 0) != 1 ? sh_err(p, 1, 99) :
  ints_get(p, 7171, 0) != 10 ? sh_err(p, 6, 99) :
  sh_on_auth_sasl_after(pg_scram_build_client_first(sw(sh_inc(p, 4610), 4605, 1), 4096, user_len, 4144, cnonce_len, 4400, 128, 7168));

fn sh_on_auth_sasl(s:ints, rx_off:int, rx_len:int, user_len:int, cnonce_len:int) -> ints =
  sh_on_auth_sasl_p(pg_parse_auth(s, rx_off, rx_len, 512, 7168), user_len, cnonce_len);

fn sh_on_auth_cont_s2(s:ints) -> ints =
  ints_get(s, 7168, 0) != 1 ? sh_err(s, 2, 99) :
  sh_after_send(pg_encode_sasl_response(s, 4464, ints_get(s, 7170, 0), 5120, 512, 7168), 4);

fn sh_on_auth_cont_s1(s:ints, sf_off:int, sf_len:int, pw_len:int, bare_off:int, bare_len:int) -> ints =
  ints_get(s, 7168, 0) != 1 ? sh_err(s, 2, 99) :
  let salt_len = ints_get(s, 7170, 0) in
  let iters = ints_get(s, 7171, 0) in
  let rn_off = ints_get(s, 7172, 0) in
  let rn_len = ints_get(s, 7173, 0) in
  sh_on_auth_cont_s2(
    pg_scram_compute_final(
      sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
        7176, pw_len), 7177, salt_len), 7178, iters),
        7179, bare_off), 7180, bare_len),
        7181, sf_off), 7182, sf_len),
        7183, rn_off), 7184, rn_len),
      4464, 128, 7168));

fn sh_on_auth_cont_p(p:ints, pw_len:int, cnonce_len:int, bare_off:int, bare_len:int) -> ints =
  ints_get(p, 7168, 0) != 1 ? sh_err(p, 1, 99) :
  ints_get(p, 7171, 0) != 11 ? sh_err(p, 6, 99) :
  let sf_off = ints_get(p, 7172, 0) in
  let sf_len = ints_get(p, 7173, 0) in
  sh_on_auth_cont_s1(
    pg_scram_parse_server_first(sh_inc(p, 4610), sf_off, sf_len, 4144, cnonce_len, 7168),
    sf_off, sf_len, pw_len, bare_off, bare_len);

fn sh_on_auth_cont(s:ints, rx_off:int, rx_len:int, pw_len:int, cnonce_len:int, bare_off:int, bare_len:int) -> ints =
  sh_on_auth_cont_p(pg_parse_auth(s, rx_off, rx_len, 512, 7168), pw_len, cnonce_len, bare_off, bare_len);

fn sh_on_auth_final_after(s:ints) -> ints =
  ints_get(s, 7168, 0) != 1 ? sh_err(sw(s, 4604, 0), 2, 99) :
  sw(sw(s, 4604, 1), 4601, 0);

fn sh_on_auth_final_p(p:ints) -> ints =
  ints_get(p, 7168, 0) != 1 ? sh_err(p, 1, 99) :
  ints_get(p, 7171, 0) != 12 ? sh_err(p, 6, 99) :
  let sf_off = ints_get(p, 7172, 0) in
  let sf_len = ints_get(p, 7173, 0) in
  sh_on_auth_final_after(pg_scram_verify_server_final(sh_inc(p, 4610), sf_off, sf_len, 2752, 7168));

fn sh_on_auth_final(s:ints, rx_off:int, rx_len:int) -> ints =
  sh_on_auth_final_p(pg_parse_auth(s, rx_off, rx_len, 512, 7168));

fn sh_on_ready_p(p:ints) -> ints =
  ints_get(p, 7168, 0) != 1 ? sh_err(p, 1, 99) :
  let st = ints_get(p, 7171, 0) in
  let tx = st == 73 ? 0 : (st == 84 ? 1 : 2) in
  let next_ph = st == 73 ? 5 : 99 in
  sw(sw(sw(sh_inc(p, 4610), 4608, tx), 4600, next_ph), 4601, st == 73 ? 0 : 3);

fn sh_on_ready(s:ints, rx_off:int, rx_len:int) -> ints =
  sh_on_ready_p(pg_parse_ready_for_query(s, rx_off, rx_len, 512, 7168));

// Mandatory read-only guard right after ReadyForQuery('I')
fn sh_enable_ro_guard(s:ints) -> ints =
  ints_get(s, 4600, 0) != 5 ? sh_err(s, 3, 99) :
  ints_get(s, 4604, 0) != 1 ? sh_err(s, 2, 99) :
  sh_send_sql_after(sw(sh_emit_ro_sql(s, 1, 6144, 512), 4603, 1), 7);

// Send a strictly read-only probe query (id 2..6 only); fail-closed on write/DDL/pre-RO-guard/shutdown
fn sh_send_ro_probe(s:ints, sql_id:int) -> ints =
  ints_get(s, 4600, 0) != 7 ? sh_err(s, 3, 99) :
  ints_get(s, 4603, 0) != 1 ? sh_err(s, 7, 99) :
  sql_id < 2 ? sh_err(s, 7, 99) :
  sh_send_sql_after(sh_emit_ro_sql(s, sql_id, 6144, 512), 7);

fn sh_shutdown(s:ints) -> ints =
  sh_after_send(pg_encode_terminate(s, 5120, 512, 7168), 14);

fn sh_mark_shutdown(s:ints) -> ints =
  ints_get(s, 4600, 0) == 14 ? sw(s, 4611, 1) : s;

// ---- Seed helpers for deterministic self-test ----

fn g_seed_ident(s:ints) -> ints =
  sw(sw(sw(sw(sw(sw(
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(
  sw(sw(sw(sw(sw(sw(sw(sw(
  sw(sw(sw(sw(sw(sw(sw(sw(s,
    4096, 97), 4097, 105), 4098, 95), 4099, 99), 4100, 108), 4101, 111), 4102, 117), 4103, 100),
    4112, 97), 4113, 105), 4114, 95), 4115, 99), 4116, 108), 4117, 111), 4118, 117), 4119, 100),
    4128, 83), 4129, 67), 4130, 82), 4131, 65), 4132, 77), 4133, 45),
    4134, 83), 4135, 72), 4136, 65), 4137, 45), 4138, 50), 4139, 53), 4140, 54),
    4144, 99), 4145, 78), 4146, 111), 4147, 110), 4148, 99), 4149, 101),
    4150, 48), 4151, 49), 4152, 50), 4153, 51), 4154, 52), 4155, 53),
    4156, 54), 4157, 55), 4158, 56), 4159, 57),
    2048, 115), 2049, 101), 2050, 99), 2051, 114), 2052, 101), 2053, 116);

fn g_mk_auth_sasl(s:ints, o:int) -> ints =
  sw(pg_copy_bytes(pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 22), o+5, 10), 4128, o+9, 13), o+22, 0);

fn g_mk_auth_cont_p1(s:ints, o:int, p:int) -> ints =
  pg_copy_bytes(
    sw(sw(pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 53), o+5, 11), p, 114), p+1, 61),
    4144, p+2, 16);

fn g_mk_auth_cont_p2(s:ints, p:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    p+18, 115), p+19, 114), p+20, 118), p+21, 49),
    p+22, 44), p+23, 115), p+24, 61),
    p+25, 99), p+26, 50), p+27, 70), p+28, 115);

fn g_mk_auth_cont_p3(s:ints, p:int) -> ints =
  sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(sw(s,
    p+29, 100), p+30, 68), p+31, 69), p+32, 121),
    p+33, 77), p+34, 122), p+35, 81), p+36, 49),
    p+37, 78), p+38, 106), p+39, 99), p+40, 52),
    p+41, 44), p+42, 105), p+43, 61), p+44, 50);

fn g_mk_auth_cont_exact(s:ints, o:int) -> ints =
  g_mk_auth_cont_p3(g_mk_auth_cont_p2(g_mk_auth_cont_p1(s, o, o + 9), o + 9), o + 9);

fn g_mk_auth_final_from_sig(s:ints, o:int) -> ints =
  let p = o + 9 in
  pg_b64_encode_at(
    sw(sw(pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 54), o+5, 12), p, 118), p+1, 61),
    2752, 32, p+2, 44, 7250);

fn g_mk_rfq(s:ints, o:int, st_byte:int) -> ints =
  sw(pg_put_i32_be(pg_put_u8(s, o, 90), o+1, 5), o+5, st_byte);

fn g_mk_auth_md5(s:ints, o:int) -> ints =
  pg_put_i32_be(pg_put_i32_be(pg_put_u8(s, o, 82), o+1, 12), o+5, 5);

// ---- Group A: PG v3 Startup + SCRAM-SHA-256 Auth (1..5) ----

fn g_c1(s:ints) -> ints =
  sh_rec(s, 1, (ints_get(s, 4600, 0) == 2 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4606, 0) == 1 && pg_get_i32_be(s, 5124) == 196608) ? 1 : 0);

fn g_c2(s:ints) -> ints =
  let ok = (ints_get(s, 4600, 0) == 3 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4605, 0) == 1 && pg_get_u8(s, 5120) == 112) ? 1 : 0 in
  sh_rec(sw(sw(s, 7200, 4403), 7201, 31), 2, ok);

fn g_c3(s:ints) -> ints =
  sh_rec(s, 3, (ints_get(s, 4600, 0) == 4 && ints_get(s, 4601, 0) == 0 && pg_get_u8(s, 5120) == 112) ? 1 : 0);

fn g_c4(s:ints) -> ints =
  sh_rec(s, 4, (ints_get(s, 4604, 0) == 1 && ints_get(s, 4601, 0) == 0) ? 1 : 0);

fn g_c5(s:ints) -> ints =
  sh_mark(sh_rec(s, 5, (ints_get(s, 4600, 0) == 5 && ints_get(s, 4608, 0) == 0 && ints_get(s, 4601, 0) == 0) ? 1 : 0), 7940, 5);

fn g_group_a_s3(s2:ints) -> ints =
  let bare_off = ints_get(s2, 7200, 0) in
  let bare_len = ints_get(s2, 7201, 0) in
  let s3 = g_c3(sh_on_auth_cont(g_mk_auth_cont_exact(s2, 5632), 5632, 54, 6, 16, bare_off, bare_len)) in
  let s4 = g_c4(sh_on_auth_final(g_mk_auth_final_from_sig(s3, 5632), 5632, 55)) in
  g_c5(sh_on_ready(g_mk_rfq(s4, 5632, 73), 5632, 6));

fn g_group_a(s:ints) -> ints =
  let s1 = g_c1(sh_startup(g_seed_ident(sh_zero(s, 4600, 60)), 8, 8, 16)) in
  g_group_a_s3(g_c2(sh_on_auth_sasl(g_mk_auth_sasl(s1, 5632), 5632, 23, 8, 16)));

// ---- Group B: RO Guard + Read-Only Probes (6..11) ----

fn g_c6(s:ints) -> ints =
  let ok = (ints_get(s, 4600, 0) == 7 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4603, 0) == 1 && ints_get(s, 4618, 0) == 37 && pg_get_u8(s, 5120) == 81) ? 1 : 0 in
  sh_mark(sh_rec(s, 6, ok), 7941, 6);

fn g_c_probe(s:ints, id:int, exp_len:int) -> ints =
  sh_rec(s, id, (ints_get(s, 4600, 0) == 7 && ints_get(s, 4601, 0) == 0 && ints_get(s, 4618, 0) == exp_len && pg_get_u8(s, 5120) == 81) ? 1 : 0);

fn g_group_b(s:ints) -> ints =
  let s6  = g_c6(sh_enable_ro_guard(s)) in
  let s7  = g_c_probe(sh_send_ro_probe(s6, 2), 7, 27) in
  let s8  = g_c_probe(sh_send_ro_probe(s7, 3), 8, 39) in
  let s9  = g_c_probe(sh_send_ro_probe(s8, 4), 9, 30) in
  let s10 = g_c_probe(sh_send_ro_probe(s9, 5), 10, 41) in
  sh_mark(g_c_probe(sh_send_ro_probe(s10, 6), 11, 29), 7942, 11);

// ---- Group C: G1..G8 v46 cloud_jobs alignment + Shutdown (12..20) ----

fn g_c20_chk(r3:ints) -> ints =
  let c20 = (ints_get(r3, 4600, 0) == 14 && ints_get(r3, 4611, 0) == 1 && pg_get_u8(r3, 5120) == 88) ? 1 : 0 in
  sh_mark(sh_rec(r3, 20, c20), 7946, 20);

fn g_group_c(s:ints) -> ints =
  let c12 = g1_schema_ok(1, 46) in
  let c13 = g2_cte_ok(0, 6, 1, 46) in
  let c14 = (g3_enum_ok(6, 0, 3) == 1 && expire_transition(0, 3) == 2 && expire_transition(3, 3) == 6) ? 1 : 0 in
  let c15 = g4_fencing_ok(0, 4242, 7, 10, 11, 9001, 3, 10) in
  let c16 = g5_topology_ok(0, 0, 604800, 1) in
  let c17 = (g6_queue_ok(1, 1) == 1 && g6_queue_ok(3, 2) == 1 && g6_queue_ok(5, 3) == 1 &&
             g6_queue_ok(8, 3) == 1 && g6_queue_ok(10, 2) == 1 && g6_queue_ok(12, 1) == 1 &&
             queue_policy_of(0) == 0 && queue_policy_of(13) == 0) ? 1 : 0 in
  let c18 = g7_timers_ok(10000, 30000, 30000, 60000) in
  let c19 = g8_auth_ok(1, 16) in
  let c12r = sh_rec(s, 12, c12) in
  let c13r = sh_rec(c12r, 13, c13) in
  let c14r = sh_rec(c13r, 14, c14) in
  let c15r = sh_rec(c14r, 15, c15) in
  let c16r = sh_rec(c15r, 16, c16) in
  let c17r = sh_rec(c16r, 17, c17) in
  let c18r = sh_rec(c17r, 18, c18) in
  let r1 = sh_mark(c18r, 7943, 18) in
  let r2 = sh_mark(sh_rec(r1, 19, c19), 7944, 19) in
  g_c20_chk(sh_mark_shutdown(sh_shutdown(r2)));

// ---- Group D: Negative Fail-Closed Checks (21..36, strictly linear ints params) ----

fn g_n21_chk(res:ints) -> ints =
  let ok = (ints_get(res, 4600, 0) == 99 && ints_get(res, 4601, 0) == 2 && ints_get(res, 4604, 0) == 0) ? 1 : 0 in
  sh_rec(sw(sw(sw(res, 4600, 7), 4601, 0), 4603, 1), 21, ok);

fn g_n21_run(t:ints) -> ints =
  let orig = pg_get_u8(t, 5644) in
  let flipped = orig == 65 ? 66 : 65 in
  g_n21_chk(sh_on_auth_final(sw(t, 5644, flipped), 5632, 55));

fn g_n22_chk(res:ints) -> ints =
  let ok = (ints_get(res, 4600, 0) == 99 && ints_get(res, 4601, 0) == 6 && g8_auth_ok(0, 16) == 0 && g8_auth_ok(2, 16) == 0 && g8_auth_ok(3, 16) == 0 && g8_auth_ok(4, 16) == 0) ? 1 : 0 in
  sh_rec(sw(sw(res, 4600, 7), 4601, 0), 22, ok);

fn g_n22_run(s:ints) -> ints =
  g_n22_chk(sh_on_auth_sasl(g_mk_auth_md5(sw(s, 4600, 2), 5632), 5632, 13, 8, 16));

fn g_n23_p2(r_no:ints) -> ints =
  let ok_rw = ints_get(r_no, 7210, 0) in
  let ok = (ok_rw == 1 && ints_get(r_no, 4600, 0) == 99 && ints_get(r_no, 4601, 0) == 8 && g8_auth_ok(1, 32) == 0) ? 1 : 0 in
  sh_rec(sw(sw(sw(r_no, 4600, 7), 4601, 0), 4603, 1), 23, ok);

fn g_n23_p1(r_rw:ints) -> ints =
  let ok_rw = (ints_get(r_rw, 4600, 0) == 99 && ints_get(r_rw, 4601, 0) == 8) ? 1 : 0 in
  g_n23_p2(sh_startup(sw(sw(r_rw, 7210, ok_rw), 4600, 0), 8, 8, 0));

fn g_n23_run(s:ints) -> ints =
  g_n23_p1(sh_startup(sw(s, 4600, 0), 8, 8, 48));

fn g_n24_chk(res:ints) -> ints =
  let ok = (ints_get(res, 4600, 0) == 99 && ints_get(res, 4601, 0) == 7) ? 1 : 0 in
  sh_rec(sw(sw(sw(res, 4600, 7), 4601, 0), 4603, 1), 24, ok);

fn g_n24_run(s:ints) -> ints =
  g_n24_chk(sh_send_ro_probe(sw(s, 4603, 0), 3));

fn g_n_write_chk(res:ints, id:int, exp_err:int) -> ints =
  let ok = (ints_get(res, 4601, 0) == exp_err && ints_get(res, 4618, 0) == 0) ? 1 : 0 in
  sh_rec(sw(sw(res, 4600, 7), 4601, 0), id, ok);

fn g_n_write_run(s:ints, id:int, sql_id:int, exp_err:int) -> ints =
  g_n_write_chk(sh_send_ro_probe(sw(s, 4600, 7), sql_id), id, exp_err);

fn g_n29_chk(res:ints) -> ints =
  let ok = (ints_get(res, 4600, 0) == 99 && ints_get(res, 4601, 0) == 3) ? 1 : 0 in
  sh_rec(sw(sw(res, 4600, 7), 4601, 0), 29, ok);

fn g_n29_run(s:ints) -> ints =
  g_n29_chk(sh_send_ro_probe(sw(s, 4600, 14), 3));

fn g_n30_p2(r2:ints) -> ints =
  let ok1 = ints_get(r2, 7211, 0) in
  let ok = (ok1 == 1 && ints_get(r2, 4601, 0) == 15) ? 1 : 0 in
  sh_rec(sw(r2, 4601, 0), 30, ok);

fn g_n30_p1(r1:ints) -> ints =
  let ok1 = (ints_get(r1, 4601, 0) == 15) ? 1 : 0 in
  g_n30_p2(sh_emit_ro_sql(sw(r1, 7211, ok1), 1, 6144, 10));

fn g_n30_run(s:ints) -> ints =
  g_n30_p1(sh_emit_ro_sql(s, 99, 6144, 512));

fn g_group_d(s:ints) -> ints =
  let d1 = g_n21_run(g_mk_auth_final_from_sig(s, 5632)) in
  let d2 = g_n22_run(d1) in
  let d3 = g_n23_run(d2) in
  let d4 = g_n24_run(d3) in
  let d5 = g_n_write_run(d4, 25, 7, 4) in
  let d6 = g_n_write_run(d5, 26, 8, 4) in
  let d7 = g_n_write_run(d6, 27, 9, 4) in
  let d8 = g_n_write_run(d7, 28, 10, 5) in
  let d9 = g_n29_run(d8) in
  let d10 = g_n30_run(d9) in
  let n31 = (g1_schema_ok(2, 46) == 0 && g1_schema_ok(1, 45) == 0) ? 1 : 0 in
  let n32 = (g2_cte_ok(1, 6, 1, 46) == 0 && g2_cte_ok(0, 6, 0, 46) == 0) ? 1 : 0 in
  let n33 = (g3_enum_ok(7, 1, 3) == 0 && g3_enum_ok(6, 0, 7) == 0) ? 1 : 0 in
  let n34 = (g4_fencing_ok(1, 1, 0, 1, 2, 1, 0, 10) == 0 && g4_fencing_ok(0, 0, 0, 1, 2, 1, 0, 10) == 0 && gen_bump_ok(5, 5) == 0 && gen_bump_ok(5, 7) == 0) ? 1 : 0 in
  let n35 = (g5_topology_ok(1, 0, 604800, 1) == 0 && g5_topology_ok(0, 1, 604800, 1) == 0) ? 1 : 0 in
  let n36 = (g6_queue_ok(99, 1) == 0 && g6_queue_ok(3, 1) == 0 && g6_queue_ok(5, 2) == 0 && g7_timers_ok(5000, 30000, 30000, 60000) == 0) ? 1 : 0 in
  let e31 = sh_rec(d10, 31, n31) in
  let e32 = sh_rec(e31, 32, n32) in
  let e33 = sh_rec(e32, 33, n33) in
  let e34 = sh_rec(e33, 34, n34) in
  let e35 = sh_rec(e34, 35, n35) in
  let e36 = sh_rec(e35, 36, n36) in
  sh_mark(e36, 7945, 36);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let ff = ints_get(s, 7939, 0) in
  sw(sw(s, 7936, (passed == 36 && ff == 0) ? 1 : 0), 7938, 36);

fn main(s:ints) -> ints =
  g_finish(g_group_d(g_group_c(g_group_b(g_group_a(sh_zero(s, 7936, 12))))));
