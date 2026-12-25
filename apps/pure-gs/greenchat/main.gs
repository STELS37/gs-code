import std/math

fn gc_r6_wrap4(prev:int, lt:int, rt:int, ns:int, fl:int, p0:int, age_lim:int, skew_lim:int, base:int) -> int =
  let b3 = fl >= p0 * 8 ? 1 : 0 in
  let h1 = b3 == 1 ? fl - p0 * 8 : fl in
  let b2 = h1 >= p0 * 4 ? 1 : 0 in
  let h2 = b2 == 1 ? h1 - p0 * 4 : h1 in
  let b1 = h2 >= p0 * 2 ? 1 : 0 in
  let h3 = b1 == 1 ? h2 - p0 * 2 : h2 in
  let b0 = h3 >= p0 ? 1 : 0 in
  b0 == 1 ? base :
  (b1 == 1 ? base + 1 :
  (gc_age_err_tpl(b2, lt, rt, ns, age_lim) == 1 ? base + 2 :
  (gc_skew_err_tpl(b3, lt, rt, skew_lim) == 1 ? base + 3 :
    prev)));

fn gc_r6_wrap4_a(prev:int, lt:int, rt:int, ns:int, fl:int, p0:int, age_lim:int, base:int) -> int =
  let b3 = fl >= p0 * 8 ? 1 : 0 in
  let h1 = b3 == 1 ? fl - p0 * 8 : fl in
  let b2 = h1 >= p0 * 4 ? 1 : 0 in
  let h2 = b2 == 1 ? h1 - p0 * 4 : h1 in
  let b1 = h2 >= p0 * 2 ? 1 : 0 in
  let h3 = b1 == 1 ? h2 - p0 * 2 : h2 in
  let b0 = h3 >= p0 ? 1 : 0 in
  b0 == 1 ? base :
  (b1 == 1 ? base + 1 :
  (b2 == 1 ? base + 2 :
  (gc_age_err_tpl(b3, lt, rt, ns, age_lim) == 1 ? base + 3 :
    prev)));

fn gc_age_err_tpl(fl:int, lt:int, rt:int, ns:int, lim:int) -> int
  ensures result >= 0 && result <= 1
  = fl == 1 && (ns - std_max(lt, rt)) > lim ? 1 : 0;

fn gc_skew_err_tpl(fl:int, lt:int, rt:int, lim:int) -> int
  ensures result >= 0 && result <= 1
  = fl == 1 && std_abs(lt - rt) > lim ? 1 : 0;

fn gc26_prev_core(
  local_ts:int,
  remote_ts:int,
  now_sec:int,
  metric_a:int,
  pending_cnt:int,
  flags:int
) -> int =
  let archive_exempt = flags >= 536870912 ? 1 : 0 in
  let h1 = archive_exempt == 1 ? flags - 536870912 : flags in
  let ephemeral_room = h1 >= 268435456 ? 1 : 0 in
  let h2 = ephemeral_room == 1 ? h1 - 268435456 : h1 in
  let e2ee_rekey_required = h2 >= 134217728 ? 1 : 0 in
  let h3 = e2ee_rekey_required == 1 ? h2 - 134217728 : h2 in
  let e2ee_epoch_stale = h3 >= 67108864 ? 1 : 0 in
  let h4 = e2ee_epoch_stale == 1 ? h3 - 67108864 : h3 in
  let e2ee_enabled = h4 >= 33554432 ? 1 : 0 in
  let g0 = e2ee_enabled == 1 ? h4 - 33554432 : h4 in
  let v4_active = flags >= 33554432 ? 1 : 0 in
  let has_report_spike = g0 >= 16777216 ? 1 : 0 in
  let g1 = has_report_spike == 1 ? g0 - 16777216 : g0 in
  let is_verified_mod = g1 >= 8388608 ? 1 : 0 in
  let g2 = is_verified_mod == 1 ? g1 - 8388608 : g1 in
  let is_new_account = g2 >= 4194304 ? 1 : 0 in
  let g3 = is_new_account == 1 ? g2 - 4194304 : g2 in
  let spam_repeat = g3 >= 2097152 ? 1 : 0 in
  let g4 = spam_repeat == 1 ? g3 - 2097152 : g3 in
  let spam_link = g4 >= 1048576 ? 1 : 0 in
  let g5 = spam_link == 1 ? g4 - 1048576 : g4 in
  let room_slowmode = g5 >= 524288 ? 1 : 0 in
  let g6 = room_slowmode == 1 ? g5 - 524288 : g5 in
  let v3_active = g0 >= 524288 ? 1 : 0 in
  let is_media_file = g6 >= 262144 ? 1 : 0 in
  let f1 = is_media_file == 1 ? g6 - 262144 : g6 in
  let is_voice_memo = f1 >= 131072 ? 1 : 0 in
  let f2 = is_voice_memo == 1 ? f1 - 131072 : f1 in
  let poll_closed = f2 >= 65536 ? 1 : 0 in
  let f3 = poll_closed == 1 ? f2 - 65536 : f2 in
  let sticker_banned = f3 >= 32768 ? 1 : 0 in
  let f4 = sticker_banned == 1 ? f3 - 32768 : f3 in
  let hide_exact = f4 >= 16384 ? 1 : 0 in
  let f5 = hide_exact == 1 ? f4 - 16384 : f4 in
  let is_roaming = f5 >= 8192 ? 1 : 0 in
  let f6 = is_roaming == 1 ? f5 - 8192 : f5 in
  let is_contact = f6 >= 4096 ? 1 : 0 in
  let f7 = is_contact == 1 ? f6 - 4096 : f6 in
  let is_blocked = f7 >= 2048 ? 1 : 0 in
  let f8 = is_blocked == 1 ? f7 - 2048 : f7 in
  let is_cancelled = f8 >= 1024 ? 1 : 0 in
  let f9 = is_cancelled == 1 ? f8 - 1024 : f8 in
  let folder_full = f9 >= 512 ? 1 : 0 in
  let f10 = folder_full == 1 ? f9 - 512 : f9 in
  let has_reply = f10 >= 256 ? 1 : 0 in
  let f11 = has_reply == 1 ? f10 - 256 : f10 in
  let is_same_dev = f11 >= 128 ? 1 : 0 in
  let f12 = is_same_dev == 1 ? f11 - 128 : f11 in
  let has_media = f12 >= 64 ? 1 : 0 in
  let f13 = has_media == 1 ? f12 - 64 : f12 in
  let is_muted = f13 >= 32 ? 1 : 0 in
  let f14 = is_muted == 1 ? f13 - 32 : f13 in
  let has_net = f14 >= 16 ? 1 : 0 in
  let f15 = has_net == 1 ? f14 - 16 : f14 in
  let low_battery = f15 >= 8 ? 1 : 0 in
  let f16 = low_battery == 1 ? f15 - 8 : f15 in
  let on_wifi = f16 >= 4 ? 1 : 0 in
  let f17 = on_wifi == 1 ? f16 - 4 : f16 in
  let is_pinned = f17 >= 2 ? 1 : 0 in
  let f18 = is_pinned == 1 ? f17 - 2 : f17 in
  let is_pro = f18 >= 1 ? 1 : 0 in
  let winner = ((local_ts) >= (remote_ts) ? 1 : 2) in
  let winner_ts = winner == 1 ? local_ts : remote_ts in
  is_cancelled == 1 ? 90001 :
  (now_sec < local_ts || now_sec < remote_ts ? 90002 :
  (is_blocked == 1 ? 90007 :
  (sticker_banned == 1 ? 90008 :
  (poll_closed == 1 ? 90009 :
  (is_media_file == 1 && is_roaming == 1 ? 90010 :
  (metric_a == 0 ? 90003 :
  ((is_voice_memo == 1 ?
      (let _i14_vcap = is_pro == 1 ? 300 : 60 in metric_a > 0 && metric_a <= _i14_vcap ? 1 : 0) :
      (let _i14_pcap = is_pro == 1 ? 8192 : 4096 in metric_a > 0 && metric_a <= _i14_pcap ? 1 : 0)) == 0 ? 90004 :
  (((is_pinned) == 1 ? 1 : ((now_sec) >= (winner_ts) && ((now_sec) - (winner_ts)) <= 86400 ? 1 : 0)) == 0 ? 90005 :
  (folder_full == 1 && is_pinned == 0 ? 90006 :
    let idle_sec = now_sec - winner_ts in
    let batch = (low_battery == 1 ? (pending_cnt > 0 ? 1 : 0) :
    (on_wifi == 1 ?
      (pending_cnt < 15 ? pending_cnt : 15) :
      (pending_cnt < 5 ? pending_cnt : 5))) in
    let restore = ((is_same_dev) == 1 && (has_media) == 1 ? 3 : ((has_reply) == 1 ? 2 : 1)) in
    let dispatch = ((has_net) == 0 ? 1 : ((is_muted) == 1 ? 2 : 3)) in
    let presence = ((hide_exact) == 1 && (is_contact) == 0 ? 1 : ((idle_sec) <= 60 ? 3 : ((idle_sec) <= 3600 ? 2 : 1))) in
    let receipt = hide_exact == 1 && is_contact == 0 ? 0 : 1 in
    let mmode = (is_voice_memo == 1 ? 3 :
    (is_media_file == 0 ? 0 :
    (is_roaming == 1 ? 0 :
    (on_wifi == 1 ? 2 : 1)))) in
    let v2_out = 200000000 + mmode * 10000000 + receipt * 1000000 + presence * 100000
                 + batch * 1000 + restore * 100 + winner * 10 + dispatch in
    let score = v3_active == 1 ? (is_verified_mod == 1 ? 0 :
    (let _i13_raw = spam_link * 35 + spam_repeat * 30 + is_new_account * 20 + has_report_spike * 40 - is_contact * 15 in
     _i13_raw < 0 ? 0 : (_i13_raw > 100 ? 100 : _i13_raw))) : 0 in
    let rl_ok = v3_active == 1 ? (is_verified_mod == 1 ? 1 :
    (let _i6_cap = (room_slowmode == 1 ?
      (is_pro == 1 ? 12 : (is_new_account == 1 ? 3 : 6)) :
      (is_pro == 1 ? 40 : (is_new_account == 1 ? 10 : 20))) in
     pending_cnt <= _i6_cap ? 1 : 0)) : 1 in
    let v3_err = v3_active == 0 ? 0 :
      (score >= 70 ? 90011 :
      (rl_ok == 0 ? 90012 :
      (score >= 40 && room_slowmode == 1 && is_verified_mod == 0 ? 90013 : 0))) in
    v3_err > 0 ? v3_err :
      let base_out = v3_active == 0 ? v2_out : (1 + (score < 20 ? 0 : (score < 40 ? 1 : 2))) * 1000000000 + v2_out in
      v4_active == 0 ? base_out :
        (e2ee_enabled == 1 && e2ee_epoch_stale == 1 && is_verified_mod == 0 ? 90014 :
        (ephemeral_room == 1 && archive_exempt == 0 && is_pinned == 0 && idle_sec > 3600 ? 90015 :
          let e2ee_act = (e2ee_enabled == 0 ? 0 :
    (e2ee_epoch_stale == 1 ? 3 :
    (e2ee_rekey_required == 1 || is_same_dev == 0 ? 2 : 1))) in
          let evict = (archive_exempt == 1 || is_pinned == 1 ? 0 :
    (ephemeral_room == 1 ? 3 :
    (idle_sec > 43200 ? 2 : 1))) in
          10000000000 + e2ee_act * 1000000000000 + evict * 100000000000 + base_out)))))))))));

fn gc26_prev_core_v12(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let _f_base = flags < 0 ? flags : (flags & 4611686019501129727) in
  let p0 = gc26_prev_core(lt, rt, ns, ma, pc, _f_base) in
  let _f7 = flags < 0 ? flags : (flags & 4611686035607257087) in
  let p1 = _f7 < 1073741824 || p0 <= 90015 ? p0 : (let _p2_6_mq = _f7 >= 8589934592 ? 1 : 0 in
  let _p2_6_j1 = _p2_6_mq == 1 ? _f7 - 8589934592 : _f7 in
  let _p2_6_su = _p2_6_j1 >= 4294967296 ? 1 : 0 in
  let _p2_6_j2 = _p2_6_su == 1 ? _p2_6_j1 - 4294967296 : _p2_6_j1 in
  let _p2_6_cr = _p2_6_j2 >= 2147483648 ? 1 : 0 in
  let _p2_6_j3 = _p2_6_cr == 1 ? _p2_6_j2 - 2147483648 : _p2_6_j2 in
  let _p2_6_pr = _p2_6_j3 >= 1073741824 ? 1 : 0 in
  let _p2_6_k0 = _p2_6_pr == 1 ? _p2_6_j3 - 1073741824 : _p2_6_j3 in
  let _p2_6_g1 = _p2_6_k0 < 0 ? _p2_6_k0 : (_p2_6_k0 & 9223372035797811199) in
  let _p2_6_md = _p2_6_g1 >= 8388608 ? 1 : 0 in
  let _p2_6_g2 = _p2_6_md == 1 ? _p2_6_g1 - 8388608 : _p2_6_g1 in
  let _p2_6_g6 = _p2_6_g2 < 0 ? _p2_6_g2 : (_p2_6_g2 & 9223372036846911487) in
  let _p2_6_mf = _p2_6_g6 >= 262144 ? 1 : 0 in
  let _p2_6_f1 = _p2_6_mf == 1 ? _p2_6_g6 - 262144 : _p2_6_g6 in
  let _p2_6_vm = _p2_6_f1 >= 131072 ? 1 : 0 in
  let _p2_6_f2 = _p2_6_vm == 1 ? _p2_6_f1 - 131072 : _p2_6_f1 in
  let _p2_6_f6 = _p2_6_f2 < 0 ? _p2_6_f2 : (_p2_6_f2 & 9223372036854652927) in
  let _p2_6_ct = _p2_6_f6 >= 4096 ? 1 : 0 in
  let _p2_6_f7 = _p2_6_ct == 1 ? _p2_6_f6 - 4096 : _p2_6_f6 in
  let _p2_6_f12 = _p2_6_f7 < 0 ? _p2_6_f7 : (_p2_6_f7 & 9223372036854771839) in
  let _p2_6_hm = _p2_6_f12 >= 64 ? 1 : 0 in
  let _p2_6_f13 = _p2_6_hm == 1 ? _p2_6_f12 - 64 : _p2_6_f12 in
  let _p2_6_f14 = _p2_6_f13 < 0 ? _p2_6_f13 : (_p2_6_f13 & 9223372036854775775) in
  let _p2_6_net = _p2_6_f14 >= 16 ? 1 : 0 in
  let _p2_6_f15 = _p2_6_net == 1 ? _p2_6_f14 - 16 : _p2_6_f14 in
  let _p2_6_f17 = _p2_6_f15 < 0 ? _p2_6_f15 : (_p2_6_f15 & 9223372036854775795) in
  let _p2_6_pin = _p2_6_f17 >= 2 ? 1 : 0 in
  _p2_6_cr == 1 && _p2_6_pin == 0 && _p2_6_md == 0 && _p2_6_net == 0 ? 90016 :
  (_p2_6_mq == 1 && _p2_6_su == 1 && _p2_6_ct == 0 && _p2_6_md == 0 && (_p2_6_mf == 1 || _p2_6_vm == 1) ? 90017 :
    10000000000000 + ((_p2_6_pr) == 0 && (_p2_6_cr) == 0 ? 0 : ((_p2_6_pin) == 1 ? 3 : ((_p2_6_hm) == 1 && (_p2_6_vm) == 0 ? 1 : 2))) * 1000000000000000
    + ((_p2_6_md) == 1 ? 0 : ((_p2_6_mq) == 1 && ((_p2_6_mf) == 1 || (_p2_6_vm) == 1) ? 2 : ((_p2_6_su) == 1 && (_p2_6_ct) == 0 ? 1 : 0))) * 100000000000000 + p0)) in
  let _f6 = flags < 0 ? flags : (flags & 4611686293305294847) in
  let p2 = _f6 < 17179869184 || p1 <= 90017 ? p1 : (let _i68_exp = _f6 >= 137438953472 ? 1 : 0 in
  let _i68_r1 = _i68_exp == 1 ? _f6 - 137438953472 : _f6 in
  let _i68_mis = _i68_r1 >= 68719476736 ? 1 : 0 in
  let _i68_r2 = _i68_mis == 1 ? _i68_r1 - 68719476736 : _i68_r1 in
  let _i68_gap = _i68_r2 >= 34359738368 ? 1 : 0 in
  let _i68_r3 = _i68_gap == 1 ? _i68_r2 - 34359738368 : _i68_r2 in
  let _i68_seen = _i68_r3 >= 17179869184 ? 1 : 0 in
  let _i68_r4 = _i68_seen == 1 ? _i68_r3 - 17179869184 : _i68_r3 in
  let _i68_k0 = _i68_r4 < 0 ? _i68_r4 : (_i68_r4 & 9223372020748648447) in
  let _i68_mod = (let _i68__i7_h1 = _i68_k0 >= 536870912 ? _i68_k0 - 536870912 : _i68_k0 in
    let _i68__i7_g1 = _i68__i7_h1 < 0 ? _i68__i7_h1 : (_i68__i7_h1 & 9223372036334682111) in
    _i68__i7_g1 >= 8388608 ? 1 : 0) in
  _i68_seen == 1 && _i68_mod == 0 ? 90018 :
  (_i68_exp == 1 || (_i68_mis == 1 && _i68_mod == 0) ? 90019 :
    1000000000000000000 + (let _i68__i1_rw = _i68_mis == 1 && _i68_mod == 1 ? 2 : 0 in
    _i68_gap == 1 ? _i68__i1_rw + 1 : _i68__i1_rw) * 100000000000000000 + p1)) in
  let _f5 = flags < 0 ? flags : (flags & 4611690416473899007) in
  let p3 = _f5 < 274877906944 || p2 <= 90019 ? p2 : (let _i62_pad_flag = _f5 >= 2199023255552 ? 1 : 0 in
  let _i62_t1 = _i62_pad_flag == 1 ? _f5 - 2199023255552 : _f5 in
  let _i62_c_down = _i62_t1 >= 1099511627776 ? 1 : 0 in
  let _i62_t2 = _i62_c_down == 1 ? _i62_t1 - 1099511627776 : _i62_t1 in
  let _i62_rcpt_bad = _i62_t2 >= 549755813888 ? 1 : 0 in
  let _i62_t3 = _i62_rcpt_bad == 1 ? _i62_t2 - 549755813888 : _i62_t2 in
  let _i62_spam_win = _i62_t3 >= 274877906944 ? 1 : 0 in
  ((_i62_spam_win) == 1 && (pc) > 10 ? 1 : 0) == 1 ? 90020 :
  (_i62_rcpt_bad == 1 ? 90021 :
  (_i62_c_down == 1 ? 90022 :
  (((_i62_pad_flag) == 1 && ((ma) < 16 || (ma) > 4096) ? 1 : 0) == 1 ? 90023 :
    2000000000000000000 + p2)))) in
  let _f4 = flags < 0 ? flags : (flags & 4611756387171565567) in
  let p4 = _f4 < 4398046511104 || p3 <= 90023 ? p3 : (let _i63_att_lim = _f4 >= 35184372088832 ? 1 : 0 in
  let _i63_u1 = _i63_att_lim == 1 ? _f4 - 35184372088832 : _f4 in
  let _i63_ch_froz = _i63_u1 >= 17592186044416 ? 1 : 0 in
  let _i63_u2 = _i63_ch_froz == 1 ? _i63_u1 - 17592186044416 : _i63_u1 in
  let _i63_seq_win = _i63_u2 >= 8796093022208 ? 1 : 0 in
  let _i63_u3 = _i63_seq_win == 1 ? _i63_u2 - 8796093022208 : _i63_u2 in
  let _i63_dev_rev = _i63_u3 >= 4398046511104 ? 1 : 0 in
  _i63_dev_rev == 1 ? 90024 :
  (((_i63_seq_win) == 1 && (pc) > 8 ? 1 : 0) == 1 ? 90025 :
  (_i63_ch_froz == 1 ? 90026 :
  (((_i63_att_lim) == 1 && ((ma) > 2048 || (pc) > 12) ? 1 : 0) == 1 ? 90027 :
    4000000000000000000 + p3)))) in
  let _f3 = flags < 0 ? flags : (flags & 4612811918334230527) in
  let p5 = _f3 < 70368744177664 || p4 <= 90027 ? p4 : (let _i64_key_ex = _f3 >= 562949953421312 ? 1 : 0 in
  let _i64_v1 = _i64_key_ex == 1 ? _f3 - 562949953421312 : _f3 in
  let _i64_thread_dep = _i64_v1 >= 281474976710656 ? 1 : 0 in
  let _i64_v2 = _i64_thread_dep == 1 ? _i64_v1 - 281474976710656 : _i64_v1 in
  let _i64_poll_vc = _i64_v2 >= 140737488355328 ? 1 : 0 in
  let _i64_v3 = _i64_poll_vc == 1 ? _i64_v2 - 140737488355328 : _i64_v2 in
  let _i64_react_rate = _i64_v3 >= 70368744177664 ? 1 : 0 in
  ((_i64_react_rate) == 1 && (pc) > 6 ? 1 : 0) == 1 ? 90028 :
  (_i64_poll_vc == 1 ? 90029 :
  (((_i64_thread_dep) == 1 && ((ma) > 1024 || (pc) > 10) ? 1 : 0) == 1 ? 90030 :
  (_i64_key_ex == 1 ? 90031 :
    0 - p4)))) in
  let _f2 = flags < 0 ? flags : (flags & 4629700416936869887) in
  let p6 = _f2 < 1125899906842624 || (p5 >= 90001 && p5 <= 90031) ? p5 : (let _i65_msg_ttl = _f2 >= 9007199254740992 ? 1 : 0 in
  let _i65_w1 = _i65_msg_ttl == 1 ? _f2 - 9007199254740992 : _f2 in
  let _i65_blk_snd = _i65_w1 >= 4503599627370496 ? 1 : 0 in
  let _i65_w2 = _i65_blk_snd == 1 ? _i65_w1 - 4503599627370496 : _i65_w1 in
  let _i65_vcodec = _i65_w2 >= 2251799813685248 ? 1 : 0 in
  let _i65_w3 = _i65_vcodec == 1 ? _i65_w2 - 2251799813685248 : _i65_w2 in
  let _i65_inv_exp = _i65_w3 >= 1125899906842624 ? 1 : 0 in
  _i65_inv_exp == 1 ? 90032 :
  (_i65_vcodec == 1 ? 90033 :
  (_i65_blk_snd == 1 ? 90034 :
  (gc_age_err_tpl(_i65_msg_ttl, lt, rt, ns, 3600) == 1 ? 90035 :
    (p5 >= 0 ? p5 + 1000000000000000000 : p5 - 1000000000000000000))))) in
  let _f1 = flags < 0 ? flags : (flags & 4899916394579099647) in
  let p7 = _f1 < 18014398509481984 || (p6 >= 90001 && p6 <= 90035) ? p6 : (let _i66_bk_stale = _f1 >= 144115188075855872 ? 1 : 0 in
  let _i66_x1 = _i66_bk_stale == 1 ? _f1 - 144115188075855872 : _f1 in
  let _i66_call_bsy = _i66_x1 >= 72057594037927936 ? 1 : 0 in
  let _i66_x2 = _i66_call_bsy == 1 ? _i66_x1 - 72057594037927936 : _i66_x1 in
  let _i66_sig_rep = _i66_x2 >= 36028797018963968 ? 1 : 0 in
  let _i66_x3 = _i66_sig_rep == 1 ? _i66_x2 - 36028797018963968 : _i66_x2 in
  let _i66_med_q = _i66_x3 >= 18014398509481984 ? 1 : 0 in
  _i66_med_q == 1 ? 90036 :
  (_i66_sig_rep == 1 ? 90037 :
  (_i66_call_bsy == 1 ? 90038 :
  (gc_age_err_tpl(_i66_bk_stale, lt, rt, ns, 7200) == 1 ? 90039 :
    (p6 >= 0 ? p6 + 250000000000000000 : p6 - 250000000000000000))))) in
  flags < 288230376151711744 || (p7 >= 90001 && p7 <= 90039) ? p7 : (let _i67_sess_idle = flags >= 2305843009213693952 ? 1 : 0 in
  let _i67_y1 = _i67_sess_idle == 1 ? flags - 2305843009213693952 : flags in
  let _i67_room_arc = _i67_y1 >= 1152921504606846976 ? 1 : 0 in
  let _i67_y2 = _i67_room_arc == 1 ? _i67_y1 - 1152921504606846976 : _i67_y1 in
  let _i67_pin_lim = _i67_y2 >= 576460752303423488 ? 1 : 0 in
  let _i67_y3 = _i67_pin_lim == 1 ? _i67_y2 - 576460752303423488 : _i67_y2 in
  let _i67_clk_skew = _i67_y3 >= 288230376151711744 ? 1 : 0 in
  _i67_clk_skew == 1 ? 90040 :
  (_i67_pin_lim == 1 ? 90041 :
  (_i67_room_arc == 1 ? 90042 :
  (gc_age_err_tpl(_i67_sess_idle, lt, rt, ns, 14400) == 1 ? 90043 :
    (p7 >= 0 ? p7 + 225000000000000000 : p7 - 225000000000000000)))));
fn gc26_prev_core_v20(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let _f_base = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032559808527) in
  let p0 = (let _i11_prev = gc26_prev_core_v12(lt, rt, ns, ma, pc, flags) in
  _f_base == 0 || (_i11_prev >= 90001 && _i11_prev <= 90043) ? _i11_prev : (let _i44_aud_lag = _f_base >= 8 ? 1 : 0 in
  let _i44_z1 = _i44_aud_lag == 1 ? _f_base - 8 : _f_base in
  let _i44_wh_sig = _i44_z1 >= 4 ? 1 : 0 in
  let _i44_z2 = _i44_wh_sig == 1 ? _i44_z1 - 4 : _i44_z1 in
  let _i44_e2ee_dg = _i44_z2 >= 2 ? 1 : 0 in
  let _i44_z3 = _i44_e2ee_dg == 1 ? _i44_z2 - 2 : _i44_z2 in
  let _i44_fed_den = _i44_z3 >= 1 ? 1 : 0 in
  _i44_fed_den == 1 ? 90044 :
  (_i44_e2ee_dg == 1 ? 90045 :
  (_i44_wh_sig == 1 ? 90046 :
  (gc_age_err_tpl(_i44_aud_lag, lt, rt, ns, 28800) == 1 ? 90047 :
    (_i11_prev >= 0 ? _i11_prev + 100000000000000000 : _i11_prev - 100000000000000000)))))) in
  let _f6 = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032559808767) in
  let p1 = _f6 < 16 || (p0 >= 90001 && p0 <= 90047) ? p0 : (let _i47_exp_st = _f6 >= 128 ? 1 : 0 in
  let _i47_q1 = _i47_exp_st == 1 ? _f6 - 128 : _f6 in
  let _i47_gst_rev = _i47_q1 >= 64 ? 1 : 0 in
  let _i47_q2 = _i47_gst_rev == 1 ? _i47_q1 - 64 : _i47_q1 in
  let _i47_geo_den = _i47_q2 >= 32 ? 1 : 0 in
  let _i47_q3 = _i47_geo_den == 1 ? _i47_q2 - 32 : _i47_q2 in
  let _i47_dlp_blk = _i47_q3 >= 16 ? 1 : 0 in
  _i47_dlp_blk == 1 ? 90048 :
  (_i47_geo_den == 1 ? 90049 :
  (_i47_gst_rev == 1 ? 90050 :
  (gc_age_err_tpl(_i47_exp_st, lt, rt, ns, 43200) == 1 ? 90051 :
    (p0 >= 0 ? p0 + 25000000000000000 : p0 - 25000000000000000))))) in
  let _f5 = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032559812607) in
  let p2 = _f5 < 256 || (p1 >= 90001 && p1 <= 90051) ? p1 : (let _i43_bk_st = _f5 >= 2048 ? 1 : 0 in
  let _i43_r1 = _i43_bk_st == 1 ? _f5 - 2048 : _f5 in
  let _i43_bot_d = _i43_r1 >= 1024 ? 1 : 0 in
  let _i43_r2 = _i43_bot_d == 1 ? _i43_r1 - 1024 : _i43_r1 in
  let _i43_mq_ex = _i43_r2 >= 512 ? 1 : 0 in
  let _i43_r3 = _i43_mq_ex == 1 ? _i43_r2 - 512 : _i43_r2 in
  let _i43_ke_dis = _i43_r3 >= 256 ? 1 : 0 in
  _i43_ke_dis == 1 ? 90052 :
  (_i43_mq_ex == 1 ? 90053 :
  (_i43_bot_d == 1 ? 90054 :
  (gc_age_err_tpl(_i43_bk_st, lt, rt, ns, 86400) == 1 ? 90055 :
    (p1 >= 0 ? p1 + 10000000000000000 : p1 - 10000000000000000))))) in
  let _f4 = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032559874047) in
  let p3 = _f4 < 4096 || (p2 >= 90001 && p2 <= 90055) ? p2 : (let _i46_ret_st = _f4 >= 32768 ? 1 : 0 in
  let _i46_t1 = _i46_ret_st == 1 ? _f4 - 32768 : _f4 in
  let _i46_grp_c = _i46_t1 >= 16384 ? 1 : 0 in
  let _i46_t2 = _i46_grp_c == 1 ? _i46_t1 - 16384 : _i46_t1 in
  let _i46_sso_r = _i46_t2 >= 8192 ? 1 : 0 in
  let _i46_t3 = _i46_sso_r == 1 ? _i46_t2 - 8192 : _i46_t2 in
  let _i46_att_f = _i46_t3 >= 4096 ? 1 : 0 in
  _i46_att_f == 1 ? 90056 :
  (_i46_sso_r == 1 ? 90057 :
  (_i46_grp_c == 1 ? 90058 :
  (gc_age_err_tpl(_i46_ret_st, lt, rt, ns, 172800) == 1 ? 90059 :
    (p2 >= 0 ? p2 + 1000000000000000 : p2 - 1000000000000000))))) in
  let _f3 = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032560857087) in
  let p4 = _f3 < 65536 || (p3 >= 90001 && p3 <= 90059) ? p3 : (let _i49_sid_st = _f3 >= 524288 ? 1 : 0 in
  let _i49_u1 = _i49_sid_st == 1 ? _f3 - 524288 : _f3 in
  let _i49_arc_c = _i49_u1 >= 262144 ? 1 : 0 in
  let _i49_u2 = _i49_arc_c == 1 ? _i49_u1 - 262144 : _i49_u1 in
  let _i49_vcod_u = _i49_u2 >= 131072 ? 1 : 0 in
  let _i49_u3 = _i49_vcod_u == 1 ? _i49_u2 - 131072 : _i49_u2 in
  let _i49_wh_sig = _i49_u3 >= 65536 ? 1 : 0 in
  _i49_wh_sig == 1 ? 90060 :
  (_i49_vcod_u == 1 ? 90061 :
  (_i49_arc_c == 1 ? 90062 :
  (gc_age_err_tpl(_i49_sid_st, lt, rt, ns, 345600) == 1 ? 90063 :
    (p3 >= 0 ? p3 + 250000000000000 : p3 - 250000000000000))))) in
  let _f2 = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032576585727) in
  let p5 = _f2 < 1048576 || (p4 >= 90001 && p4 <= 90063) ? p4 : (let _i52_drf_st = _f2 >= 8388608 ? 1 : 0 in
  let _i52_v1 = _i52_drf_st == 1 ? _f2 - 8388608 : _f2 in
  let _i52_ten_su = _i52_v1 >= 4194304 ? 1 : 0 in
  let _i52_v2 = _i52_ten_su == 1 ? _i52_v1 - 4194304 : _i52_v1 in
  let _i52_pin_ex = _i52_v2 >= 2097152 ? 1 : 0 in
  let _i52_v3 = _i52_pin_ex == 1 ? _i52_v2 - 2097152 : _i52_v2 in
  let _i52_push_x = _i52_v3 >= 1048576 ? 1 : 0 in
  _i52_push_x == 1 ? 90064 :
  (_i52_pin_ex == 1 ? 90065 :
  (_i52_ten_su == 1 ? 90066 :
  (gc_age_err_tpl(_i52_drf_st, lt, rt, ns, 691200) == 1 ? 90067 :
    (p4 >= 0 ? p4 + 100000000000000 : p4 - 100000000000000))))) in
  let _f1 = ext_flags < 0 ? ext_flags : (ext_flags & 9223372032828243967) in
  let p6 = _f1 < 16777216 || (p5 >= 90001 && p5 <= 90067) ? p5 : (let _i54_pol_cl = _f1 >= 134217728 ? 1 : 0 in
  let _i54_w1 = _i54_pol_cl == 1 ? _f1 - 134217728 : _f1 in
  let _i54_cal_bl = _i54_w1 >= 67108864 ? 1 : 0 in
  let _i54_w2 = _i54_cal_bl == 1 ? _i54_w1 - 67108864 : _i54_w1 in
  let _i54_stk_bn = _i54_w2 >= 33554432 ? 1 : 0 in
  let _i54_w3 = _i54_stk_bn == 1 ? _i54_w2 - 33554432 : _i54_w2 in
  let _i54_inv_rv = _i54_w3 >= 16777216 ? 1 : 0 in
  _i54_inv_rv == 1 ? 90068 :
  (_i54_stk_bn == 1 ? 90069 :
  (_i54_cal_bl == 1 ? 90070 :
  (gc_age_err_tpl(_i54_pol_cl, lt, rt, ns, 1209600) == 1 ? 90071 :
    (p5 >= 0 ? p5 + 25000000000000 : p5 - 25000000000000))))) in
  ext_flags < 268435456 || (p6 >= 90001 && p6 <= 90071) ? p6 : (let _i57_chn_mt = ext_flags >= 2147483648 ? 1 : 0 in
  let _i57_x1 = _i57_chn_mt == 1 ? ext_flags - 2147483648 : ext_flags in
  let _i57_dev_at = _i57_x1 >= 1073741824 ? 1 : 0 in
  let _i57_x2 = _i57_dev_at == 1 ? _i57_x1 - 1073741824 : _i57_x1 in
  let _i57_rct_rt = _i57_x2 >= 536870912 ? 1 : 0 in
  let _i57_x3 = _i57_rct_rt == 1 ? _i57_x2 - 536870912 : _i57_x2 in
  let _i57_thr_lk = _i57_x3 >= 268435456 ? 1 : 0 in
  _i57_thr_lk == 1 ? 90072 :
  (_i57_rct_rt == 1 ? 90073 :
  (_i57_dev_at == 1 ? 90074 :
  (gc_age_err_tpl(_i57_chn_mt, lt, rt, ns, 2419200) == 1 ? 90075 :
    (p6 >= 0 ? p6 + 10000000000000 : p6 - 10000000000000)))));
fn gc26_prev_core_v26(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let _f_base = ext2_flags < 0 ? ext2_flags : (ext2_flags & 9223372036837998607) in
  let p0 = (let _i12_prev = gc26_prev_core_v20(lt, rt, ns, ma, pc, flags, ext_flags) in
  _f_base == 0 || (_i12_prev >= 90001 && _i12_prev <= 90075) ? _i12_prev : (let _i38_kr_du = _f_base >= 8 ? 1 : 0 in
  let _i38_y1 = _i38_kr_du == 1 ? _f_base - 8 : _f_base in
  let _i38_br_lp = _i38_y1 >= 4 ? 1 : 0 in
  let _i38_y2 = _i38_br_lp == 1 ? _i38_y1 - 4 : _i38_y1 in
  let _i38_av_ms = _i38_y2 >= 2 ? 1 : 0 in
  let _i38_y3 = _i38_av_ms == 1 ? _i38_y2 - 2 : _i38_y2 in
  let _i38_vn_tr = _i38_y3 >= 1 ? 1 : 0 in
  _i38_vn_tr == 1 ? 90076 :
  (_i38_av_ms == 1 ? 90077 :
  (_i38_br_lp == 1 ? 90078 :
  (gc_age_err_tpl(_i38_kr_du, lt, rt, ns, 4838400) == 1 ? 90079 :
    (_i12_prev >= 0 ? _i12_prev + 2500000000000 : _i12_prev - 2500000000000)))))) in
  let _f4 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 9223372036837998847) in
  let p1 = _f4 < 16 || (p0 >= 90001 && p0 <= 90079) ? p0 : (let _i40_sy_dr = _f4 >= 128 ? 1 : 0 in
  let _i40_z1 = _i40_sy_dr == 1 ? _f4 - 128 : _f4 in
  let _i40_ge_dn = _i40_z1 >= 64 ? 1 : 0 in
  let _i40_z2 = _i40_ge_dn == 1 ? _i40_z1 - 64 : _i40_z1 in
  let _i40_fw_lt = _i40_z2 >= 32 ? 1 : 0 in
  let _i40_z3 = _i40_fw_lt == 1 ? _i40_z2 - 32 : _i40_z2 in
  let _i40_mc_bn = _i40_z3 >= 16 ? 1 : 0 in
  _i40_mc_bn == 1 ? 90080 :
  (_i40_fw_lt == 1 ? 90081 :
  (_i40_ge_dn == 1 ? 90082 :
  (gc_age_err_tpl(_i40_sy_dr, lt, rt, ns, 9676800) == 1 ? 90083 :
    (p0 >= 0 ? p0 + 1000000000000 : p0 - 1000000000000))))) in
  let _f3 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 9223372036838002687) in
  let p2 = _f3 < 256 || (p1 >= 90001 && p1 <= 90083) ? p1 : (let _i41_bk_ag = _f3 >= 2048 ? 1 : 0 in
  let _i41_w1 = _i41_bk_ag == 1 ? _f3 - 2048 : _f3 in
  let _i41_mn_st = _i41_w1 >= 1024 ? 1 : 0 in
  let _i41_w2 = _i41_mn_st == 1 ? _i41_w1 - 1024 : _i41_w1 in
  let _i41_pn_lm = _i41_w2 >= 512 ? 1 : 0 in
  let _i41_w3 = _i41_pn_lm == 1 ? _i41_w2 - 512 : _i41_w2 in
  let _i41_sp_bk = _i41_w3 >= 256 ? 1 : 0 in
  _i41_sp_bk == 1 ? 90084 :
  (_i41_pn_lm == 1 ? 90085 :
  (_i41_mn_st == 1 ? 90086 :
  (gc_age_err_tpl(_i41_bk_ag, lt, rt, ns, 19353600) == 1 ? 90087 :
    (p1 >= 0 ? p1 + 200000000000 : p1 - 200000000000))))) in
  let _f2 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 9223372036838064127) in
  let p3 = _f2 < 4096 || (p2 >= 90001 && p2 <= 90087) ? p2 : (let _i42_st_tl = _f2 >= 32768 ? 1 : 0 in
  let _i42_v1 = _i42_st_tl == 1 ? _f2 - 32768 : _f2 in
  let _i42_aq_fl = _i42_v1 >= 16384 ? 1 : 0 in
  let _i42_v2 = _i42_aq_fl == 1 ? _i42_v1 - 16384 : _i42_v1 in
  let _i42_bw_un = _i42_v2 >= 8192 ? 1 : 0 in
  let _i42_v3 = _i42_bw_un == 1 ? _i42_v2 - 8192 : _i42_v2 in
  let _i42_lp_dn = _i42_v3 >= 4096 ? 1 : 0 in
  _i42_lp_dn == 1 ? 90088 :
  (_i42_bw_un == 1 ? 90089 :
  (_i42_aq_fl == 1 ? 90090 :
  (gc_age_err_tpl(_i42_st_tl, lt, rt, ns, 38707200) == 1 ? 90091 :
    (p2 >= 0 ? p2 + 20000000000 : p2 - 20000000000))))) in
  let _f1 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 9223372036839047167) in
  let p4 = _f1 < 65536 || (p3 >= 90001 && p3 <= 90091) ? p3 : (let _i45_cp_ag = _f1 >= 524288 ? 1 : 0 in
  let _i45_u1 = _i45_cp_ag == 1 ? _f1 - 524288 : _f1 in
  let _i45_pr_ut = _i45_u1 >= 262144 ? 1 : 0 in
  let _i45_u2 = _i45_pr_ut == 1 ? _i45_u1 - 262144 : _i45_u1 in
  let _i45_cr_un = _i45_u2 >= 131072 ? 1 : 0 in
  let _i45_u3 = _i45_cr_un == 1 ? _i45_u2 - 131072 : _i45_u2 in
  let _i45_th_rv = _i45_u3 >= 65536 ? 1 : 0 in
  _i45_th_rv == 1 ? 90092 :
  (_i45_cr_un == 1 ? 90093 :
  (_i45_pr_ut == 1 ? 90094 :
  (gc_age_err_tpl(_i45_cp_ag, lt, rt, ns, 77414400) == 1 ? 90095 :
    (p3 >= 0 ? p3 + 2000000000 : p3 - 2000000000))))) in
  ext2_flags < 1048576 || (p4 >= 90001 && p4 <= 90095) ? p4 : (let _i48_ac_ag = ext2_flags >= 8388608 ? 1 : 0 in
  let _i48_t1 = _i48_ac_ag == 1 ? ext2_flags - 8388608 : ext2_flags in
  let _i48_vn_tc = _i48_t1 >= 4194304 ? 1 : 0 in
  let _i48_t2 = _i48_vn_tc == 1 ? _i48_t1 - 4194304 : _i48_t1 in
  let _i48_gi_rv = _i48_t2 >= 2097152 ? 1 : 0 in
  let _i48_t3 = _i48_gi_rv == 1 ? _i48_t2 - 2097152 : _i48_t2 in
  let _i48_si_st = _i48_t3 >= 1048576 ? 1 : 0 in
  _i48_si_st == 1 ? 90096 :
  (_i48_gi_rv == 1 ? 90097 :
  (_i48_vn_tc == 1 ? 90098 :
  (gc_age_err_tpl(_i48_ac_ag, lt, rt, ns, 154828800) == 1 ? 90099 :
    (p4 >= 0 ? p4 + 200000000 : p4 - 200000000)))));
fn gc36_prev_core_v36(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let _f_base = ext2_flags < 0 ? ext2_flags : (ext2_flags & 16777215) in
  let p0 = gc26_prev_core_v26(lt, rt, ns, ma, pc, flags, ext_flags, _f_base) in
  let _f9 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90099) ? p0 : (let _i50_ke_ag = _f9 >= 134217728 ? 1 : 0 in
  let _i50_s1 = _i50_ke_ag == 1 ? _f9 - 134217728 : _f9 in
  let _i50_ab_ms = _i50_s1 >= 67108864 ? 1 : 0 in
  let _i50_s2 = _i50_ab_ms == 1 ? _i50_s1 - 67108864 : _i50_s1 in
  let _i50_bw_us = _i50_s2 >= 33554432 ? 1 : 0 in
  let _i50_s3 = _i50_bw_us == 1 ? _i50_s2 - 33554432 : _i50_s2 in
  let _i50_sp_cp = _i50_s3 >= 16777216 ? 1 : 0 in
  _i50_sp_cp == 1 ? 90100 :
  (_i50_bw_us == 1 ? 90101 :
  (_i50_ab_ms == 1 ? 90102 :
  (gc_age_err_tpl(_i50_ke_ag, lt, rt, ns, 309657600) == 1 ? 90103 :
    (p0 >= 0 ? p0 + 20000000 : p0 - 20000000))))) in
  let _f8 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90103) ? p1 : (let _i51_rl_ag = _f8 >= 2147483648 ? 1 : 0 in
  let _i51_r1 = _i51_rl_ag == 1 ? _f8 - 2147483648 : _f8 in
  let _i51_df_mm = _i51_r1 >= 1073741824 ? 1 : 0 in
  let _i51_r2 = _i51_df_mm == 1 ? _i51_r1 - 1073741824 : _i51_r1 in
  let _i51_tl_cf = _i51_r2 >= 536870912 ? 1 : 0 in
  let _i51_r3 = _i51_tl_cf == 1 ? _i51_r2 - 536870912 : _i51_r2 in
  let _i51_pt_ex = _i51_r3 >= 268435456 ? 1 : 0 in
  _i51_pt_ex == 1 ? 90104 :
  (_i51_tl_cf == 1 ? 90105 :
  (_i51_df_mm == 1 ? 90106 :
  (gc_age_err_tpl(_i51_rl_ag, lt, rt, ns, 619315200) == 1 ? 90107 :
    (p1 >= 0 ? p1 + 2000000 : p1 - 2000000))))) in
  let _f7 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90107) ? p2 : (let _i53_ft_tl = _f7 >= 34359738368 ? 1 : 0 in
  let _i53_q1 = _i53_ft_tl == 1 ? _f7 - 34359738368 : _f7 in
  let _i53_mc_dn = _i53_q1 >= 17179869184 ? 1 : 0 in
  let _i53_q2 = _i53_mc_dn == 1 ? _i53_q1 - 17179869184 : _i53_q1 in
  let _i53_rs_ex = _i53_q2 >= 8589934592 ? 1 : 0 in
  let _i53_q3 = _i53_rs_ex == 1 ? _i53_q2 - 8589934592 : _i53_q2 in
  let _i53_ss_pd = _i53_q3 >= 4294967296 ? 1 : 0 in
  _i53_ss_pd == 1 ? 90108 :
  (_i53_rs_ex == 1 ? 90109 :
  (_i53_mc_dn == 1 ? 90110 :
  (gc_age_err_tpl(_i53_ft_tl, lt, rt, ns, 1238630400) == 1 ? 90111 :
    (p2 >= 0 ? p2 + 200000 : p2 - 200000))))) in
  let _f6 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90111) ? p3 : (let _i55_as_ag = _f6 >= 549755813888 ? 1 : 0 in
  let _i55_p1 = _i55_as_ag == 1 ? _f6 - 549755813888 : _f6 in
  let _i55_ep_us = _i55_p1 >= 274877906944 ? 1 : 0 in
  let _i55_p2 = _i55_ep_us == 1 ? _i55_p1 - 274877906944 : _i55_p1 in
  let _i55_pv_dp = _i55_p2 >= 137438953472 ? 1 : 0 in
  let _i55_p3 = _i55_pv_dp == 1 ? _i55_p2 - 137438953472 : _i55_p2 in
  let _i55_ba_dn = _i55_p3 >= 68719476736 ? 1 : 0 in
  _i55_ba_dn == 1 ? 90112 :
  (_i55_pv_dp == 1 ? 90113 :
  (_i55_ep_us == 1 ? 90114 :
  (gc_age_err_tpl(_i55_as_ag, lt, rt, ns, 2477260800) == 1 ? 90115 :
    (p3 >= 0 ? p3 + 20000 : p3 - 20000))))) in
  let _f5 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90115) ? p4 : (let _i56_da_ag = _f5 >= 8796093022208 ? 1 : 0 in
  let _i56_o1 = _i56_da_ag == 1 ? _f5 - 8796093022208 : _f5 in
  let _i56_ah_mm = _i56_o1 >= 4398046511104 ? 1 : 0 in
  let _i56_o2 = _i56_ah_mm == 1 ? _i56_o1 - 4398046511104 : _i56_o1 in
  let _i56_lp_bl = _i56_o2 >= 2199023255552 ? 1 : 0 in
  let _i56_o3 = _i56_lp_bl == 1 ? _i56_o2 - 2199023255552 : _i56_o2 in
  let _i56_vr_oc = _i56_o3 >= 1099511627776 ? 1 : 0 in
  _i56_vr_oc == 1 ? 90116 :
  (_i56_lp_bl == 1 ? 90117 :
  (_i56_ah_mm == 1 ? 90118 :
  (gc_age_err_tpl(_i56_da_ag, lt, rt, ns, 4954521600) == 1 ? 90119 :
    (p4 >= 0 ? p4 + 2000 : p4 - 2000))))) in
  let _f4 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90119) ? p5 : (let _i58_kb_ag = _f4 >= 140737488355328 ? 1 : 0 in
  let _i58_n1 = _i58_kb_ag == 1 ? _f4 - 140737488355328 : _f4 in
  let _i58_tp_qt = _i58_n1 >= 70368744177664 ? 1 : 0 in
  let _i58_n2 = _i58_tp_qt == 1 ? _i58_n1 - 70368744177664 : _i58_n1 in
  let _i58_sp_rv = _i58_n2 >= 35184372088832 ? 1 : 0 in
  let _i58_n3 = _i58_sp_rv == 1 ? _i58_n2 - 35184372088832 : _i58_n2 in
  let _i58_vb_to = _i58_n3 >= 17592186044416 ? 1 : 0 in
  _i58_vb_to == 1 ? 90120 :
  (_i58_sp_rv == 1 ? 90121 :
  (_i58_tp_qt == 1 ? 90122 :
  (gc_age_err_tpl(_i58_kb_ag, lt, rt, ns, 9909043200) == 1 ? 90123 :
    (p5 >= 0 ? p5 + 200 : p5 - 200))))) in
  let _f3 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90123) ? p6 : (let _i59_rt_ag = _f3 >= 2251799813685248 ? 1 : 0 in
  let _i59_m1 = _i59_rt_ag == 1 ? _f3 - 2251799813685248 : _f3 in
  let _i59_sm_rj = _i59_m1 >= 1125899906842624 ? 1 : 0 in
  let _i59_m2 = _i59_sm_rj == 1 ? _i59_m1 - 1125899906842624 : _i59_m1 in
  let _i59_gd_ex = _i59_m2 >= 562949953421312 ? 1 : 0 in
  let _i59_m3 = _i59_gd_ex == 1 ? _i59_m2 - 562949953421312 : _i59_m2 in
  let _i59_cm_bl = _i59_m3 >= 281474976710656 ? 1 : 0 in
  _i59_cm_bl == 1 ? 90124 :
  (_i59_gd_ex == 1 ? 90125 :
  (_i59_sm_rj == 1 ? 90126 :
  (gc_age_err_tpl(_i59_rt_ag, lt, rt, ns, 19818086400) == 1 ? 90127 :
    (p6 >= 0 ? p6 + 20 : p6 - 20))))) in
  let _f2 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90127) ? p7 : (let _i60_sb_ag = _f2 >= 36028797018963968 ? 1 : 0 in
  let _i60_l1 = _i60_sb_ag == 1 ? _f2 - 36028797018963968 : _f2 in
  let _i60_at_ex = _i60_l1 >= 18014398509481984 ? 1 : 0 in
  let _i60_l2 = _i60_at_ex == 1 ? _i60_l1 - 18014398509481984 : _i60_l1 in
  let _i60_vc_dr = _i60_l2 >= 9007199254740992 ? 1 : 0 in
  let _i60_l3 = _i60_vc_dr == 1 ? _i60_l2 - 9007199254740992 : _i60_l2 in
  let _i60_pb_dn = _i60_l3 >= 4503599627370496 ? 1 : 0 in
  _i60_pb_dn == 1 ? 90128 :
  (_i60_vc_dr == 1 ? 90129 :
  (_i60_at_ex == 1 ? 90130 :
  (gc_age_err_tpl(_i60_sb_ag, lt, rt, ns, 39636172800) == 1 ? 90131 :
    (p7 >= 0 ? p7 + 2 : p7 - 2))))) in
  let _f1 = ext2_flags < 0 ? ext2_flags : (ext2_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90131) ? p8 : (let _i61_dk_ag = _f1 >= 576460752303423488 ? 1 : 0 in
  let _i61_k1 = _i61_dk_ag == 1 ? _f1 - 576460752303423488 : _f1 in
  let _i61_sg_ex = _i61_k1 >= 288230376151711744 ? 1 : 0 in
  let _i61_k2 = _i61_sg_ex == 1 ? _i61_k1 - 288230376151711744 : _i61_k1 in
  let _i61_mr_rj = _i61_k2 >= 144115188075855872 ? 1 : 0 in
  let _i61_k3 = _i61_mr_rj == 1 ? _i61_k2 - 144115188075855872 : _i61_k2 in
  let _i61_cl_dr = _i61_k3 >= 72057594037927936 ? 1 : 0 in
  _i61_cl_dr == 1 ? 90132 :
  (_i61_mr_rj == 1 ? 90133 :
  (_i61_sg_ex == 1 ? 90134 :
  (gc_age_err_tpl(_i61_dk_ag, lt, rt, ns, 79272345600) == 1 ? 90135 :
    (p8 >= 0 ? p8 + 1 : p8 - 1))))) in
  ext2_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90135) ? p9 : (let _i39_ep_ag = ext2_flags >= 4611686018427387904 ? 1 : 0 in
  let _i39_j1 = _i39_ep_ag == 1 ? ext2_flags - 4611686018427387904 : ext2_flags in
  let _i39_va_rj = _i39_j1 >= 2305843009213693952 ? 1 : 0 in
  let _i39_j2 = _i39_va_rj == 1 ? _i39_j1 - 2305843009213693952 : _i39_j1 in
  let _i39_cs_dn = _i39_j2 >= 1152921504606846976 ? 1 : 0 in
  _i39_cs_dn == 1 ? 90136 :
  (_i39_va_rj == 1 ? 90137 :
  (gc_age_err_tpl(_i39_ep_ag, lt, rt, ns, 158544691200) == 1 ? 90138 :
  (gc_skew_err_tpl(_i39_ep_ag, lt, rt, 86400) == 1 ? 90139 :
    p9))));

fn gc52_prev_core_v52(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let _f_base = ext3_flags < 0 ? ext3_flags : (ext3_flags & 16777215) in
  let p0 = (let _p2_1__f_base = _f_base < 0 ? _f_base : (_f_base & 9223372036837998607) in
  let _p2_1_p0 = (let _p2_1__i17_prev = gc36_prev_core_v36(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags) in
  _p2_1__f_base <= 0 || (_p2_1__i17_prev >= 90001 && _p2_1__i17_prev <= 90139) ? _p2_1__i17_prev : gc_r6_wrap4(_p2_1__i17_prev, lt, rt, ns, _p2_1__f_base, 1, 317089382400, 43200, 90140)) in
  let _p2_1__f4 = _f_base < 0 ? _f_base : (_f_base & 9223372036837998847) in
  let _p2_1_p1 = _p2_1__f4 < 16 || (_p2_1_p0 >= 90001 && _p2_1_p0 <= 90143) ? _p2_1_p0 : gc_r6_wrap4_a(_p2_1_p0, lt, rt, ns, _p2_1__f4, 16, 634178764800, 90144) in
  let _p2_1__f3 = _f_base < 0 ? _f_base : (_f_base & 9223372036838002687) in
  let _p2_1_p2 = _p2_1__f3 < 256 || (_p2_1_p1 >= 90001 && _p2_1_p1 <= 90147) ? _p2_1_p1 : gc_r6_wrap4_a(_p2_1_p1, lt, rt, ns, _p2_1__f3, 256, 1268357529600, 90148) in
  let _p2_1__f2 = _f_base < 0 ? _f_base : (_f_base & 9223372036838064127) in
  let _p2_1_p3 = _p2_1__f2 < 4096 || (_p2_1_p2 >= 90001 && _p2_1_p2 <= 90147) ? _p2_1_p2 :
  (_p2_1_p2 >= 90148 && _p2_1_p2 <= 90151 ? _p2_1_p2 : gc_r6_wrap4_a(_p2_1_p2, lt, rt, ns, _p2_1__f2, 4096, 2536715059200, 90152)) in
  let _p2_1__f1 = _f_base < 0 ? _f_base : (_f_base & 9223372036839047167) in
  let _p2_1_p4 = _p2_1__f1 < 65536 || (_p2_1_p3 >= 90001 && _p2_1_p3 <= 90155) ? _p2_1_p3 :
  gc_r6_wrap4_a(_p2_1_p3, lt, rt, ns, _p2_1__f1, 65536, 5073430118400, 90156) in
  _f_base < 1048576 || (_p2_1_p4 >= 90001 && _p2_1_p4 <= 90159) ? _p2_1_p4 :
  gc_r6_wrap4_a(_p2_1_p4, lt, rt, ns, _f_base, 1048576, 10146860236800, 90160)) in
  let _f9 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90163) ? p0 :
  gc_r6_wrap4_a(p0, lt, rt, ns, _f9, 16777216, 20293720473600, 90164) in
  let _f8 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90167) ? p1 :
  gc_r6_wrap4_a(p1, lt, rt, ns, _f8, 268435456, 40587440947200, 90168) in
  let _f7 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90171) ? p2 :
  gc_r6_wrap4_a(p2, lt, rt, ns, _f7, 4294967296, 81174881894400, 90172) in
  let _f6 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90175) ? p3 :
  gc_r6_wrap4_a(p3, lt, rt, ns, _f6, 68719476736, 162349763788800, 90176) in
  let _f5 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90179) ? p4 :
  gc_r6_wrap4_a(p4, lt, rt, ns, _f5, 1099511627776, 324699527577600, 90180) in
  let _f4 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90183) ? p5 :
  gc_r6_wrap4_a(p5, lt, rt, ns, _f4, 17592186044416, 649399055155200, 90184) in
  let _f3 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90187) ? p6 :
  gc_r6_wrap4_a(p6, lt, rt, ns, _f3, 281474976710656, 1298798110310400, 90188) in
  let _f2 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90191) ? p7 :
  gc_r6_wrap4_a(p7, lt, rt, ns, _f2, 4503599627370496, 2597596220620800, 90192) in
  let _f1 = ext3_flags < 0 ? ext3_flags : (ext3_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90195) ? p8 :
  gc_r6_wrap4_a(p8, lt, rt, ns, _f1, 72057594037927936, 5195192441241600, 90196) in
  ext3_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90199) ? p9 :
  (let _i32_mr_ag = ext3_flags >= 4611686018427387904 ? 1 : 0 in
  let _i32_g1 = _i32_mr_ag == 1 ? ext3_flags - 4611686018427387904 : ext3_flags in
  let _i32_qc_ex = _i32_g1 >= 2305843009213693952 ? 1 : 0 in
  let _i32_g2 = _i32_qc_ex == 1 ? _i32_g1 - 2305843009213693952 : _i32_g1 in
  let _i32_as_rv = _i32_g2 >= 1152921504606846976 ? 1 : 0 in
  _i32_as_rv == 1 ? 90200 :
  (_i32_qc_ex == 1 ? 90201 :
  (gc_age_err_tpl(_i32_mr_ag, lt, rt, ns, 10390384882483200) == 1 ? 90202 :
    p9)));

fn gc68_prev_core_v68(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let _f_base = ext4_flags < 0 ? ext4_flags : (ext4_flags & 16777215) in
  let p0 = (let _p2_4__f_base = _f_base < 0 ? _f_base : (_f_base & 9223372036837998607) in
  let _p2_4_p0 = (let _p2_4__i18_prev = gc52_prev_core_v52(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags) in
  _p2_4__f_base <= 0 || (_p2_4__i18_prev >= 90001 && _p2_4__i18_prev <= 90202) ? _p2_4__i18_prev :
  gc_r6_wrap4(_p2_4__i18_prev, lt, rt, ns, _p2_4__f_base, 1, 20780769764966400, 86400, 90203)) in
  let _p2_4__f4 = _f_base < 0 ? _f_base : (_f_base & 9223372036837998847) in
  let _p2_4_p1 = _p2_4__f4 < 16 || (_p2_4_p0 >= 90001 && _p2_4_p0 <= 90206) ? _p2_4_p0 :
  gc_r6_wrap4(_p2_4_p0, lt, rt, ns, _p2_4__f4, 16, 41561539529932800, 172800, 90207) in
  let _p2_4__f3 = _f_base < 0 ? _f_base : (_f_base & 9223372036838002687) in
  let _p2_4_p2 = _p2_4__f3 < 256 || (_p2_4_p1 >= 90001 && _p2_4_p1 <= 90210) ? _p2_4_p1 :
  gc_r6_wrap4(_p2_4_p1, lt, rt, ns, _p2_4__f3, 256, 83123079059865600, 345600, 90211) in
  let _p2_4__f2 = _f_base < 0 ? _f_base : (_f_base & 9223372036838064127) in
  let _p2_4_p3 = _p2_4__f2 < 4096 || (_p2_4_p2 >= 90001 && _p2_4_p2 <= 90214) ? _p2_4_p2 :
  gc_r6_wrap4(_p2_4_p2, lt, rt, ns, _p2_4__f2, 4096, 166246158119731200, 691200, 90215) in
  let _p2_4__f1 = _f_base < 0 ? _f_base : (_f_base & 9223372036839047167) in
  let _p2_4_p4 = _p2_4__f1 < 65536 || (_p2_4_p3 >= 90001 && _p2_4_p3 <= 90218) ? _p2_4_p3 :
  gc_r6_wrap4(_p2_4_p3, lt, rt, ns, _p2_4__f1, 65536, 332492316239462400, 1382400, 90219) in
  _f_base < 1048576 || (_p2_4_p4 >= 90001 && _p2_4_p4 <= 90222) ? _p2_4_p4 :
  gc_r6_wrap4(_p2_4_p4, lt, rt, ns, _f_base, 1048576, 664984632478924800, 2764800, 90223)) in
  let _f9 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90226) ? p0 :
  gc_r6_wrap4(p0, lt, rt, ns, _f9, 16777216, 1329969264957849600, 5529600, 90227) in
  let _f8 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90230) ? p1 :
  gc_r6_wrap4(p1, lt, rt, ns, _f8, 268435456, 2659938529915699200, 11059200, 90231) in
  let _f7 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90234) ? p2 :
  gc_r6_wrap4(p2, lt, rt, ns, _f7, 4294967296, 5319877059831398400, 22118400, 90235) in
  let _f6 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90238) ? p3 :
  gc_r6_wrap4(p3, lt, rt, ns, _f6, 68719476736, 6319877059831398400, 44236800, 90239) in
  let _f5 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90242) ? p4 :
  gc_r6_wrap4(p4, lt, rt, ns, _f5, 1099511627776, 7319877059831398400, 88473600, 90243) in
  let _f4 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90246) ? p5 :
  gc_r6_wrap4(p5, lt, rt, ns, _f4, 17592186044416, 8319877059831398400, 176947200, 90247) in
  let _f3 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90250) ? p6 :
  gc_r6_wrap4(p6, lt, rt, ns, _f3, 281474976710656, 8819877059831398400, 353894400, 90251) in
  let _f2 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90254) ? p7 :
  gc_r6_wrap4(p7, lt, rt, ns, _f2, 4503599627370496, 9019877059831398400, 707788800, 90255) in
  let _f1 = ext4_flags < 0 ? ext4_flags : (ext4_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90258) ? p8 :
  gc_r6_wrap4(p8, lt, rt, ns, _f1, 72057594037927936, 9119877059831398400, 1415577600, 90259) in
  ext4_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90262) ? p9 :
  (let _i33_ta68_ag = ext4_flags >= 4611686018427387904 ? 1 : 0 in
  let _i33_h1 = _i33_ta68_ag == 1 ? ext4_flags - 4611686018427387904 : ext4_flags in
  let _i33_fs_ex = _i33_h1 >= 2305843009213693952 ? 1 : 0 in
  let _i33_h2 = _i33_fs_ex == 1 ? _i33_h1 - 2305843009213693952 : _i33_h1 in
  let _i33_te_dn = _i33_h2 >= 1152921504606846976 ? 1 : 0 in
  _i33_te_dn == 1 ? 90263 :
  (_i33_fs_ex == 1 ? 90264 :
  (gc_age_err_tpl(_i33_ta68_ag, lt, rt, ns, 9199877059831398400) == 1 ? 90265 :
    p9)));

fn gc84_prev_core_v84(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let _f_base = ext5_flags < 0 ? ext5_flags : (ext5_flags & 16777215) in
  let p0 = (let _p2_0__f_base = _f_base < 0 ? _f_base : (_f_base & 9223372036837998607) in
  let _p2_0_p0 = (let _p2_0__i19_prev = gc68_prev_core_v68(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags) in
  _p2_0__f_base <= 0 || (_p2_0__i19_prev >= 90001 && _p2_0__i19_prev <= 90265) ? _p2_0__i19_prev :
  gc_r6_wrap4(_p2_0__i19_prev, lt, rt, ns, _p2_0__f_base, 1, 1000000, 3600, 90266)) in
  let _p2_0__f4 = _f_base < 0 ? _f_base : (_f_base & 9223372036837998847) in
  let _p2_0_p1 = _p2_0__f4 < 16 || (_p2_0_p0 >= 90001 && _p2_0_p0 <= 90269) ? _p2_0_p0 :
  gc_r6_wrap4(_p2_0_p0, lt, rt, ns, _p2_0__f4, 16, 2000000, 7200, 90270) in
  let _p2_0__f3 = _f_base < 0 ? _f_base : (_f_base & 9223372036838002687) in
  let _p2_0_p2 = _p2_0__f3 < 256 || (_p2_0_p1 >= 90001 && _p2_0_p1 <= 90273) ? _p2_0_p1 :
  gc_r6_wrap4(_p2_0_p1, lt, rt, ns, _p2_0__f3, 256, 4000000, 14400, 90274) in
  let _p2_0__f2 = _f_base < 0 ? _f_base : (_f_base & 9223372036838064127) in
  let _p2_0_p3 = _p2_0__f2 < 4096 || (_p2_0_p2 >= 90001 && _p2_0_p2 <= 90277) ? _p2_0_p2 :
  gc_r6_wrap4(_p2_0_p2, lt, rt, ns, _p2_0__f2, 4096, 8000000, 28800, 90278) in
  let _p2_0__f1 = _f_base < 0 ? _f_base : (_f_base & 9223372036839047167) in
  let _p2_0_p4 = _p2_0__f1 < 65536 || (_p2_0_p3 >= 90001 && _p2_0_p3 <= 90281) ? _p2_0_p3 :
  gc_r6_wrap4(_p2_0_p3, lt, rt, ns, _p2_0__f1, 65536, 16000000, 57600, 90282) in
  _f_base < 1048576 || (_p2_0_p4 >= 90001 && _p2_0_p4 <= 90285) ? _p2_0_p4 :
  gc_r6_wrap4(_p2_0_p4, lt, rt, ns, _f_base, 1048576, 32000000, 115200, 90286)) in
  let _f9 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90289) ? p0 :
  gc_r6_wrap4(p0, lt, rt, ns, _f9, 16777216, 64000000, 230400, 90290) in
  let _f8 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90293) ? p1 :
  gc_r6_wrap4(p1, lt, rt, ns, _f8, 268435456, 128000000, 460800, 90294) in
  let _f7 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90297) ? p2 :
  gc_r6_wrap4(p2, lt, rt, ns, _f7, 4294967296, 256000000, 921600, 90298) in
  let _f6 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90301) ? p3 :
  gc_r6_wrap4(p3, lt, rt, ns, _f6, 68719476736, 512000000, 1843200, 90302) in
  let _f5 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90305) ? p4 :
  gc_r6_wrap4(p4, lt, rt, ns, _f5, 1099511627776, 1024000000, 3686400, 90306) in
  let _f4 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90309) ? p5 :
  gc_r6_wrap4(p5, lt, rt, ns, _f4, 17592186044416, 2048000000, 7372800, 90310) in
  let _f3 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90313) ? p6 :
  gc_r6_wrap4(p6, lt, rt, ns, _f3, 281474976710656, 4096000000, 14745600, 90314) in
  let _f2 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90317) ? p7 :
  gc_r6_wrap4(p7, lt, rt, ns, _f2, 4503599627370496, 8192000000, 29491200, 90318) in
  let _f1 = ext5_flags < 0 ? ext5_flags : (ext5_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90321) ? p8 :
  gc_r6_wrap4(p8, lt, rt, ns, _f1, 72057594037927936, 16384000000, 58982400, 90322) in
  ext5_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90325) ? p9 :
  (let _i37_e5_fn_ag = ext5_flags >= 4611686018427387904 ? 1 : 0 in
  let _i37_h1 = _i37_e5_fn_ag == 1 ? ext5_flags - 4611686018427387904 : ext5_flags in
  let _i37_e5_cr_ex = _i37_h1 >= 2305843009213693952 ? 1 : 0 in
  let _i37_h2 = _i37_e5_cr_ex == 1 ? _i37_h1 - 2305843009213693952 : _i37_h1 in
  let _i37_e5_fn_dn = _i37_h2 >= 1152921504606846976 ? 1 : 0 in
  _i37_e5_fn_dn == 1 ? 90326 :
  (_i37_e5_cr_ex == 1 ? 90327 :
  (gc_age_err_tpl(_i37_e5_fn_ag, lt, rt, ns, 32768000000) == 1 ? 90328 :
    p9)));

fn gc100_prev_core_v100(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let _f_base = ext6_flags < 0 ? ext6_flags : (ext6_flags & 16777215) in
  let p0 = (let _p2_5__f_base = _f_base < 0 ? _f_base : (_f_base & 9223372036837998607) in
  let _p2_5_p0 = (let _p2_5__i20_prev = gc84_prev_core_v84(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags) in
  _p2_5__f_base < 1 || (_p2_5__i20_prev >= 90001 && _p2_5__i20_prev <= 90328) ? _p2_5__i20_prev :
  gc_r6_wrap4(_p2_5__i20_prev, lt, rt, ns, _p2_5__f_base, 1, 65536000000, 117964800, 90329)) in
  let _p2_5__f4 = _f_base < 0 ? _f_base : (_f_base & 9223372036837998847) in
  let _p2_5_p1 = _p2_5__f4 < 16 || (_p2_5_p0 >= 90001 && _p2_5_p0 <= 90332) ? _p2_5_p0 :
  gc_r6_wrap4(_p2_5_p0, lt, rt, ns, _p2_5__f4, 16, 131072000000, 235929600, 90333) in
  let _p2_5__f3 = _f_base < 0 ? _f_base : (_f_base & 9223372036838002687) in
  let _p2_5_p2 = _p2_5__f3 < 256 || (_p2_5_p1 >= 90001 && _p2_5_p1 <= 90336) ? _p2_5_p1 :
  gc_r6_wrap4(_p2_5_p1, lt, rt, ns, _p2_5__f3, 256, 262144000000, 471859200, 90337) in
  let _p2_5__f2 = _f_base < 0 ? _f_base : (_f_base & 9223372036838064127) in
  let _p2_5_p3 = _p2_5__f2 < 4096 || (_p2_5_p2 >= 90001 && _p2_5_p2 <= 90340) ? _p2_5_p2 :
  gc_r6_wrap4(_p2_5_p2, lt, rt, ns, _p2_5__f2, 4096, 524288000000, 943718400, 90341) in
  let _p2_5__f1 = _f_base < 0 ? _f_base : (_f_base & 9223372036839047167) in
  let _p2_5_p4 = _p2_5__f1 < 65536 || (_p2_5_p3 >= 90001 && _p2_5_p3 <= 90344) ? _p2_5_p3 :
  gc_r6_wrap4(_p2_5_p3, lt, rt, ns, _p2_5__f1, 65536, 1048576000000, 1887436800, 90345) in
  _f_base < 1048576 || (_p2_5_p4 >= 90001 && _p2_5_p4 <= 90348) ? _p2_5_p4 :
  gc_r6_wrap4(_p2_5_p4, lt, rt, ns, _f_base, 1048576, 2097152000000, 3774873600, 90349)) in
  let _f9 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90352) ? p0 :
  gc_r6_wrap4(p0, lt, rt, ns, _f9, 16777216, 2097152000000, 3774873600, 90353) in
  let _f8 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90356) ? p1 :
  gc_r6_wrap4(p1, lt, rt, ns, _f8, 268435456, 2097152000000, 3774873600, 90357) in
  let _f7 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90360) ? p2 :
  gc_r6_wrap4(p2, lt, rt, ns, _f7, 4294967296, 2097152000000, 3774873600, 90361) in
  let _f6 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90364) ? p3 :
  gc_r6_wrap4(p3, lt, rt, ns, _f6, 68719476736, 2097152000000, 3774873600, 90365) in
  let _f5 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90368) ? p4 :
  gc_r6_wrap4(p4, lt, rt, ns, _f5, 1099511627776, 2097152000000, 3774873600, 90369) in
  let _f4 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90372) ? p5 :
  gc_r6_wrap4(p5, lt, rt, ns, _f4, 17592186044416, 2097152000000, 3774873600, 90373) in
  let _f3 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90376) ? p6 :
  gc_r6_wrap4(p6, lt, rt, ns, _f3, 281474976710656, 2097152000000, 3774873600, 90377) in
  let _f2 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90380) ? p7 :
  gc_r6_wrap4(p7, lt, rt, ns, _f2, 4503599627370496, 2097152000000, 3774873600, 90381) in
  let _f1 = ext6_flags < 0 ? ext6_flags : (ext6_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90384) ? p8 :
  gc_r6_wrap4(p8, lt, rt, ns, _f1, 72057594037927936, 2097152000000, 3774873600, 90385) in
  ext6_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90388) ? p9 :
  (let _i36_e6_jb_sk = ext6_flags >= 4611686018427387904 ? 1 : 0 in
  let _i36_h1 = _i36_e6_jb_sk == 1 ? ext6_flags - 4611686018427387904 : ext6_flags in
  let _i36_e6_jb_ex = _i36_h1 >= 2305843009213693952 ? 1 : 0 in
  let _i36_h2 = _i36_e6_jb_ex == 1 ? _i36_h1 - 2305843009213693952 : _i36_h1 in
  let _i36_e6_jb_dn = _i36_h2 >= 1152921504606846976 ? 1 : 0 in
  _i36_e6_jb_dn == 1 ? 90389 :
  (_i36_e6_jb_ex == 1 ? 90390 :
  (gc_skew_err_tpl(_i36_e6_jb_sk, lt, rt, 3774873600) == 1 ? 90391 :
    p9)));

fn gc116_prev_core_v116(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let _f_base = ext7_flags < 0 ? ext7_flags : (ext7_flags & 16777215) in
  let p0 = (let _p2_2__f_base = _f_base < 0 ? _f_base : (_f_base & 9223372036837998607) in
  let _p2_2_p0 = (let _p2_2__i21_prev = gc100_prev_core_v100(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags) in
  _p2_2__f_base < 1 || (_p2_2__i21_prev >= 90001 && _p2_2__i21_prev <= 90391) ? _p2_2__i21_prev :
  gc_r6_wrap4(_p2_2__i21_prev, lt, rt, ns, _p2_2__f_base, 1, 2097152000000, 3774873600, 90392)) in
  let _p2_2__f4 = _f_base < 0 ? _f_base : (_f_base & 9223372036837998847) in
  let _p2_2_p1 = _p2_2__f4 < 16 || (_p2_2_p0 >= 90001 && _p2_2_p0 <= 90395) ? _p2_2_p0 :
  gc_r6_wrap4(_p2_2_p0, lt, rt, ns, _p2_2__f4, 16, 60000, 3774873600, 90396) in
  let _p2_2__f3 = _f_base < 0 ? _f_base : (_f_base & 9223372036838002687) in
  let _p2_2_p2 = _p2_2__f3 < 256 || (_p2_2_p1 >= 90001 && _p2_2_p1 <= 90399) ? _p2_2_p1 :
  gc_r6_wrap4(_p2_2_p1, lt, rt, ns, _p2_2__f3, 256, 60000, 3774873600, 90400) in
  let _p2_2__f2 = _f_base < 0 ? _f_base : (_f_base & 9223372036838064127) in
  let _p2_2_p3 = _p2_2__f2 < 4096 || (_p2_2_p2 >= 90001 && _p2_2_p2 <= 90403) ? _p2_2_p2 :
  gc_r6_wrap4(_p2_2_p2, lt, rt, ns, _p2_2__f2, 4096, 60000, 3774873600, 90404) in
  let _p2_2__f1 = _f_base < 0 ? _f_base : (_f_base & 9223372036839047167) in
  let _p2_2_p4 = _p2_2__f1 < 65536 || (_p2_2_p3 >= 90001 && _p2_2_p3 <= 90407) ? _p2_2_p3 :
  gc_r6_wrap4(_p2_2_p3, lt, rt, ns, _p2_2__f1, 65536, 60000, 3774873600, 90408) in
  _f_base < 1048576 || (_p2_2_p4 >= 90001 && _p2_2_p4 <= 90411) ? _p2_2_p4 :
  gc_r6_wrap4(_p2_2_p4, lt, rt, ns, _f_base, 1048576, 60000, 3774873600, 90412)) in
  let _f9 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90415) ? p0 :
  gc_r6_wrap4(p0, lt, rt, ns, _f9, 16777216, 60000, 3774873600, 90416) in
  let _f8 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90419) ? p1 :
  gc_r6_wrap4(p1, lt, rt, ns, _f8, 268435456, 60000, 3774873600, 90420) in
  let _f7 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90423) ? p2 :
  gc_r6_wrap4(p2, lt, rt, ns, _f7, 4294967296, 60000, 3774873600, 90424) in
  let _f6 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90427) ? p3 :
  gc_r6_wrap4(p3, lt, rt, ns, _f6, 68719476736, 60000, 3774873600, 90428) in
  let _f5 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90431) ? p4 :
  gc_r6_wrap4(p4, lt, rt, ns, _f5, 1099511627776, 60000, 3774873600, 90432) in
  let _f4 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90435) ? p5 :
  gc_r6_wrap4(p5, lt, rt, ns, _f4, 17592186044416, 60000, 3774873600, 90436) in
  let _f3 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90439) ? p6 :
  gc_r6_wrap4(p6, lt, rt, ns, _f3, 281474976710656, 60000, 3774873600, 90440) in
  let _f2 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90443) ? p7 :
  gc_r6_wrap4(p7, lt, rt, ns, _f2, 4503599627370496, 60000, 3774873600, 90444) in
  let _f1 = ext7_flags < 0 ? ext7_flags : (ext7_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90447) ? p8 :
  gc_r6_wrap4(p8, lt, rt, ns, _f1, 72057594037927936, 60000, 3774873600, 90448) in
  ext7_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90451) ? p9 :
  (let _i34_e7_fn_ag = ext7_flags >= 4611686018427387904 ? 1 : 0 in
  let _i34_h1 = _i34_e7_fn_ag == 1 ? ext7_flags - 4611686018427387904 : ext7_flags in
  let _i34_e7_fn_ex = _i34_h1 >= 2305843009213693952 ? 1 : 0 in
  let _i34_h2 = _i34_e7_fn_ex == 1 ? _i34_h1 - 2305843009213693952 : _i34_h1 in
  let _i34_e7_fn_dn = _i34_h2 >= 1152921504606846976 ? 1 : 0 in
  _i34_e7_fn_dn == 1 ? 90452 :
  (_i34_e7_fn_ex == 1 ? 90453 :
  (gc_age_err_tpl(_i34_e7_fn_ag, lt, rt, ns, 60000) == 1 ? 90454 :
    p9)));

fn gc132_prev_core_v132(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let _f_base = ext8_flags < 0 ? ext8_flags : (ext8_flags & 16777215) in
  let p0 = (let _p2_3__f_base = _f_base < 0 ? _f_base : (_f_base & 9223372036837998607) in
  let _p2_3_p0 = (let _p2_3__i22_prev = gc116_prev_core_v116(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags) in
  _p2_3__f_base < 1 || (_p2_3__i22_prev >= 90001 && _p2_3__i22_prev <= 90454) ? _p2_3__i22_prev :
  gc_r6_wrap4(_p2_3__i22_prev, lt, rt, ns, _p2_3__f_base, 1, 60000, 3774873600, 90455)) in
  let _p2_3__f4 = _f_base < 0 ? _f_base : (_f_base & 9223372036837998847) in
  let _p2_3_p1 = _p2_3__f4 < 16 || (_p2_3_p0 >= 90001 && _p2_3_p0 <= 90458) ? _p2_3_p0 :
  gc_r6_wrap4(_p2_3_p0, lt, rt, ns, _p2_3__f4, 16, 60000, 3774873600, 90459) in
  let _p2_3__f3 = _f_base < 0 ? _f_base : (_f_base & 9223372036838002687) in
  let _p2_3_p2 = _p2_3__f3 < 256 || (_p2_3_p1 >= 90001 && _p2_3_p1 <= 90462) ? _p2_3_p1 :
  gc_r6_wrap4(_p2_3_p1, lt, rt, ns, _p2_3__f3, 256, 60000, 3774873600, 90463) in
  let _p2_3__f2 = _f_base < 0 ? _f_base : (_f_base & 9223372036838064127) in
  let _p2_3_p3 = _p2_3__f2 < 4096 || (_p2_3_p2 >= 90001 && _p2_3_p2 <= 90466) ? _p2_3_p2 :
  gc_r6_wrap4(_p2_3_p2, lt, rt, ns, _p2_3__f2, 4096, 60000, 3774873600, 90467) in
  let _p2_3__f1 = _f_base < 0 ? _f_base : (_f_base & 9223372036839047167) in
  let _p2_3_p4 = _p2_3__f1 < 65536 || (_p2_3_p3 >= 90001 && _p2_3_p3 <= 90470) ? _p2_3_p3 :
  gc_r6_wrap4(_p2_3_p3, lt, rt, ns, _p2_3__f1, 65536, 60000, 3774873600, 90471) in
  _f_base < 1048576 || (_p2_3_p4 >= 90001 && _p2_3_p4 <= 90474) ? _p2_3_p4 :
  gc_r6_wrap4(_p2_3_p4, lt, rt, ns, _f_base, 1048576, 60000, 3774873600, 90475)) in
  let _f9 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 268435455) in
  let p1 = _f9 < 16777216 || (p0 >= 90001 && p0 <= 90478) ? p0 :
  gc_r6_wrap4(p0, lt, rt, ns, _f9, 16777216, 60000, 3774873600, 90479) in
  let _f8 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 4294967295) in
  let p2 = _f8 < 268435456 || (p1 >= 90001 && p1 <= 90482) ? p1 :
  gc_r6_wrap4(p1, lt, rt, ns, _f8, 268435456, 60000, 3774873600, 90483) in
  let _f7 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 68719476735) in
  let p3 = _f7 < 4294967296 || (p2 >= 90001 && p2 <= 90486) ? p2 :
  gc_r6_wrap4(p2, lt, rt, ns, _f7, 4294967296, 60000, 3774873600, 90487) in
  let _f6 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 1099511627775) in
  let p4 = _f6 < 68719476736 || (p3 >= 90001 && p3 <= 90490) ? p3 :
  gc_r6_wrap4(p3, lt, rt, ns, _f6, 68719476736, 60000, 3774873600, 90491) in
  let _f5 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 17592186044415) in
  let p5 = _f5 < 1099511627776 || (p4 >= 90001 && p4 <= 90494) ? p4 :
  gc_r6_wrap4(p4, lt, rt, ns, _f5, 1099511627776, 60000, 3774873600, 90495) in
  let _f4 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 281474976710655) in
  let p6 = _f4 < 17592186044416 || (p5 >= 90001 && p5 <= 90498) ? p5 :
  gc_r6_wrap4(p5, lt, rt, ns, _f4, 17592186044416, 60000, 3774873600, 90499) in
  let _f3 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 4503599627370495) in
  let p7 = _f3 < 281474976710656 || (p6 >= 90001 && p6 <= 90502) ? p6 :
  gc_r6_wrap4(p6, lt, rt, ns, _f3, 281474976710656, 60000, 3774873600, 90503) in
  let _f2 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 72057594037927935) in
  let p8 = _f2 < 4503599627370496 || (p7 >= 90001 && p7 <= 90506) ? p7 :
  gc_r6_wrap4(p7, lt, rt, ns, _f2, 4503599627370496, 60000, 3774873600, 90507) in
  let _f1 = ext8_flags < 0 ? ext8_flags : (ext8_flags & 1152921504606846975) in
  let p9 = _f1 < 72057594037927936 || (p8 >= 90001 && p8 <= 90510) ? p8 :
  gc_r6_wrap4(p8, lt, rt, ns, _f1, 72057594037927936, 60000, 3774873600, 90511) in
  ext8_flags < 1152921504606846976 || (p9 >= 90001 && p9 <= 90514) ? p9 :
  (let _i35_e8_fn_ag = ext8_flags >= 4611686018427387904 ? 1 : 0 in
  let _i35_h1 = _i35_e8_fn_ag == 1 ? ext8_flags - 4611686018427387904 : ext8_flags in
  let _i35_e8_fn_ex = _i35_h1 >= 2305843009213693952 ? 1 : 0 in
  let _i35_h2 = _i35_e8_fn_ex == 1 ? _i35_h1 - 2305843009213693952 : _i35_h1 in
  let _i35_e8_fn_dn = _i35_h2 >= 1152921504606846976 ? 1 : 0 in
  _i35_e8_fn_dn == 1 ? 90515 :
  (_i35_e8_fn_ex == 1 ? 90516 :
  (gc_age_err_tpl(_i35_e8_fn_ag, lt, rt, ns, 60000) == 1 ? 90517 :
    p9)));

// GC-RELEASE-V135 (ext9_flags bits 8..11, codes 90526..90529; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 8 (256): ext9_feed_gate_denied (e9_fd_dn) -> 90526
//   bit 9 (512): ext9_feed_gate_expired (e9_fd_ex) -> 90527
//   bit 10 (1024): gc135_v135_feed_gate_age_err (e9_fd_ag) -> 90528 (ns - max(lt, rt) > 60000)
//   bit 11 (2048): gc135_v135_feed_gate_skew_err (e9_fd_sk) -> 90529 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V136 (ext9_flags bits 12..15, codes 90530..90533; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 12 (4096): ext9_reel_gate_denied (e9_rl_dn) -> 90530
//   bit 13 (8192): ext9_reel_gate_expired (e9_rl_ex) -> 90531
//   bit 14 (16384): gc136_v136_reel_gate_age_err (e9_rl_ag) -> 90532 (ns - max(lt, rt) > 60000)
//   bit 15 (32768): gc136_v136_reel_gate_skew_err (e9_rl_sk) -> 90533 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V137 (ext9_flags bits 16..19, codes 90534..90537; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 16 (65536): ext9_cons_gate_denied (e9_cn_dn) -> 90534
//   bit 17 (131072): ext9_cons_gate_expired (e9_cn_ex) -> 90535
//   bit 18 (262144): gc137_v137_cons_gate_age_err (e9_cn_ag) -> 90536 (ns - max(lt, rt) > 60000)
//   bit 19 (524288): gc137_v137_cons_gate_skew_err (e9_cn_sk) -> 90537 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V138 (ext9_flags bits 20..23, codes 90538..90541; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 20 (1048576): ext9_repg_gate_denied (e9_rp_dn) -> 90538
//   bit 21 (2097152): ext9_repg_gate_expired (e9_rp_ex) -> 90539
//   bit 22 (4194304): gc138_v138_repg_gate_age_err (e9_rp_ag) -> 90540 (ns - max(lt, rt) > 60000)
//   bit 23 (8388608): gc138_v138_repg_gate_skew_err (e9_rp_sk) -> 90541 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V139 (ext9_flags bits 24..27, codes 90542..90545; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 24 (16777216): ext9_rprt_gate_denied (e9_rt_dn) -> 90542
//   bit 25 (33554432): ext9_rprt_gate_expired (e9_rt_ex) -> 90543
//   bit 26 (67108864): gc139_v139_rprt_gate_age_err (e9_rt_ag) -> 90544 (ns - max(lt, rt) > 60000)
//   bit 27 (134217728): gc139_v139_rprt_gate_skew_err (e9_rt_sk) -> 90545 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V140 (ext9_flags bits 28..31, codes 90546..90549; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 28 (268435456): ext9_rprv_gate_denied (e9_rv_dn) -> 90546
//   bit 29 (536870912): ext9_rprv_gate_expired (e9_rv_ex) -> 90547
//   bit 30 (1073741824): gc140_v140_rprv_gate_age_err (e9_rv_ag) -> 90548 (ns - max(lt, rt) > 60000)
//   bit 31 (2147483648): gc140_v140_rprv_gate_skew_err (e9_rv_sk) -> 90549 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V141 (ext9_flags bits 32..35, codes 90550..90553; sign bit 63 in ext3..ext9 STRICTLY untouched; inlined in gc26_unified_core_step, 510 fn <= 512)
//   bit 32 (4294967296): ext9_rpub_gate_denied (e9_pb_dn) -> 90550
//   bit 33 (8589934592): ext9_rpub_gate_expired (e9_pb_ex) -> 90551
//   bit 34 (17179869184): gc141_v141_rpub_gate_age_err (e9_pb_ag) -> 90552 (ns - max(lt, rt) > 60000)
//   bit 35 (34359738368): gc141_v141_rpub_gate_skew_err (e9_pb_sk) -> 90553 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V142 (ext9_flags bits 36..39, codes 90554..90557; sign bit 63 in ext3..ext9 STRICTLY untouched; inlined in gc26_unified_core_step, 510 fn <= 512)
//   bit 36 (68719476736): ext9_rrl_gate_denied (e9_rl_dn) -> 90554
//   bit 37 (137438953472): ext9_rrl_gate_expired (e9_rl_ex) -> 90555
//   bit 38 (274877906944): gc142_v142_rrl_gate_age_err (e9_rl_ag) -> 90556 (ns - max(lt, rt) > 60000)
//   bit 39 (549755813888): gc142_v142_rrl_gate_skew_err (e9_rl_sk) -> 90557 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V143 (ext9_flags bits 40..43, codes 90558..90561; sign bit 63 in ext3..ext9 STRICTLY untouched; inlined in gc26_unified_core_step, 510 fn <= 512)
//   bit 40 (1099511627776): ext9_rrt_gate_denied (e9_rr_dn) -> 90558
//   bit 41 (2199023255552): ext9_rrt_gate_expired (e9_rr_ex) -> 90559
//   bit 42 (4398046511104): gc143_v143_rrt_gate_age_err (e9_rr_ag) -> 90560 (ns - max(lt, rt) > 60000)
//   bit 43 (8796093022208): gc143_v143_rrt_gate_skew_err (e9_rr_sk) -> 90561 (abs(lt - rt) > 3774873600)

// GC-RELEASE-V144 (ext9_flags bits 44..47, codes 90562..90565; sign bit 63 in ext3..ext9 STRICTLY untouched; inlined in gc26_unified_core_step, 510 fn <= 512)
//   bit 44 (17592186044416): ext9_rsc_gate_denied (e9_sc_dn) -> 90562
//   bit 45 (35184372088832): ext9_rsc_gate_expired (e9_sc_ex) -> 90563
//   bit 46 (70368744177664): gc144_v144_rsc_gate_age_err (e9_sc_ag) -> 90564 (ns - max(lt, rt) > 60000)
//   bit 47 (140737488355328): gc144_v144_rsc_gate_skew_err (e9_sc_sk) -> 90565 (abs(lt - rt) > 3774873600)

fn gc148_prev_core_v148(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int, ext9_flags:int) -> int =
  let _f_base = ext9_flags < 0 ? ext9_flags : (ext9_flags & 15) in
  let p0 = (let _i23_prev = gc132_prev_core_v132(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, ext8_flags) in
  _f_base < 1 || (_i23_prev >= 90001 && _i23_prev <= 90517) ? _i23_prev :
  gc_r6_wrap4(_i23_prev, lt, rt, ns, _f_base, 1, 60000, 3774873600, 90518)) in
  let _f6 = ext9_flags < 0 ? ext9_flags : (ext9_flags & 255) in
  let p1 = _f6 < 16 || (p0 >= 90001 && p0 <= 90521) ? p0 :
  gc_r6_wrap4(p0, lt, rt, ns, _f6, 16, 60000, 3774873600, 90522) in
  let _f5 = ext9_flags < 0 ? ext9_flags : (ext9_flags & 4095) in
  let p2 = _f5 < 256 || (p1 >= 90001 && p1 <= 90525) ? p1 :
  gc_r6_wrap4(p1, lt, rt, ns, _f5, 256, 60000, 3774873600, 90526) in
  let _f4 = ext9_flags < 0 ? ext9_flags : (ext9_flags & 65535) in
  let p3 = _f4 < 4096 || (p2 >= 90001 && p2 <= 90529) ? p2 :
  gc_r6_wrap4(p2, lt, rt, ns, _f4, 4096, 60000, 3774873600, 90530) in
  let _f3 = ext9_flags < 0 ? ext9_flags : (ext9_flags & 1048575) in
  let p4 = _f3 < 65536 || (p3 >= 90001 && p3 <= 90533) ? p3 :
  gc_r6_wrap4(p3, lt, rt, ns, _f3, 65536, 60000, 3774873600, 90534) in
  let _f2 = ext9_flags < 0 ? ext9_flags : (ext9_flags & 16777215) in
  let p5 = _f2 < 1048576 || (p4 >= 90001 && p4 <= 90537) ? p4 :
  gc_r6_wrap4(p4, lt, rt, ns, _f2, 1048576, 60000, 3774873600, 90538) in
  let _f1 = ext9_flags < 0 ? ext9_flags : (ext9_flags & 268435455) in
  let p6 = _f1 < 16777216 || (p5 >= 90001 && p5 <= 90541) ? p5 :
  gc_r6_wrap4(p5, lt, rt, ns, _f1, 16777216, 60000, 3774873600, 90542) in
  let wts = lt >= rt ? lt : rt in
  let diff = lt >= rt ? lt - rt : rt - lt in
  let p140 = ext9_flags < 0 || (ext9_flags & 4026531840) == 0 || (p6 >= 90001 && p6 <= 90545) ? p6 :
    ((ext9_flags & 268435456) != 0 ? 90546 :
    ((ext9_flags & 536870912) != 0 ? 90547 :
    ((ext9_flags & 1073741824) != 0 && (ns - wts) > 60000 ? 90548 :
    ((ext9_flags & 2147483648) != 0 && diff > 3774873600 ? 90549 :
      p6)))) in
  let p141 = ext9_flags < 0 || (ext9_flags & 64424509440) == 0 || (p140 >= 90001 && p140 <= 90549) ? p140 :
    ((ext9_flags & 4294967296) != 0 ? 90550 :
    ((ext9_flags & 8589934592) != 0 ? 90551 :
    ((ext9_flags & 17179869184) != 0 && (ns - wts) > 60000 ? 90552 :
    ((ext9_flags & 34359738368) != 0 && diff > 3774873600 ? 90553 :
      p140)))) in
  let p142 = ext9_flags < 0 || (ext9_flags & 1030792151040) == 0 || (p141 >= 90001 && p141 <= 90553) ? p141 :
    ((ext9_flags & 68719476736) != 0 ? 90554 :
    ((ext9_flags & 137438953472) != 0 ? 90555 :
    ((ext9_flags & 274877906944) != 0 && (ns - wts) > 60000 ? 90556 :
    ((ext9_flags & 549755813888) != 0 && diff > 3774873600 ? 90557 :
      p141)))) in
  let p143 = ext9_flags < 0 || (ext9_flags & 16492674416640) == 0 || (p142 >= 90001 && p142 <= 90557) ? p142 :
    ((ext9_flags & 1099511627776) != 0 ? 90558 :
    ((ext9_flags & 2199023255552) != 0 ? 90559 :
    ((ext9_flags & 4398046511104) != 0 && (ns - wts) > 60000 ? 90560 :
    ((ext9_flags & 8796093022208) != 0 && diff > 3774873600 ? 90561 :
      p142)))) in
  let p144 = ext9_flags < 0 || (ext9_flags & 263882790666240) == 0 || (p143 >= 90001 && p143 <= 90561) ? p143 :
    ((ext9_flags & 17592186044416) != 0 ? 90562 :
    ((ext9_flags & 35184372088832) != 0 ? 90563 :
    ((ext9_flags & 70368744177664) != 0 && (ns - wts) > 60000 ? 90564 :
    ((ext9_flags & 140737488355328) != 0 && diff > 3774873600 ? 90565 :
      p143)))) in
  let p145 = ext9_flags < 0 || (ext9_flags & 4222124650659840) == 0 || (p144 >= 90001 && p144 <= 90565) ? p144 :
    ((ext9_flags & 281474976710656) != 0 ? 90566 :
    ((ext9_flags & 562949953421312) != 0 ? 90567 :
    ((ext9_flags & 1125899906842624) != 0 && (ns - wts) > 60000 ? 90568 :
    ((ext9_flags & 2251799813685248) != 0 && diff > 3774873600 ? 90569 :
      p144)))) in
  let p146 = ext9_flags < 0 || (ext9_flags & 67553994410557440) == 0 || (p145 >= 90001 && p145 <= 90569) ? p145 :
    ((ext9_flags & 4503599627370496) != 0 ? 90570 :
    ((ext9_flags & 9007199254740992) != 0 ? 90571 :
    ((ext9_flags & 18014398509481984) != 0 && (ns - wts) > 60000 ? 90572 :
    ((ext9_flags & 36028797018963968) != 0 && diff > 3774873600 ? 90573 :
      p145)))) in
  let p147 = ext9_flags < 0 || (ext9_flags & 1080863910568919040) == 0 || (p146 >= 90001 && p146 <= 90573) ? p146 :
    ((ext9_flags & 72057594037927936) != 0 ? 90574 :
    ((ext9_flags & 144115188075855872) != 0 ? 90575 :
    ((ext9_flags & 288230376151711744) != 0 && (ns - wts) > 60000 ? 90576 :
    ((ext9_flags & 576460752303423488) != 0 && diff > 3774873600 ? 90577 :
      p146)))) in
  ext9_flags < 1152921504606846976 || (p147 >= 90001 && p147 <= 90577) ? p147 :
  ((ext9_flags & 1152921504606846976) != 0 ? 90578 :
  ((ext9_flags & 2305843009213693952) != 0 ? 90579 :
  ((ext9_flags & 4611686018427387904) != 0 && (ns - wts) > 60000 ? 90580 :
    p147)));
fn gc163_prev_v163(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int, ext9_flags:int, ext10_flags:int) -> int =
  let l14 = ext10_flags < 0 ? ext10_flags : (ext10_flags & 8358680908399640575) in
  let h13 = l14 < 0 ? l14 : (l14 & 9007199254740991999) in
  let l13 = h13 < 0 ? h13 : (h13 & 9169328841326329855) in
  let h12 = l13 < 0 ? l13 : (l13 & 9209861237972664319) in
  let l12 = h12 < 0 ? h12 : (h12 & 9219994337134247935) in
  let h11 = l12 < 0 ? l12 : (l12 & 9222527611924643839) in
  let l11 = h11 < 0 ? h11 : (h11 & 9223160930622242815) in
  let h10 = l11 < 0 ? l11 : (l11 & 9223319260296642559) in
  let l10 = h10 < 0 ? h10 : (h10 & 9223358842715242495) in
  let h9 = l10 < 0 ? l10 : (l10 & 9223368738319892479) in
  let l9 = h9 < 0 ? h9 : (h9 & 9223371212221054975) in
  let h8 = l9 < 0 ? l9 : (l9 & 9223371830696345599) in
  let l8 = h8 < 0 ? h8 : (h8 & 9223371985315168255) in
  let h7 = l8 < 0 ? l8 : (l8 & 9223372023969873919) in
  let l7 = h7 < 0 ? h7 : (h7 & 9223372033633550335) in
  let h6 = l7 < 0 ? l7 : (l7 & 9223372036049469439) in
  let l6 = h6 < 0 ? h6 : (h6 & 9223372036653449215) in
  let x4_1 = l6 < 0 ? l6 : (l6 & 9223372036804444159) in
  let p148 = gc148_prev_core_v148(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, ext8_flags, ext9_flags) in
  let wts = lt >= rt ? lt : rt in
  let diff = lt >= rt ? lt - rt : rt - lt in
  let p149 = x4_1 < 0 || (x4_1 & 15) == 0 || (p148 >= 90001 && p148 <= 90580) ? p148 :
    ((x4_1 & 1) != 0 ? 90581 :
    ((x4_1 & 2) != 0 ? 90582 :
    ((x4_1 & 4) != 0 && (ns - wts) > 60000 ? 90583 :
    ((x4_1 & 8) != 0 && diff > 3774873600 ? 90584 :
      p148)))) in
  let p150 = x4_1 < 0 || (x4_1 & 240) == 0 || (p149 >= 90001 && p149 <= 90584) ? p149 :
    ((x4_1 & 16) != 0 ? 90585 :
    ((x4_1 & 32) != 0 ? 90586 :
    ((x4_1 & 64) != 0 && (ns - wts) > 60000 ? 90587 :
    ((x4_1 & 128) != 0 && diff > 3774873600 ? 90588 :
      p149)))) in
  let p151 = x4_1 < 0 || (x4_1 & 3840) == 0 || (p150 >= 90001 && p150 <= 90588) ? p150 :
    ((x4_1 & 256) != 0 ? 90589 :
    ((x4_1 & 512) != 0 ? 90590 :
    ((x4_1 & 1024) != 0 && (ns - wts) > 60000 ? 90591 :
    ((x4_1 & 2048) != 0 && diff > 3774873600 ? 90592 :
      p150)))) in
  let p152 = x4_1 < 0 || (x4_1 & 61440) == 0 || (p151 >= 90001 && p151 <= 90592) ? p151 :
    ((x4_1 & 4096) != 0 ? 90593 :
    ((x4_1 & 8192) != 0 ? 90594 :
    ((x4_1 & 16384) != 0 && (ns - wts) > 60000 ? 90595 :
    ((x4_1 & 32768) != 0 && diff > 3774873600 ? 90596 :
      p151)))) in
  let p153 = x4_1 < 0 || (x4_1 & 983040) == 0 || (p152 >= 90001 && p152 <= 90596) ? p152 :
    ((x4_1 & 65536) != 0 ? 90597 :
    ((x4_1 & 131072) != 0 ? 90598 :
    ((x4_1 & 262144) != 0 && (ns - wts) > 60000 ? 90599 :
    ((x4_1 & 524288) != 0 && diff > 3774873600 ? 90600 :
      p152)))) in
  let p154 = x4_1 < 0 || (x4_1 & 15728640) == 0 || (p153 >= 90001 && p153 <= 90600) ? p153 :
    ((x4_1 & 1048576) != 0 ? 90601 :
    ((x4_1 & 2097152) != 0 ? 90602 :
    ((x4_1 & 4194304) != 0 && (ns - wts) > 60000 ? 90603 :
    ((x4_1 & 8388608) != 0 && diff > 3774873600 ? 90604 :
      p153)))) in
  let p155 = h6 < 16777216 || (p154 >= 90001 && p154 <= 90604) ? p154 :
    (l6 >= 50331648 || (l6 < 33554432 && l6 >= 16777216) ? 90605 :
    (l6 >= 33554432 ? 90606 :
    ((h6 >= 201326592 || (h6 < 134217728 && h6 >= 67108864)) && (ns - wts) > 60000 ? 90607 :
    (h6 >= 134217728 && diff > 3774873600 ? 90608 :
      p154)))) in
  let p156 = h7 < 268435456 || (p155 >= 90001 && p155 <= 90608) ? p155 :
    (l7 >= 805306368 || (l7 < 536870912 && l7 >= 268435456) ? 90609 :
    (l7 >= 536870912 ? 90610 :
    ((h7 >= 3221225472 || (h7 < 2147483648 && h7 >= 1073741824)) && (ns - wts) > 60000 ? 90611 :
    (h7 >= 2147483648 && diff > 3774873600 ? 90612 :
      p155)))) in
  let p157 = h8 < 4294967296 || (p156 >= 90001 && p156 <= 90612) ? p156 :
    (l8 >= 12884901888 || (l8 < 8589934592 && l8 >= 4294967296) ? 90613 :
    (l8 >= 8589934592 ? 90614 :
    ((h8 >= 51539607552 || (h8 < 34359738368 && h8 >= 17179869184)) && (ns - wts) > 60000 ? 90615 :
    (h8 >= 34359738368 && diff > 3774873600 ? 90616 :
      p156)))) in
  let p158 = h9 < 68719476736 || (p157 >= 90001 && p157 <= 90616) ? p157 :
    (l9 >= 206158430208 || (l9 < 137438953472 && l9 >= 68719476736) ? 90617 :
    (l9 >= 137438953472 ? 90618 :
    ((h9 >= 824633720832 || (h9 < 549755813888 && h9 >= 274877906944)) && (ns - wts) > 60000 ? 90619 :
    (h9 >= 549755813888 && diff > 3774873600 ? 90620 :
      p157)))) in
  let p159 = h10 < 1099511627776 || (p158 >= 90001 && p158 <= 90620) ? p158 :
    (l10 >= 3298534883328 || (l10 < 2199023255552 && l10 >= 1099511627776) ? 90621 :
    (l10 >= 2199023255552 ? 90622 :
    ((h10 >= 13194139533312 || (h10 < 8796093022208 && h10 >= 4398046511104)) && (ns - wts) > 60000 ? 90623 :
    (h10 >= 8796093022208 && diff > 3774873600 ? 90624 :
      p158)))) in
  let p160 = h11 < 17592186044416 || (p159 >= 90001 && p159 <= 90624) ? p159 :
    (l11 >= 52776558133248 || (l11 < 35184372088832 && l11 >= 17592186044416) ? 90625 :
    (l11 >= 35184372088832 ? 90626 :
    ((h11 >= 211106232532992 || (h11 < 140737488355328 && h11 >= 70368744177664)) && (ns - wts) > 60000 ? 90627 :
    (h11 >= 140737488355328 && diff > 3774873600 ? 90628 :
      p159)))) in
  let p161 = h12 < 281474976710656 || (p160 >= 90001 && p160 <= 90628) ? p160 :
    (l12 >= 844424930131968 || (l12 < 562949953421312 && l12 >= 281474976710656) ? 90629 :
    (l12 >= 562949953421312 ? 90630 :
    ((h12 >= 3377699720527872 || (h12 < 2251799813685248 && h12 >= 1125899906842624)) && (ns - wts) > 60000 ? 90631 :
    (h12 >= 2251799813685248 && diff > 3774873600 ? 90632 :
      p160)))) in
  let p162 = h13 < 4503599627370496 || (p161 >= 90001 && p161 <= 90632) ? p161 :
    (l13 >= 13510798882111488 || (l13 < 9007199254740992 && l13 >= 4503599627370496) ? 90633 :
    (l13 >= 9007199254740992 ? 90634 :
    ((h13 >= 54043195528445952 || (h13 < 36028797018963968 && h13 >= 18014398509481984)) && (ns - wts) > 60000 ? 90635 :
    (h13 >= 36028797018963968 && diff > 3774873600 ? 90636 :
      p161)))) in
  ext10_flags < 72057594037927936 || (p162 >= 90001 && p162 <= 90636) ? p162 :
  (l14 >= 216172782113783808 || (l14 < 144115188075855872 && l14 >= 72057594037927936) ? 90637 :
  (l14 >= 144115188075855872 ? 90638 :
  ((ext10_flags >= 864691128455135232 || (ext10_flags < 576460752303423488 && ext10_flags >= 288230376151711744)) && (ns - wts) > 60000 ? 90639 :
  (ext10_flags >= 576460752303423488 && diff > 3774873600 ? 90640 :
    p162))));

fn gc178_guard_ext_v178(prev:int, lt:int, rt:int, ns:int, ma:int, pc:int, wts:int) -> int =
  (prev >= 90581 && prev <= 90691) || (ma <= 10 && pc <= 1) ? prev :
  (ma > 10 && ma <= 50 && pc > 10 && pc < 50 ? 90692 :
  (ns > wts && (ns - wts) > 5000 && (ns - wts) < 10000 && pc > 800 ? 90693 :
  (rt > lt && (rt - lt) > 1000000 && (rt - lt) < 10000000 && ma > 100 ? 90694 :
  (ma > 10 && ma < 20 && pc > 1 && pc < 10 ? 90695 :
  (ma > 50 && ma <= 100 && pc > 10 && pc < 50 ? 90696 :
  (ns > wts && (ns - wts) > 2000 && (ns - wts) < 5000 && pc > 800 ? 90697 :
  (rt > lt && (rt - lt) > 100000 && (rt - lt) < 1000000 && ma > 100 ? 90698 :
  (ma >= 20 && ma <= 50 && pc > 1 && pc < 10 ? 90699 :
  (ma > 100 && ma <= 200 && pc > 10 && pc < 50 ? 90700 :
  (ns > wts && (ns - wts) > 1000 && (ns - wts) < 2000 && pc > 800 ? 90701 :
  (rt > lt && (rt - lt) > 50000 && (rt - lt) < 100000 && ma > 100 ? 90702 :
  (ma > 50 && ma <= 100 && pc > 1 && pc < 10 ? 90703 :
  (ma > 200 && ma <= 400 && pc > 10 && pc < 50 ? 90704 :
  (ns > wts && (ns - wts) > 500 && (ns - wts) < 1000 && pc > 800 ? 90705 :
  (rt > lt && (rt - lt) > 20000 && (rt - lt) < 50000 && ma > 100 ? 90706 :
  (ma > 100 && ma <= 200 && pc > 1 && pc < 10 ? 90707 :
  (ma > 400 && ma <= 800 && pc > 10 && pc < 50 ? 90708 :
  (ns > wts && (ns - wts) > 200 && (ns - wts) < 500 && pc > 800 ? 90709 :
  (rt > lt && (rt - lt) > 10000 && (rt - lt) < 20000 && ma > 100 ? 90710 :
  (ma > 200 && ma <= 400 && pc > 1 && pc < 10 ? 90711 :
  (ma > 800 && ma <= 1600 && pc > 10 && pc < 50 ? 90712 :
  (ns > wts && (ns - wts) > 100 && (ns - wts) < 180 && pc > 800 ? 90713 :
  (rt > lt && (rt - lt) > 5000 && (rt - lt) < 10000 && ma > 100 ? 90714 :
  (ma > 400 && ma <= 800 && pc > 1 && pc < 10 ? 90715 :
  (ma > 1600 && ma <= 3200 && pc > 10 && pc < 50 ? 90716 :
  (ns > wts && (ns - wts) > 50 && (ns - wts) < 100 && pc > 800 ? 90717 :
  (rt > lt && (rt - lt) > 2000 && (rt - lt) < 5000 && ma > 100 ? 90718 :
  (ma > 800 && ma <= 1600 && pc > 1 && pc < 10 ? 90719 :
  (ma > 3200 && ma <= 6400 && pc > 10 && pc < 50 ? 90720 :
  (ns > wts && (ns - wts) > 25 && (ns - wts) < 50 && pc > 800 ? 90721 :
  (rt > lt && (rt - lt) > 1000 && (rt - lt) < 2000 && ma > 100 ? 90722 :
  (ma > 1600 && ma <= 3200 && pc > 1 && pc < 10 ? 90723 :
  (ma > 6400 && ma <= 12800 && pc > 10 && pc < 50 ? 90724 :
  (ns > wts && (ns - wts) > 10 && (ns - wts) < 25 && pc > 800 ? 90725 :
  (rt > lt && (rt - lt) > 500 && (rt - lt) < 1000 && ma > 100 ? 90726 :
  (ma > 3200 && ma <= 6400 && pc > 1 && pc < 10 ? 90727 :
  (ma > 12800 && ma <= 25600 && pc > 10 && pc < 50 ? 90728 :
  (ns > wts && (ns - wts) > 5 && (ns - wts) < 10 && pc > 800 ? 90729 :
  (rt > lt && (rt - lt) > 250 && (rt - lt) < 500 && ma > 100 ? 90730 :
  (ma > 6400 && ma <= 12800 && pc > 1 && pc < 10 ? 90731 :
  (ma > 25600 && ma <= 51200 && pc > 10 && pc < 50 ? 90732 :
  (ns > wts && (ns - wts) > 2 && (ns - wts) < 5 && pc > 800 ? 90733 :
  (rt > lt && (rt - lt) > 100 && (rt - lt) < 250 && ma > 100 ? 90734 :
  (ma > 12800 && ma <= 25600 && pc > 1 && pc < 10 ? 90735 :
  (ma > 51200 && ma <= 102400 && pc > 10 && pc < 50 ? 90736 :
  (ns > wts && (ns - wts) == 1 && pc > 800 ? 90737 :
  (rt > lt && (rt - lt) > 50 && (rt - lt) < 100 && ma > 100 ? 90738 :
  (ma > 25600 && ma <= 51200 && pc > 1 && pc < 10 ? 90739 :
  (ma > 102400 && ma <= 204800 && pc > 10 && pc < 50 ? 90740 :
  (ns > wts && (ns - wts) == 1 && pc > 600 && pc <= 800 ? 90741 :
  (rt > lt && (rt - lt) > 25 && (rt - lt) < 50 && ma > 100 ? 90742 :
  (ma > 51200 && ma <= 102400 && pc > 1 && pc < 10 ? 90743 :
  (ma > 204800 && ma <= 409600 && pc > 10 && pc < 50 ? 90744 :
  (ns > wts && (ns - wts) == 1 && pc > 400 && pc < 600 ? 90745 :
  (rt > lt && (rt - lt) > 10 && (rt - lt) < 25 && ma > 100 ? 90746 :
  (ma > 102400 && ma <= 204800 && pc > 1 && pc < 10 ? 90747 :
  (ma > 409600 && ma <= 819200 && pc > 10 && pc < 50 ? 90748 :
  (ns > wts && (ns - wts) == 1 && pc > 200 && pc < 400 ? 90749 :
  (rt > lt && (rt - lt) > 5 && (rt - lt) < 10 && ma > 100 ? 90750 :
  (ma > 204800 && ma <= 409600 && pc > 1 && pc < 10 ? 90751 :
  (ma > 819200 && ma <= 1000000 && pc > 10 && pc < 50 ? 90752 :
  (ns > wts && (ns - wts) == 1 && pc > 100 && pc < 200 ? 90753 :
  (rt > lt && (rt - lt) > 2 && (rt - lt) < 5 && ma > 100 ? 90754 :
  (ma > 409600 && ma <= 819200 && pc > 1 && pc < 10 ? 90755 :
  (ma > 819200 && ma <= 1000000 && pc > 50 && pc < 100 ? 90756 :
  (ns > wts && (ns - wts) == 1 && pc > 50 && pc < 100 ? 90757 :
  (lt > rt && (lt - rt) > 2 && (lt - rt) < 5 && ma > 100 ? 90758 :
  (ma > 819200 && ma <= 1000000 && pc > 1 && pc < 10 ? 90759 :
  (ma > 409600 && ma < 819200 && pc > 50 && pc < 100 ? 90760 :
  (ma > 204800 && ma <= 409600 && pc > 50 && pc < 100 ? 90761 :
  (lt > rt && (lt - rt) > 5 && (lt - rt) < 10 && ma > 100 ? 90762 :
  (ma > 409600 && ma <= 819200 && pc > 100 && pc < 200 ? 90763 :
  (ma > 204800 && ma < 409600 && pc > 100 && pc < 200 ? 90764 :
  (ma > 102400 && ma < 204800 && pc > 50 && pc < 100 ? 90765 :
  (ma > 102400 && ma < 204800 && pc > 100 && pc < 200 ? 90766 :
  (ma > 204800 && ma < 409600 && pc > 200 && pc < 400 ? 90767 :
  (ma > 102400 && ma < 204800 && pc > 200 && pc < 400 ? 90768 :
  (ma > 51200 && ma < 102400 && pc > 50 && pc < 100 ? 90769 :
  (ma > 51200 && ma < 102400 && pc > 100 && pc < 200 ? 90770 :
  (ma > 51200 && ma < 102400 && pc > 200 && pc < 400 ? 90771 :
  (ma > 25600 && ma < 51200 && pc > 50 && pc < 100 ? 90772 :
  (ma > 25600 && ma < 51200 && pc > 100 && pc < 200 ? 90773 :
  (ma > 25600 && ma < 51200 && pc > 200 && pc < 400 ? 90774 :
  (ma > 51200 && ma < 102400 && pc > 400 && pc < 600 ? 90775 :
  (ma > 12800 && ma < 25600 && pc > 50 && pc < 100 ? 90776 :
  (ma > 12800 && ma < 25600 && pc > 100 && pc < 200 ? 90777 :
  (ma > 12800 && ma < 25600 && pc > 200 && pc < 400 ? 90778 :
  (ma > 25600 && ma < 51200 && pc > 400 && pc < 600 ? 90779 :
  (ma > 6400 && ma < 12800 && pc > 50 && pc < 100 ? 90780 :
  (ma > 6400 && ma < 12800 && pc > 100 && pc < 200 ? 90781 :
  (ma > 6400 && ma < 12800 && pc > 200 && pc < 400 ? 90782 :
  (ma > 12800 && ma < 25600 && pc > 400 && pc < 600 ? 90783 :
  (ma > 3200 && ma < 6400 && pc > 50 && pc < 100 ? 90784 :
  (ma > 3200 && ma < 6400 && pc > 100 && pc < 200 ? 90785 :
  (ma > 3200 && ma < 6400 && pc > 200 && pc < 400 ? 90786 :
  (ma > 10240 && ma < 12800 && pc > 400 && pc < 600 ? 90787 :
  (ma > 1600 && ma < 3200 && pc > 50 && pc < 100 ? 90788 :
  (ma > 1600 && ma < 3200 && pc > 100 && pc < 200 ? 90789 :
  (ma > 1600 && ma < 3200 && pc > 200 && pc < 400 ? 90790 :
  (ma > 1600 && ma < 3200 && pc > 400 && pc < 600 ? 90791 :
  (ma > 800 && ma < 1600 && pc > 50 && pc < 100 ? 90792 :
  (ma > 800 && ma < 1600 && pc > 100 && pc < 200 ? 90793 :
  (ma > 1100 && ma < 1600 && pc > 200 && pc < 400 ? 90794 :
  (ma > 800 && ma < 1600 && pc > 400 && pc < 600 ? 90795 :
  (ma > 400 && ma < 800 && pc > 50 && pc < 100 ? 90796 :
  (ma > 400 && ma < 800 && pc > 400 && pc < 600 ? 90797 :
  (ma > 200 && ma < 400 && pc > 50 && pc < 100 ? 90798 :
  (ma > 200 && ma < 400 && pc > 400 && pc < 600 ? 90799 :
  (ma > 100 && ma < 200 && pc > 50 && pc < 100 ? 90800 :
  (ma > 100 && ma < 200 && pc > 400 && pc < 600 ? 90801 :
  (pc > 600 && pc < 9000 && (pc % 300) != 0 ?
    (let l4 = (ma > 200 && ma < 400 ? 0 : (ma > 400 && ma < 800 ? 1 : (ma > 100 && ma < 200 ? 2 : (ma > 800 && ma < 1600 ? 3 : -1)))) in
    l4 >= 0 ? 90802 + ((pc - 600) / 300) * 4 + l4 : prev) :
  (pc > 9000 && pc < 15000 && (pc % 300) != 0 ?
    (let l3 = (ma > 200 && ma < 400 ? 0 : (ma > 400 && ma < 800 ? 1 : (ma > 800 && ma < 1600 ? 2 : -1))) in
    l3 >= 0 ? 90914 + ((pc - 9000) / 300) * 3 + l3 : prev) :
  (pc > 15000 && pc < 15300 ?
    (ma > 200 && ma < 400 ? 90974 : (ma > 400 && ma < 800 ? 90975 : prev)) : prev)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

fn gc26_unified_core_step(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int, ext9_flags:int, ext10_flags:int) -> int =
  lt < 0 ? 90648 :
  (rt < 0 ? 90649 :
  (ns < 0 ? 90650 :
  (let h14 = ext10_flags >= 4611686018427387904 ? ext10_flags - 4611686018427387904 : ext10_flags in
  let l15 = h14 < 0 ? h14 : (h14 & 5764607523034234879) in
  let p163 = gc163_prev_v163(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, ext8_flags, ext9_flags, l15) in
  let wts = lt >= rt ? lt : rt in
  let p164 = ext10_flags < 1152921504606846976 || (p163 >= 90001 && p163 <= 90640) ? p163 :
    (h14 >= 3458764513820540928 || (h14 < 2305843009213693952 && h14 >= 1152921504606846976) ? 90641 :
    (h14 >= 2305843009213693952 ? 90642 :
    (ext10_flags >= 4611686018427387904 && (ns - wts) > 60000 ? 90643 :
      p163))) in
  let p166 = (p164 >= 90581 && p164 <= 90643 ? p164 :
  (ma < 0 ? 90644 :
  (pc < 0 ? 90645 :
  (ma > 1000000 ? 90646 :
  (pc > 10000 ? 90647 :
    p164))))) in
  let p167 = (p166 >= 90581 && p166 <= 90647 ? p166 :
  ((ns - wts) > 86400000 ? 90651 :
    p166)) in
  let p168 = (p167 >= 90581 && p167 <= 90651 ? p167 :
  (ns < wts ? 90652 :
  (ma == 0 && pc > 0 ? 90653 :
  (lt > rt && (lt - rt) > 4000000000 ? 90654 :
  (rt > lt && (rt - lt) > 4000000000 ? 90655 :
    p167))))) in
  let p169 = (p168 >= 90581 && p168 <= 90655 ? p168 :
  (ma > 500000 && ma < 1000000 && pc > 5000 && pc < 10000 ? 90656 :
  (flags < 0 ? 90657 :
  (ext_flags < 0 ? 90658 :
  (ext2_flags < 0 ? 90659 :
    p168))))) in
  (p169 >= 90581 && p169 <= 90659) || (ma <= 0 && pc <= 0 && ns <= wts) ? p169 :
  (let p170 = (p169 >= 90581 && p169 <= 90659 ? p169 :
  (ma > 100000 && ma <= 500000 && pc > 1000 && pc <= 5000 ? 90660 :
  (ns > wts && (ns - wts) > 43200000 && (ns - wts) <= 86400000 && pc > 100 ? 90661 :
  (lt == rt && lt > 1000000000 && ns > lt && (ns - lt) > 3600000 && (ns - lt) <= 43200000 ? 90662 :
  (ma == 1 && pc > 500 && pc <= 1000 ? 90663 :
    p169))))) in
  let p171 = (p170 >= 90581 && p170 <= 90663 ? p170 :
  (ma > 10000 && ma <= 100000 && pc > 500 && pc <= 1000 ? 90664 :
  (ns > wts && (ns - wts) > 10800000 && (ns - wts) <= 43200000 && pc > 250 ? 90665 :
  (rt > lt && (rt - lt) > 1000000000 && (rt - lt) <= 4000000000 && ma > 50 ? 90666 :
  (ma == 1 && pc > 250 && pc < 500 ? 90667 :
    p170))))) in
  let p172 = (p171 >= 90581 && p171 <= 90667 ? p171 :
  (ma > 1000 && ma <= 10000 && pc > 250 && pc <= 500 ? 90668 :
  (ns > wts && (ns - wts) > 3600000 && (ns - wts) <= 10800000 && pc > 300 ? 90669 :
  (lt > rt && (lt - rt) > 1000000000 && (lt - rt) <= 4000000000 && ma > 50 ? 90670 :
  (ma == 1 && pc > 100 && pc < 250 ? 90671 :
    p171))))) in
  let p173 = (p172 >= 90581 && p172 <= 90671 ? p172 :
  (ma > 100 && ma <= 1000 && pc > 100 && pc <= 250 ? 90672 :
  (ns > wts && (ns - wts) > 1800000 && (ns - wts) <= 3600000 && pc > 400 ? 90673 :
  (rt > lt && (rt - lt) > 500000000 && (rt - lt) <= 1000000000 && ma > 100 ? 90674 :
  (ma == 1 && pc > 50 && pc < 100 ? 90675 :
    p172))))) in
  let p174 = (p173 >= 90581 && p173 <= 90675 ? p173 :
  (ma > 10 && ma <= 100 && pc > 50 && pc <= 100 ? 90676 :
  (ns > wts && (ns - wts) > 900000 && (ns - wts) <= 1800000 && pc > 500 ? 90677 :
  (lt > rt && (lt - rt) > 500000000 && (lt - rt) <= 1000000000 && ma > 100 ? 90678 :
  (ma == 1 && pc > 25 && pc < 50 ? 90679 :
    p173))))) in
  let p175 = (p174 >= 90581 && p174 <= 90679 ? p174 :
  (ma > 1 && ma <= 10 && pc > 10 && pc <= 50 ? 90680 :
  (ns > wts && (ns - wts) > 300000 && (ns - wts) <= 900000 && pc > 600 ? 90681 :
  (rt > lt && (rt - lt) > 100000000 && (rt - lt) < 500000000 && ma > 100 ? 90682 :
  (ma == 1 && pc > 10 && pc < 25 ? 90683 :
    p174))))) in
  let p176 = (p175 >= 90581 && p175 <= 90683 ? p175 :
  (ma > 1 && ma <= 5 && pc > 50 && pc <= 100 ? 90684 :
  (ns > wts && (ns - wts) > 60000 && (ns - wts) <= 300000 && pc > 700 ? 90685 :
  (lt > rt && (lt - rt) > 100000000 && (lt - rt) < 500000000 && ma > 100 ? 90686 :
  (ma == 1 && pc > 1 && pc < 10 ? 90687 :
    p175))))) in
  let p177 = (p176 >= 90581 && p176 <= 90687 ? p176 :
  (ma > 5 && ma < 10 && pc > 50 && pc <= 100 ? 90688 :
  (ns > wts && (ns - wts) > 10000 && (ns - wts) <= 60000 && pc > 800 ? 90689 :
  (rt > lt && (rt - lt) > 10000000 && (rt - lt) < 100000000 && ma > 100 ? 90690 :
  (ma == 10 && pc > 1 && pc < 10 ? 90691 :
    p176))))) in
  gc178_guard_ext_v178(p177, lt, rt, ns, ma, pc, wts)))));
