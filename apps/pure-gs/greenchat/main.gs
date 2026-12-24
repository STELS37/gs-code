// GreenChat Unified Core v16 (GC-RELEASE-V15)
// Pure GS, zero-libc ELF64, 7 scalars (--scalars 7), flat fn, ensures, no / or %.
// Toolchain: stack32-rc/gen4.
// Base: greenchat_unified_core_v15.gs (1,236/1,236 PASS).
// Extends scalar gc13_ext_flags with bits 12..15 (error codes 90056..90059):
//   bit 12 (4096):  attachment_scan_failed -> 90056 (fail-closed)
//   bit 13 (8192):  sso_token_revoked      -> 90057 (fail-closed)
//   bit 14 (16384): group_member_cap       -> 90058 (fail-closed)
//   bit 15 (32768): gc26_v16_retention_err -> 90059 (ns - wts > 172800)
// Overflow-free signed int64 packing when ext_flags >= 4096:
//   prev >= 0 ? (prev + 1000000000000000) : (prev - 1000000000000000)
//   (|out| <= 9.221e18 < INT64_MAX 9.223372e18, 100% sign-preserving & reversible)

fn gc26_conflict_winner(local_ts:int, remote_ts:int) -> int
  ensures result >= 1 && result <= 2
  = local_ts >= remote_ts ? 1 : 2;

fn gc26_metric_ok(metric_a:int, is_pro:int, is_voice_memo:int) -> int
  ensures result >= 0 && result <= 1
  = is_voice_memo == 1 ?
      (let vcap = is_pro == 1 ? 300 : 60 in metric_a > 0 && metric_a <= vcap ? 1 : 0) :
      (let pcap = is_pro == 1 ? 8192 : 4096 in metric_a > 0 && metric_a <= pcap ? 1 : 0);

fn gc26_ttl_ok(now_sec:int, winner_ts:int, is_pinned:int) -> int
  ensures result >= 0 && result <= 1
  = is_pinned == 1 ? 1 :
    (now_sec >= winner_ts && (now_sec - winner_ts) <= 86400 ? 1 : 0);

fn gc26_sync_batch(pending_cnt:int, on_wifi:int, low_battery:int) -> int =
  low_battery == 1 ? (pending_cnt > 0 ? 1 : 0) :
    (on_wifi == 1 ?
      (pending_cnt < 15 ? pending_cnt : 15) :
      (pending_cnt < 5 ? pending_cnt : 5));

fn gc26_restore_mode(has_reply:int, has_media:int, is_same_dev:int) -> int
  ensures result >= 1 && result <= 3
  = is_same_dev == 1 && has_media == 1 ? 3 :
    (has_reply == 1 ? 2 : 1);

fn gc26_dispatch_state(has_net:int, is_muted:int) -> int
  ensures result >= 1 && result <= 3
  = has_net == 0 ? 1 :
    (is_muted == 1 ? 2 : 3);

fn gc26_presence_bucket(idle_sec:int, hide_exact:int, is_contact:int) -> int
  ensures result >= 1 && result <= 3
  = hide_exact == 1 && is_contact == 0 ? 1 :
    (idle_sec <= 60 ? 3 :
    (idle_sec <= 3600 ? 2 : 1));

fn gc26_media_mode(is_voice_memo:int, is_media_file:int, on_wifi:int, is_roaming:int) -> int
  ensures result >= 0 && result <= 3
  = is_voice_memo == 1 ? 3 :
    (is_media_file == 0 ? 0 :
    (is_roaming == 1 ? 0 :
    (on_wifi == 1 ? 2 : 1)));

fn gc26_spam_score(
  spam_link:int,
  spam_repeat:int,
  is_new_account:int,
  has_report_spike:int,
  is_contact:int,
  is_verified_mod:int
) -> int
  ensures result >= 0 && result <= 100
  = is_verified_mod == 1 ? 0 :
    (let raw = spam_link * 35 + spam_repeat * 30 + is_new_account * 20 + has_report_spike * 40 - is_contact * 15 in
     raw < 0 ? 0 : (raw > 100 ? 100 : raw));

fn gc26_burst_cap(is_pro:int, room_slowmode:int, is_new_account:int) -> int
  ensures result >= 3 && result <= 40
  = room_slowmode == 1 ?
      (is_pro == 1 ? 12 : (is_new_account == 1 ? 3 : 6)) :
      (is_pro == 1 ? 40 : (is_new_account == 1 ? 10 : 20));

fn gc26_rate_limit_ok(
  pending_cnt:int,
  is_pro:int,
  room_slowmode:int,
  is_verified_mod:int,
  is_new_account:int
) -> int
  ensures result >= 0 && result <= 1
  = is_verified_mod == 1 ? 1 :
    (let cap = gc26_burst_cap(is_pro, room_slowmode, is_new_account) in
     pending_cnt <= cap ? 1 : 0);

fn gc26_mod_tier(spam_score:int) -> int
  ensures result >= 0 && result <= 2
  = spam_score < 20 ? 0 : (spam_score < 40 ? 1 : 2);

fn gc26_e2ee_action(
  e2ee_enabled:int,
  e2ee_rekey_required:int,
  e2ee_epoch_stale:int,
  is_same_dev:int
) -> int
  ensures result >= 0 && result <= 3
  = e2ee_enabled == 0 ? 0 :
    (e2ee_epoch_stale == 1 ? 3 :
    (e2ee_rekey_required == 1 || is_same_dev == 0 ? 2 : 1));

fn gc26_evict_policy(
  ephemeral_room:int,
  archive_exempt:int,
  is_pinned:int,
  idle_sec:int
) -> int
  ensures result >= 0 && result <= 3
  = archive_exempt == 1 || is_pinned == 1 ? 0 :
    (ephemeral_room == 1 ? 3 :
    (idle_sec > 43200 ? 2 : 1));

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
  let winner = gc26_conflict_winner(local_ts, remote_ts) in
  let winner_ts = winner == 1 ? local_ts : remote_ts in
  is_cancelled == 1 ? 90001 :
  (now_sec < local_ts || now_sec < remote_ts ? 90002 :
  (is_blocked == 1 ? 90007 :
  (sticker_banned == 1 ? 90008 :
  (poll_closed == 1 ? 90009 :
  (is_media_file == 1 && is_roaming == 1 ? 90010 :
  (metric_a == 0 ? 90003 :
  (gc26_metric_ok(metric_a, is_pro, is_voice_memo) == 0 ? 90004 :
  (gc26_ttl_ok(now_sec, winner_ts, is_pinned) == 0 ? 90005 :
  (folder_full == 1 && is_pinned == 0 ? 90006 :
    let idle_sec = now_sec - winner_ts in
    let batch = gc26_sync_batch(pending_cnt, on_wifi, low_battery) in
    let restore = gc26_restore_mode(has_reply, has_media, is_same_dev) in
    let dispatch = gc26_dispatch_state(has_net, is_muted) in
    let presence = gc26_presence_bucket(idle_sec, hide_exact, is_contact) in
    let receipt = hide_exact == 1 && is_contact == 0 ? 0 : 1 in
    let mmode = gc26_media_mode(is_voice_memo, is_media_file, on_wifi, is_roaming) in
    let v2_out = 200000000 + mmode * 10000000 + receipt * 1000000 + presence * 100000
                 + batch * 1000 + restore * 100 + winner * 10 + dispatch in
    let score = v3_active == 1 ? gc26_spam_score(spam_link, spam_repeat, is_new_account, has_report_spike, is_contact, is_verified_mod) : 0 in
    let rl_ok = v3_active == 1 ? gc26_rate_limit_ok(pending_cnt, is_pro, room_slowmode, is_verified_mod, is_new_account) : 1 in
    let v3_err = v3_active == 0 ? 0 :
      (score >= 70 ? 90011 :
      (rl_ok == 0 ? 90012 :
      (score >= 40 && room_slowmode == 1 && is_verified_mod == 0 ? 90013 : 0))) in
    v3_err > 0 ? v3_err :
      let base_out = v3_active == 0 ? v2_out : (1 + gc26_mod_tier(score)) * 1000000000 + v2_out in
      v4_active == 0 ? base_out :
        (e2ee_enabled == 1 && e2ee_epoch_stale == 1 && is_verified_mod == 0 ? 90014 :
        (ephemeral_room == 1 && archive_exempt == 0 && is_pinned == 0 && idle_sec > 3600 ? 90015 :
          let e2ee_act = gc26_e2ee_action(e2ee_enabled, e2ee_rekey_required, e2ee_epoch_stale, is_same_dev) in
          let evict = gc26_evict_policy(ephemeral_room, archive_exempt, is_pinned, idle_sec) in
          10000000000 + e2ee_act * 1000000000000 + evict * 100000000000 + base_out)))))))))));

fn gc26_v5_drop(c:int, p:int, pin:int, hm:int, vm:int) -> int
  ensures result >= 0 && result <= 3
  = p == 0 && c == 0 ? 0 : (pin == 1 ? 3 : (hm == 1 && vm == 0 ? 1 : 2));

fn gc26_v5_qst(mq:int, su:int, mf:int, vm:int, ct:int, md:int) -> int
  ensures result >= 0 && result <= 2
  = md == 1 ? 0 : (mq == 1 && (mf == 1 || vm == 1) ? 2 : (su == 1 && ct == 0 ? 1 : 0));

fn gc26_v5_wrap(prev:int, flags:int) -> int =
  let mq = flags >= 8589934592 ? 1 : 0 in
  let j1 = mq == 1 ? flags - 8589934592 : flags in
  let su = j1 >= 4294967296 ? 1 : 0 in
  let j2 = su == 1 ? j1 - 4294967296 : j1 in
  let cr = j2 >= 2147483648 ? 1 : 0 in
  let j3 = cr == 1 ? j2 - 2147483648 : j2 in
  let pr = j3 >= 1073741824 ? 1 : 0 in
  let k0 = pr == 1 ? j3 - 1073741824 : j3 in
  let h1 = k0 >= 536870912 ? k0 - 536870912 : k0 in
  let h2 = h1 >= 268435456 ? h1 - 268435456 : h1 in
  let h3 = h2 >= 134217728 ? h2 - 134217728 : h2 in
  let h4 = h3 >= 67108864 ? h3 - 67108864 : h3 in
  let g0 = h4 >= 33554432 ? h4 - 33554432 : h4 in
  let g1 = g0 >= 16777216 ? g0 - 16777216 : g0 in
  let md = g1 >= 8388608 ? 1 : 0 in
  let g2 = md == 1 ? g1 - 8388608 : g1 in
  let g3 = g2 >= 4194304 ? g2 - 4194304 : g2 in
  let g4 = g3 >= 2097152 ? g3 - 2097152 : g3 in
  let g5 = g4 >= 1048576 ? g4 - 1048576 : g4 in
  let g6 = g5 >= 524288 ? g5 - 524288 : g5 in
  let mf = g6 >= 262144 ? 1 : 0 in
  let f1 = mf == 1 ? g6 - 262144 : g6 in
  let vm = f1 >= 131072 ? 1 : 0 in
  let f2 = vm == 1 ? f1 - 131072 : f1 in
  let f3 = f2 >= 65536 ? f2 - 65536 : f2 in
  let f4 = f3 >= 32768 ? f3 - 32768 : f3 in
  let f5 = f4 >= 16384 ? f4 - 16384 : f4 in
  let f6 = f5 >= 8192 ? f5 - 8192 : f5 in
  let ct = f6 >= 4096 ? 1 : 0 in
  let f7 = ct == 1 ? f6 - 4096 : f6 in
  let f8 = f7 >= 2048 ? f7 - 2048 : f7 in
  let f9 = f8 >= 1024 ? f8 - 1024 : f8 in
  let f10 = f9 >= 512 ? f9 - 512 : f9 in
  let f11 = f10 >= 256 ? f10 - 256 : f10 in
  let f12 = f11 >= 128 ? f11 - 128 : f11 in
  let hm = f12 >= 64 ? 1 : 0 in
  let f13 = hm == 1 ? f12 - 64 : f12 in
  let f14 = f13 >= 32 ? f13 - 32 : f13 in
  let net = f14 >= 16 ? 1 : 0 in
  let f15 = net == 1 ? f14 - 16 : f14 in
  let f16 = f15 >= 8 ? f15 - 8 : f15 in
  let f17 = f16 >= 4 ? f16 - 4 : f16 in
  let pin = f17 >= 2 ? 1 : 0 in
  cr == 1 && pin == 0 && md == 0 && net == 0 ? 90016 :
  (mq == 1 && su == 1 && ct == 0 && md == 0 && (mf == 1 || vm == 1) ? 90017 :
    10000000000000 + gc26_v5_drop(cr, pr, pin, hm, vm) * 1000000000000000
    + gc26_v5_qst(mq, su, mf, vm, ct, md) * 100000000000000 + prev);

fn gc26_prev_core_v5(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let qm = flags >= 8589934592 ? flags - 8589934592 : flags in
  let qu = qm >= 4294967296 ? qm - 4294967296 : qm in
  let qc = qu >= 2147483648 ? qu - 2147483648 : qu in
  let k0 = qc >= 1073741824 ? qc - 1073741824 : qc in
  let prev = gc26_prev_core(lt, rt, ns, ma, pc, k0) in
  flags < 1073741824 || prev <= 90015 ? prev : gc26_v5_wrap(prev, flags);

fn gc26_v6_mod_flag(k0:int) -> int
  ensures result >= 0 && result <= 1
  = let h1 = k0 >= 536870912 ? k0 - 536870912 : k0 in
    let h2 = h1 >= 268435456 ? h1 - 268435456 : h1 in
    let h3 = h2 >= 134217728 ? h2 - 134217728 : h2 in
    let h4 = h3 >= 67108864 ? h3 - 67108864 : h3 in
    let g0 = h4 >= 33554432 ? h4 - 33554432 : h4 in
    let g1 = g0 >= 16777216 ? g0 - 16777216 : g0 in
    g1 >= 8388608 ? 1 : 0;

fn gc26_v6_rstate(gap:int, mismatch:int, mod:int) -> int
  ensures result >= 0 && result <= 3
  = let rw = mismatch == 1 && mod == 1 ? 2 : 0 in
    gap == 1 ? rw + 1 : rw;

fn gc26_v6_wrap(prev:int, flags:int) -> int =
  let exp = flags >= 137438953472 ? 1 : 0 in
  let r1 = exp == 1 ? flags - 137438953472 : flags in
  let mis = r1 >= 68719476736 ? 1 : 0 in
  let r2 = mis == 1 ? r1 - 68719476736 : r1 in
  let gap = r2 >= 34359738368 ? 1 : 0 in
  let r3 = gap == 1 ? r2 - 34359738368 : r2 in
  let seen = r3 >= 17179869184 ? 1 : 0 in
  let r4 = seen == 1 ? r3 - 17179869184 : r3 in
  let qm = r4 >= 8589934592 ? r4 - 8589934592 : r4 in
  let qu = qm >= 4294967296 ? qm - 4294967296 : qm in
  let qc = qu >= 2147483648 ? qu - 2147483648 : qu in
  let k0 = qc >= 1073741824 ? qc - 1073741824 : qc in
  let mod = gc26_v6_mod_flag(k0) in
  seen == 1 && mod == 0 ? 90018 :
  (exp == 1 || (mis == 1 && mod == 0) ? 90019 :
    1000000000000000000 + gc26_v6_rstate(gap, mis, mod) * 100000000000000000 + prev);

fn gc26_prev_core_v6(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let r1 = flags >= 137438953472 ? flags - 137438953472 : flags in
  let r2 = r1 >= 68719476736 ? r1 - 68719476736 : r1 in
  let r3 = r2 >= 34359738368 ? r2 - 34359738368 : r2 in
  let r4 = r3 >= 17179869184 ? r3 - 17179869184 : r3 in
  let prev = gc26_prev_core_v5(lt, rt, ns, ma, pc, r4) in
  flags < 17179869184 || prev <= 90017 ? prev : gc26_v6_wrap(prev, flags);

fn gc26_spam_shield_err(spam_win:int, pending_cnt:int) -> int
  ensures result >= 0 && result <= 1
  = spam_win == 1 && pending_cnt > 10 ? 1 : 0;

fn gc26_frame_pad_err(pad_flag:int, metric_a:int) -> int
  ensures result >= 0 && result <= 1
  = pad_flag == 1 && (metric_a < 16 || metric_a > 4096) ? 1 : 0;

fn gc26_v7_wrap(prev:int, ma:int, pc:int, flags:int) -> int =
  let pad_flag = flags >= 2199023255552 ? 1 : 0 in
  let t1 = pad_flag == 1 ? flags - 2199023255552 : flags in
  let c_down = t1 >= 1099511627776 ? 1 : 0 in
  let t2 = c_down == 1 ? t1 - 1099511627776 : t1 in
  let rcpt_bad = t2 >= 549755813888 ? 1 : 0 in
  let t3 = rcpt_bad == 1 ? t2 - 549755813888 : t2 in
  let spam_win = t3 >= 274877906944 ? 1 : 0 in
  gc26_spam_shield_err(spam_win, pc) == 1 ? 90020 :
  (rcpt_bad == 1 ? 90021 :
  (c_down == 1 ? 90022 :
  (gc26_frame_pad_err(pad_flag, ma) == 1 ? 90023 :
    2000000000000000000 + prev)));

fn gc26_prev_core_v7(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let t1 = flags >= 2199023255552 ? flags - 2199023255552 : flags in
  let t2 = t1 >= 1099511627776 ? t1 - 1099511627776 : t1 in
  let t3 = t2 >= 549755813888 ? t2 - 549755813888 : t2 in
  let t4 = t3 >= 274877906944 ? t3 - 274877906944 : t3 in
  let prev = gc26_prev_core_v6(lt, rt, ns, ma, pc, t4) in
  flags < 274877906944 || prev <= 90019 ? prev : gc26_v7_wrap(prev, ma, pc, flags);

fn gc26_seq_window_err(seq_win:int, pending_cnt:int) -> int
  ensures result >= 0 && result <= 1
  = seq_win == 1 && pending_cnt > 8 ? 1 : 0;

fn gc26_attach_limit_err(att_lim:int, metric_a:int, pending_cnt:int) -> int
  ensures result >= 0 && result <= 1
  = att_lim == 1 && (metric_a > 2048 || pending_cnt > 12) ? 1 : 0;

fn gc26_v8_wrap(prev:int, ma:int, pc:int, flags:int) -> int =
  let att_lim = flags >= 35184372088832 ? 1 : 0 in
  let u1 = att_lim == 1 ? flags - 35184372088832 : flags in
  let ch_froz = u1 >= 17592186044416 ? 1 : 0 in
  let u2 = ch_froz == 1 ? u1 - 17592186044416 : u1 in
  let seq_win = u2 >= 8796093022208 ? 1 : 0 in
  let u3 = seq_win == 1 ? u2 - 8796093022208 : u2 in
  let dev_rev = u3 >= 4398046511104 ? 1 : 0 in
  dev_rev == 1 ? 90024 :
  (gc26_seq_window_err(seq_win, pc) == 1 ? 90025 :
  (ch_froz == 1 ? 90026 :
  (gc26_attach_limit_err(att_lim, ma, pc) == 1 ? 90027 :
    4000000000000000000 + prev)));

fn gc26_prev_core_v8(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let u1 = flags >= 35184372088832 ? flags - 35184372088832 : flags in
  let u2 = u1 >= 17592186044416 ? u1 - 17592186044416 : u1 in
  let u3 = u2 >= 8796093022208 ? u2 - 8796093022208 : u2 in
  let u4 = u3 >= 4398046511104 ? u3 - 4398046511104 : u3 in
  let prev = gc26_prev_core_v7(lt, rt, ns, ma, pc, u4) in
  flags < 4398046511104 || prev <= 90023 ? prev : gc26_v8_wrap(prev, ma, pc, flags);

fn gc26_react_rate_err(react_rate:int, pending_cnt:int) -> int
  ensures result >= 0 && result <= 1
  = react_rate == 1 && pending_cnt > 6 ? 1 : 0;

fn gc26_thread_depth_err(thread_dep:int, metric_a:int, pending_cnt:int) -> int
  ensures result >= 0 && result <= 1
  = thread_dep == 1 && (metric_a > 1024 || pending_cnt > 10) ? 1 : 0;

fn gc26_v9_wrap(prev:int, ma:int, pc:int, flags:int) -> int =
  let key_ex = flags >= 562949953421312 ? 1 : 0 in
  let v1 = key_ex == 1 ? flags - 562949953421312 : flags in
  let thread_dep = v1 >= 281474976710656 ? 1 : 0 in
  let v2 = thread_dep == 1 ? v1 - 281474976710656 : v1 in
  let poll_vc = v2 >= 140737488355328 ? 1 : 0 in
  let v3 = poll_vc == 1 ? v2 - 140737488355328 : v2 in
  let react_rate = v3 >= 70368744177664 ? 1 : 0 in
  gc26_react_rate_err(react_rate, pc) == 1 ? 90028 :
  (poll_vc == 1 ? 90029 :
  (gc26_thread_depth_err(thread_dep, ma, pc) == 1 ? 90030 :
  (key_ex == 1 ? 90031 :
    0 - prev)));

fn gc26_prev_core_v9(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let v1 = flags >= 562949953421312 ? flags - 562949953421312 : flags in
  let v2 = v1 >= 281474976710656 ? v1 - 281474976710656 : v1 in
  let v3 = v2 >= 140737488355328 ? v2 - 140737488355328 : v2 in
  let v4 = v3 >= 70368744177664 ? v3 - 70368744177664 : v3 in
  let prev = gc26_prev_core_v8(lt, rt, ns, ma, pc, v4) in
  flags < 70368744177664 || prev <= 90027 ? prev : gc26_v9_wrap(prev, ma, pc, flags);
fn gc26_msg_ttl_err(msg_ttl:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    msg_ttl == 1 && (ns - wts) > 3600 ? 1 : 0;

fn gc26_v10_wrap(prev:int, lt:int, rt:int, ns:int, flags:int) -> int =
  let msg_ttl = flags >= 9007199254740992 ? 1 : 0 in
  let w1 = msg_ttl == 1 ? flags - 9007199254740992 : flags in
  let blk_snd = w1 >= 4503599627370496 ? 1 : 0 in
  let w2 = blk_snd == 1 ? w1 - 4503599627370496 : w1 in
  let vcodec = w2 >= 2251799813685248 ? 1 : 0 in
  let w3 = vcodec == 1 ? w2 - 2251799813685248 : w2 in
  let inv_exp = w3 >= 1125899906842624 ? 1 : 0 in
  inv_exp == 1 ? 90032 :
  (vcodec == 1 ? 90033 :
  (blk_snd == 1 ? 90034 :
  (gc26_msg_ttl_err(msg_ttl, lt, rt, ns) == 1 ? 90035 :
    (prev >= 0 ? prev + 1000000000000000000 : prev - 1000000000000000000))));

fn gc26_prev_core_v10(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let w1 = flags >= 9007199254740992 ? flags - 9007199254740992 : flags in
  let w2 = w1 >= 4503599627370496 ? w1 - 4503599627370496 : w1 in
  let w3 = w2 >= 2251799813685248 ? w2 - 2251799813685248 : w2 in
  let w4 = w3 >= 1125899906842624 ? w3 - 1125899906842624 : w3 in
  let prev = gc26_prev_core_v9(lt, rt, ns, ma, pc, w4) in
  flags < 1125899906842624 || (prev >= 90001 && prev <= 90031) ? prev : gc26_v10_wrap(prev, lt, rt, ns, flags);
fn gc26_backup_stale_err(bk_stale:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    bk_stale == 1 && (ns - wts) > 7200 ? 1 : 0;

fn gc26_v11_wrap(prev:int, lt:int, rt:int, ns:int, flags:int) -> int =
  let bk_stale = flags >= 144115188075855872 ? 1 : 0 in
  let x1 = bk_stale == 1 ? flags - 144115188075855872 : flags in
  let call_bsy = x1 >= 72057594037927936 ? 1 : 0 in
  let x2 = call_bsy == 1 ? x1 - 72057594037927936 : x1 in
  let sig_rep = x2 >= 36028797018963968 ? 1 : 0 in
  let x3 = sig_rep == 1 ? x2 - 36028797018963968 : x2 in
  let med_q = x3 >= 18014398509481984 ? 1 : 0 in
  med_q == 1 ? 90036 :
  (sig_rep == 1 ? 90037 :
  (call_bsy == 1 ? 90038 :
  (gc26_backup_stale_err(bk_stale, lt, rt, ns) == 1 ? 90039 :
    (prev >= 0 ? prev + 250000000000000000 : prev - 250000000000000000))));

fn gc26_prev_core_v11(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let x1 = flags >= 144115188075855872 ? flags - 144115188075855872 : flags in
  let x2 = x1 >= 72057594037927936 ? x1 - 72057594037927936 : x1 in
  let x3 = x2 >= 36028797018963968 ? x2 - 36028797018963968 : x2 in
  let x4 = x3 >= 18014398509481984 ? x3 - 18014398509481984 : x3 in
  let prev = gc26_prev_core_v10(lt, rt, ns, ma, pc, x4) in
  flags < 18014398509481984 || (prev >= 90001 && prev <= 90035) ? prev : gc26_v11_wrap(prev, lt, rt, ns, flags);
fn gc26_session_idle_err(sess_idle:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sess_idle == 1 && (ns - wts) > 14400 ? 1 : 0;

fn gc26_v12_wrap(prev:int, lt:int, rt:int, ns:int, flags:int) -> int =
  let sess_idle = flags >= 2305843009213693952 ? 1 : 0 in
  let y1 = sess_idle == 1 ? flags - 2305843009213693952 : flags in
  let room_arc = y1 >= 1152921504606846976 ? 1 : 0 in
  let y2 = room_arc == 1 ? y1 - 1152921504606846976 : y1 in
  let pin_lim = y2 >= 576460752303423488 ? 1 : 0 in
  let y3 = pin_lim == 1 ? y2 - 576460752303423488 : y2 in
  let clk_skew = y3 >= 288230376151711744 ? 1 : 0 in
  clk_skew == 1 ? 90040 :
  (pin_lim == 1 ? 90041 :
  (room_arc == 1 ? 90042 :
  (gc26_session_idle_err(sess_idle, lt, rt, ns) == 1 ? 90043 :
    (prev >= 0 ? prev + 225000000000000000 : prev - 225000000000000000))));

fn gc26_prev_core_v12(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int) -> int =
  let y1 = flags >= 2305843009213693952 ? flags - 2305843009213693952 : flags in
  let y2 = y1 >= 1152921504606846976 ? y1 - 1152921504606846976 : y1 in
  let y3 = y2 >= 576460752303423488 ? y2 - 576460752303423488 : y2 in
  let y4 = y3 >= 288230376151711744 ? y3 - 288230376151711744 : y3 in
  let prev = gc26_prev_core_v11(lt, rt, ns, ma, pc, y4) in
  flags < 288230376151711744 || (prev >= 90001 && prev <= 90039) ? prev : gc26_v12_wrap(prev, lt, rt, ns, flags);
fn gc26_audit_lag_err(aud_lag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    aud_lag == 1 && (ns - wts) > 28800 ? 1 : 0;

fn gc26_v13_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let aud_lag = ext_fl >= 8 ? 1 : 0 in
  let z1 = aud_lag == 1 ? ext_fl - 8 : ext_fl in
  let wh_sig = z1 >= 4 ? 1 : 0 in
  let z2 = wh_sig == 1 ? z1 - 4 : z1 in
  let e2ee_dg = z2 >= 2 ? 1 : 0 in
  let z3 = e2ee_dg == 1 ? z2 - 2 : z2 in
  let fed_den = z3 >= 1 ? 1 : 0 in
  fed_den == 1 ? 90044 :
  (e2ee_dg == 1 ? 90045 :
  (wh_sig == 1 ? 90046 :
  (gc26_audit_lag_err(aud_lag, lt, rt, ns) == 1 ? 90047 :
    (prev >= 0 ? prev + 100000000000000000 : prev - 100000000000000000))));

fn gc26_prev_core_v13(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, gc26_ext_flags:int) -> int =
  let prev = gc26_prev_core_v12(lt, rt, ns, ma, pc, flags) in
  gc26_ext_flags == 0 || (prev >= 90001 && prev <= 90043) ? prev : gc26_v13_wrap(prev, lt, rt, ns, gc26_ext_flags);
fn gc26_export_stale_err(exp_st:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    exp_st == 1 && (ns - wts) > 43200 ? 1 : 0;

fn gc26_v14_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let exp_st = ext_fl >= 128 ? 1 : 0 in
  let q1 = exp_st == 1 ? ext_fl - 128 : ext_fl in
  let gst_rev = q1 >= 64 ? 1 : 0 in
  let q2 = gst_rev == 1 ? q1 - 64 : q1 in
  let geo_den = q2 >= 32 ? 1 : 0 in
  let q3 = geo_den == 1 ? q2 - 32 : q2 in
  let dlp_blk = q3 >= 16 ? 1 : 0 in
  dlp_blk == 1 ? 90048 :
  (geo_den == 1 ? 90049 :
  (gst_rev == 1 ? 90050 :
  (gc26_export_stale_err(exp_st, lt, rt, ns) == 1 ? 90051 :
    (prev >= 0 ? prev + 25000000000000000 : prev - 25000000000000000))));

fn gc26_prev_core_v14(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let q1 = ext_flags >= 128 ? ext_flags - 128 : ext_flags in
  let q2 = q1 >= 64 ? q1 - 64 : q1 in
  let q3 = q2 >= 32 ? q2 - 32 : q2 in
  let q4 = q3 >= 16 ? q3 - 16 : q3 in
  let prev = gc26_prev_core_v13(lt, rt, ns, ma, pc, flags, q4) in
  ext_flags < 16 || (prev >= 90001 && prev <= 90047) ? prev : gc26_v14_wrap(prev, lt, rt, ns, ext_flags);
fn gc26_v15_backup_stale_err(bk_st:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    bk_st == 1 && (ns - wts) > 86400 ? 1 : 0;

fn gc26_v15_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let bk_st = ext_fl >= 2048 ? 1 : 0 in
  let r1 = bk_st == 1 ? ext_fl - 2048 : ext_fl in
  let bot_d = r1 >= 1024 ? 1 : 0 in
  let r2 = bot_d == 1 ? r1 - 1024 : r1 in
  let mq_ex = r2 >= 512 ? 1 : 0 in
  let r3 = mq_ex == 1 ? r2 - 512 : r2 in
  let ke_dis = r3 >= 256 ? 1 : 0 in
  ke_dis == 1 ? 90052 :
  (mq_ex == 1 ? 90053 :
  (bot_d == 1 ? 90054 :
  (gc26_v15_backup_stale_err(bk_st, lt, rt, ns) == 1 ? 90055 :
    (prev >= 0 ? prev + 10000000000000000 : prev - 10000000000000000))));

fn gc26_prev_core_v15(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let r1 = ext_flags >= 2048 ? ext_flags - 2048 : ext_flags in
  let r2 = r1 >= 1024 ? r1 - 1024 : r1 in
  let r3 = r2 >= 512 ? r2 - 512 : r2 in
  let r4 = r3 >= 256 ? r3 - 256 : r3 in
  let prev = gc26_prev_core_v14(lt, rt, ns, ma, pc, flags, r4) in
  ext_flags < 256 || (prev >= 90001 && prev <= 90051) ? prev : gc26_v15_wrap(prev, lt, rt, ns, ext_flags);
fn gc26_v16_retention_err(ret_st:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ret_st == 1 && (ns - wts) > 172800 ? 1 : 0;

fn gc26_v16_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let ret_st = ext_fl >= 32768 ? 1 : 0 in
  let t1 = ret_st == 1 ? ext_fl - 32768 : ext_fl in
  let grp_c = t1 >= 16384 ? 1 : 0 in
  let t2 = grp_c == 1 ? t1 - 16384 : t1 in
  let sso_r = t2 >= 8192 ? 1 : 0 in
  let t3 = sso_r == 1 ? t2 - 8192 : t2 in
  let att_f = t3 >= 4096 ? 1 : 0 in
  att_f == 1 ? 90056 :
  (sso_r == 1 ? 90057 :
  (grp_c == 1 ? 90058 :
  (gc26_v16_retention_err(ret_st, lt, rt, ns) == 1 ? 90059 :
    (prev >= 0 ? prev + 1000000000000000 : prev - 1000000000000000))));

fn gc26_prev_core_v16(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let t1 = ext_flags >= 32768 ? ext_flags - 32768 : ext_flags in
  let t2 = t1 >= 16384 ? t1 - 16384 : t1 in
  let t3 = t2 >= 8192 ? t2 - 8192 : t2 in
  let t4 = t3 >= 4096 ? t3 - 4096 : t3 in
  let prev = gc26_prev_core_v15(lt, rt, ns, ma, pc, flags, t4) in
  ext_flags < 4096 || (prev >= 90001 && prev <= 90055) ? prev : gc26_v16_wrap(prev, lt, rt, ns, ext_flags);

fn gc26_v17_session_idle_err(sid_st:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sid_st == 1 && (ns - wts) > 345600 ? 1 : 0;

fn gc26_v17_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let sid_st = ext_fl >= 524288 ? 1 : 0 in
  let u1 = sid_st == 1 ? ext_fl - 524288 : ext_fl in
  let arc_c = u1 >= 262144 ? 1 : 0 in
  let u2 = arc_c == 1 ? u1 - 262144 : u1 in
  let vcod_u = u2 >= 131072 ? 1 : 0 in
  let u3 = vcod_u == 1 ? u2 - 131072 : u2 in
  let wh_sig = u3 >= 65536 ? 1 : 0 in
  wh_sig == 1 ? 90060 :
  (vcod_u == 1 ? 90061 :
  (arc_c == 1 ? 90062 :
  (gc26_v17_session_idle_err(sid_st, lt, rt, ns) == 1 ? 90063 :
    (prev >= 0 ? prev + 250000000000000 : prev - 250000000000000))));

fn gc26_prev_core_v17(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let u1 = ext_flags >= 524288 ? ext_flags - 524288 : ext_flags in
  let u2 = u1 >= 262144 ? u1 - 262144 : u1 in
  let u3 = u2 >= 131072 ? u2 - 131072 : u2 in
  let u4 = u3 >= 65536 ? u3 - 65536 : u3 in
  let prev = gc26_prev_core_v16(lt, rt, ns, ma, pc, flags, u4) in
  ext_flags < 65536 || (prev >= 90001 && prev <= 90059) ? prev : gc26_v17_wrap(prev, lt, rt, ns, ext_flags);

fn gc26_v18_draft_stale_err(drf_st:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    drf_st == 1 && (ns - wts) > 691200 ? 1 : 0;

fn gc26_v18_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let drf_st = ext_fl >= 8388608 ? 1 : 0 in
  let v1 = drf_st == 1 ? ext_fl - 8388608 : ext_fl in
  let ten_su = v1 >= 4194304 ? 1 : 0 in
  let v2 = ten_su == 1 ? v1 - 4194304 : v1 in
  let pin_ex = v2 >= 2097152 ? 1 : 0 in
  let v3 = pin_ex == 1 ? v2 - 2097152 : v2 in
  let push_x = v3 >= 1048576 ? 1 : 0 in
  push_x == 1 ? 90064 :
  (pin_ex == 1 ? 90065 :
  (ten_su == 1 ? 90066 :
  (gc26_v18_draft_stale_err(drf_st, lt, rt, ns) == 1 ? 90067 :
    (prev >= 0 ? prev + 100000000000000 : prev - 100000000000000))));

fn gc26_prev_core_v18(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let v1 = ext_flags >= 8388608 ? ext_flags - 8388608 : ext_flags in
  let v2 = v1 >= 4194304 ? v1 - 4194304 : v1 in
  let v3 = v2 >= 2097152 ? v2 - 2097152 : v2 in
  let v4 = v3 >= 1048576 ? v3 - 1048576 : v3 in
  let prev = gc26_prev_core_v17(lt, rt, ns, ma, pc, flags, v4) in
  ext_flags < 1048576 || (prev >= 90001 && prev <= 90063) ? prev : gc26_v18_wrap(prev, lt, rt, ns, ext_flags);

fn gc26_v19_poll_closed_err(pol_cl:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    pol_cl == 1 && (ns - wts) > 1209600 ? 1 : 0;

fn gc26_v19_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let pol_cl = ext_fl >= 134217728 ? 1 : 0 in
  let w1 = pol_cl == 1 ? ext_fl - 134217728 : ext_fl in
  let cal_bl = w1 >= 67108864 ? 1 : 0 in
  let w2 = cal_bl == 1 ? w1 - 67108864 : w1 in
  let stk_bn = w2 >= 33554432 ? 1 : 0 in
  let w3 = stk_bn == 1 ? w2 - 33554432 : w2 in
  let inv_rv = w3 >= 16777216 ? 1 : 0 in
  inv_rv == 1 ? 90068 :
  (stk_bn == 1 ? 90069 :
  (cal_bl == 1 ? 90070 :
  (gc26_v19_poll_closed_err(pol_cl, lt, rt, ns) == 1 ? 90071 :
    (prev >= 0 ? prev + 25000000000000 : prev - 25000000000000))));

fn gc26_prev_core_v19(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let w1 = ext_flags >= 134217728 ? ext_flags - 134217728 : ext_flags in
  let w2 = w1 >= 67108864 ? w1 - 67108864 : w1 in
  let w3 = w2 >= 33554432 ? w2 - 33554432 : w2 in
  let w4 = w3 >= 16777216 ? w3 - 16777216 : w3 in
  let prev = gc26_prev_core_v18(lt, rt, ns, ma, pc, flags, w4) in
  ext_flags < 16777216 || (prev >= 90001 && prev <= 90067) ? prev : gc26_v19_wrap(prev, lt, rt, ns, ext_flags);

fn gc26_v20_channel_mute_err(chn_mt:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    chn_mt == 1 && (ns - wts) > 2419200 ? 1 : 0;

fn gc26_v20_wrap(prev:int, lt:int, rt:int, ns:int, ext_fl:int) -> int =
  let chn_mt = ext_fl >= 2147483648 ? 1 : 0 in
  let x1 = chn_mt == 1 ? ext_fl - 2147483648 : ext_fl in
  let dev_at = x1 >= 1073741824 ? 1 : 0 in
  let x2 = dev_at == 1 ? x1 - 1073741824 : x1 in
  let rct_rt = x2 >= 536870912 ? 1 : 0 in
  let x3 = rct_rt == 1 ? x2 - 536870912 : x2 in
  let thr_lk = x3 >= 268435456 ? 1 : 0 in
  thr_lk == 1 ? 90072 :
  (rct_rt == 1 ? 90073 :
  (dev_at == 1 ? 90074 :
  (gc26_v20_channel_mute_err(chn_mt, lt, rt, ns) == 1 ? 90075 :
    (prev >= 0 ? prev + 10000000000000 : prev - 10000000000000))));

fn gc26_prev_core_v20(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int) -> int =
  let x1 = ext_flags >= 2147483648 ? ext_flags - 2147483648 : ext_flags in
  let x2 = x1 >= 1073741824 ? x1 - 1073741824 : x1 in
  let x3 = x2 >= 536870912 ? x2 - 536870912 : x2 in
  let x4 = x3 >= 268435456 ? x3 - 268435456 : x3 in
  let prev = gc26_prev_core_v19(lt, rt, ns, ma, pc, flags, x4) in
  ext_flags < 268435456 || (prev >= 90001 && prev <= 90071) ? prev : gc26_v20_wrap(prev, lt, rt, ns, ext_flags);

fn gc26_v21_key_rot_due_err(kr_du:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    kr_du == 1 && (ns - wts) > 4838400 ? 1 : 0;

fn gc26_v21_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let kr_du = ext2_fl >= 8 ? 1 : 0 in
  let y1 = kr_du == 1 ? ext2_fl - 8 : ext2_fl in
  let br_lp = y1 >= 4 ? 1 : 0 in
  let y2 = br_lp == 1 ? y1 - 4 : y1 in
  let av_ms = y2 >= 2 ? 1 : 0 in
  let y3 = av_ms == 1 ? y2 - 2 : y2 in
  let vn_tr = y3 >= 1 ? 1 : 0 in
  vn_tr == 1 ? 90076 :
  (av_ms == 1 ? 90077 :
  (br_lp == 1 ? 90078 :
  (gc26_v21_key_rot_due_err(kr_du, lt, rt, ns) == 1 ? 90079 :
    (prev >= 0 ? prev + 2500000000000 : prev - 2500000000000))));

fn gc26_prev_core_v21(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let prev = gc26_prev_core_v20(lt, rt, ns, ma, pc, flags, ext_flags) in
  ext2_flags == 0 || (prev >= 90001 && prev <= 90075) ? prev : gc26_v21_wrap(prev, lt, rt, ns, ext2_flags);

fn gc26_v22_sync_drift_err(sy_dr:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sy_dr == 1 && (ns - wts) > 9676800 ? 1 : 0;

fn gc26_v22_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let sy_dr = ext2_fl >= 128 ? 1 : 0 in
  let z1 = sy_dr == 1 ? ext2_fl - 128 : ext2_fl in
  let ge_dn = z1 >= 64 ? 1 : 0 in
  let z2 = ge_dn == 1 ? z1 - 64 : z1 in
  let fw_lt = z2 >= 32 ? 1 : 0 in
  let z3 = fw_lt == 1 ? z2 - 32 : z2 in
  let mc_bn = z3 >= 16 ? 1 : 0 in
  mc_bn == 1 ? 90080 :
  (fw_lt == 1 ? 90081 :
  (ge_dn == 1 ? 90082 :
  (gc26_v22_sync_drift_err(sy_dr, lt, rt, ns) == 1 ? 90083 :
    (prev >= 0 ? prev + 1000000000000 : prev - 1000000000000))));

fn gc26_prev_core_v22(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let z1 = ext2_flags >= 128 ? ext2_flags - 128 : ext2_flags in
  let z2 = z1 >= 64 ? z1 - 64 : z1 in
  let z3 = z2 >= 32 ? z2 - 32 : z2 in
  let z4 = z3 >= 16 ? z3 - 16 : z3 in
  let prev = gc26_prev_core_v21(lt, rt, ns, ma, pc, flags, ext_flags, z4) in
  ext2_flags < 16 || (prev >= 90001 && prev <= 90079) ? prev : gc26_v22_wrap(prev, lt, rt, ns, ext2_flags);

fn gc26_v23_backup_age_err(bk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    bk_ag == 1 && (ns - wts) > 19353600 ? 1 : 0;

fn gc26_v23_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let bk_ag = ext2_fl >= 2048 ? 1 : 0 in
  let w1 = bk_ag == 1 ? ext2_fl - 2048 : ext2_fl in
  let mn_st = w1 >= 1024 ? 1 : 0 in
  let w2 = mn_st == 1 ? w1 - 1024 : w1 in
  let pn_lm = w2 >= 512 ? 1 : 0 in
  let w3 = pn_lm == 1 ? w2 - 512 : w2 in
  let sp_bk = w3 >= 256 ? 1 : 0 in
  sp_bk == 1 ? 90084 :
  (pn_lm == 1 ? 90085 :
  (mn_st == 1 ? 90086 :
  (gc26_v23_backup_age_err(bk_ag, lt, rt, ns) == 1 ? 90087 :
    (prev >= 0 ? prev + 200000000000 : prev - 200000000000))));

fn gc26_prev_core_v23(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let w1 = ext2_flags >= 2048 ? ext2_flags - 2048 : ext2_flags in
  let w2 = w1 >= 1024 ? w1 - 1024 : w1 in
  let w3 = w2 >= 512 ? w2 - 512 : w2 in
  let w4 = w3 >= 256 ? w3 - 256 : w3 in
  let prev = gc26_prev_core_v22(lt, rt, ns, ma, pc, flags, ext_flags, w4) in
  ext2_flags < 256 || (prev >= 90001 && prev <= 90083) ? prev : gc26_v23_wrap(prev, lt, rt, ns, ext2_flags);

fn gc26_v24_session_ttl_err(st_tl:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    st_tl == 1 && (ns - wts) > 38707200 ? 1 : 0;

fn gc26_v24_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let st_tl = ext2_fl >= 32768 ? 1 : 0 in
  let v1 = st_tl == 1 ? ext2_fl - 32768 : ext2_fl in
  let aq_fl = v1 >= 16384 ? 1 : 0 in
  let v2 = aq_fl == 1 ? v1 - 16384 : v1 in
  let bw_un = v2 >= 8192 ? 1 : 0 in
  let v3 = bw_un == 1 ? v2 - 8192 : v2 in
  let lp_dn = v3 >= 4096 ? 1 : 0 in
  lp_dn == 1 ? 90088 :
  (bw_un == 1 ? 90089 :
  (aq_fl == 1 ? 90090 :
  (gc26_v24_session_ttl_err(st_tl, lt, rt, ns) == 1 ? 90091 :
    (prev >= 0 ? prev + 20000000000 : prev - 20000000000))));

fn gc26_prev_core_v24(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let v1 = ext2_flags >= 32768 ? ext2_flags - 32768 : ext2_flags in
  let v2 = v1 >= 16384 ? v1 - 16384 : v1 in
  let v3 = v2 >= 8192 ? v2 - 8192 : v2 in
  let v4 = v3 >= 4096 ? v3 - 4096 : v3 in
  let prev = gc26_prev_core_v23(lt, rt, ns, ma, pc, flags, ext_flags, v4) in
  ext2_flags < 4096 || (prev >= 90001 && prev <= 90087) ? prev : gc26_v24_wrap(prev, lt, rt, ns, ext2_flags);

fn gc26_v25_cert_pin_age_err(cp_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    cp_ag == 1 && (ns - wts) > 77414400 ? 1 : 0;

fn gc26_v25_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let cp_ag = ext2_fl >= 524288 ? 1 : 0 in
  let u1 = cp_ag == 1 ? ext2_fl - 524288 : ext2_fl in
  let pr_ut = u1 >= 262144 ? 1 : 0 in
  let u2 = pr_ut == 1 ? u1 - 262144 : u1 in
  let cr_un = u2 >= 131072 ? 1 : 0 in
  let u3 = cr_un == 1 ? u2 - 131072 : u2 in
  let th_rv = u3 >= 65536 ? 1 : 0 in
  th_rv == 1 ? 90092 :
  (cr_un == 1 ? 90093 :
  (pr_ut == 1 ? 90094 :
  (gc26_v25_cert_pin_age_err(cp_ag, lt, rt, ns) == 1 ? 90095 :
    (prev >= 0 ? prev + 2000000000 : prev - 2000000000))));

fn gc26_prev_core_v25(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let u1 = ext2_flags >= 524288 ? ext2_flags - 524288 : ext2_flags in
  let u2 = u1 >= 262144 ? u1 - 262144 : u1 in
  let u3 = u2 >= 131072 ? u2 - 131072 : u2 in
  let u4 = u3 >= 65536 ? u3 - 65536 : u3 in
  let prev = gc26_prev_core_v24(lt, rt, ns, ma, pc, flags, ext_flags, u4) in
  ext2_flags < 65536 || (prev >= 90001 && prev <= 90091) ? prev : gc26_v25_wrap(prev, lt, rt, ns, ext2_flags);

fn gc26_v26_audit_chain_age_err(ac_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ac_ag == 1 && (ns - wts) > 154828800 ? 1 : 0;

fn gc26_v26_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let ac_ag = ext2_fl >= 8388608 ? 1 : 0 in
  let t1 = ac_ag == 1 ? ext2_fl - 8388608 : ext2_fl in
  let vn_tc = t1 >= 4194304 ? 1 : 0 in
  let t2 = vn_tc == 1 ? t1 - 4194304 : t1 in
  let gi_rv = t2 >= 2097152 ? 1 : 0 in
  let t3 = gi_rv == 1 ? t2 - 2097152 : t2 in
  let si_st = t3 >= 1048576 ? 1 : 0 in
  si_st == 1 ? 90096 :
  (gi_rv == 1 ? 90097 :
  (vn_tc == 1 ? 90098 :
  (gc26_v26_audit_chain_age_err(ac_ag, lt, rt, ns) == 1 ? 90099 :
    (prev >= 0 ? prev + 200000000 : prev - 200000000))));

fn gc26_prev_core_v26(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let t1 = ext2_flags >= 8388608 ? ext2_flags - 8388608 : ext2_flags in
  let t2 = t1 >= 4194304 ? t1 - 4194304 : t1 in
  let t3 = t2 >= 2097152 ? t2 - 2097152 : t2 in
  let t4 = t3 >= 1048576 ? t3 - 1048576 : t3 in
  let prev = gc26_prev_core_v25(lt, rt, ns, ma, pc, flags, ext_flags, t4) in
  ext2_flags < 1048576 || (prev >= 90001 && prev <= 90095) ? prev : gc26_v26_wrap(prev, lt, rt, ns, ext2_flags);

fn gc27_v27_key_epoch_age_err(ke_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ke_ag == 1 && (ns - wts) > 309657600 ? 1 : 0;

fn gc27_v27_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let ke_ag = ext2_fl >= 134217728 ? 1 : 0 in
  let s1 = ke_ag == 1 ? ext2_fl - 134217728 : ext2_fl in
  let ab_ms = s1 >= 67108864 ? 1 : 0 in
  let s2 = ab_ms == 1 ? s1 - 67108864 : s1 in
  let bw_us = s2 >= 33554432 ? 1 : 0 in
  let s3 = bw_us == 1 ? s2 - 33554432 : s2 in
  let sp_cp = s3 >= 16777216 ? 1 : 0 in
  sp_cp == 1 ? 90100 :
  (bw_us == 1 ? 90101 :
  (ab_ms == 1 ? 90102 :
  (gc27_v27_key_epoch_age_err(ke_ag, lt, rt, ns) == 1 ? 90103 :
    (prev >= 0 ? prev + 20000000 : prev - 20000000))));

fn gc27_prev_core_v27(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let s1 = ext2_flags >= 134217728 ? ext2_flags - 134217728 : ext2_flags in
  let s2 = s1 >= 67108864 ? s1 - 67108864 : s1 in
  let s3 = s2 >= 33554432 ? s2 - 33554432 : s2 in
  let s4 = s3 >= 16777216 ? s3 - 16777216 : s3 in
  let prev = gc26_prev_core_v26(lt, rt, ns, ma, pc, flags, ext_flags, s4) in
  ext2_flags < 16777216 || (prev >= 90001 && prev <= 90099) ? prev : gc27_v27_wrap(prev, lt, rt, ns, ext2_flags);

fn gc28_v28_relay_lease_age_err(rl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    rl_ag == 1 && (ns - wts) > 619315200 ? 1 : 0;

fn gc28_v28_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let rl_ag = ext2_fl >= 2147483648 ? 1 : 0 in
  let r1 = rl_ag == 1 ? ext2_fl - 2147483648 : ext2_fl in
  let df_mm = r1 >= 1073741824 ? 1 : 0 in
  let r2 = df_mm == 1 ? r1 - 1073741824 : r1 in
  let tl_cf = r2 >= 536870912 ? 1 : 0 in
  let r3 = tl_cf == 1 ? r2 - 536870912 : r2 in
  let pt_ex = r3 >= 268435456 ? 1 : 0 in
  pt_ex == 1 ? 90104 :
  (tl_cf == 1 ? 90105 :
  (df_mm == 1 ? 90106 :
  (gc28_v28_relay_lease_age_err(rl_ag, lt, rt, ns) == 1 ? 90107 :
    (prev >= 0 ? prev + 2000000 : prev - 2000000))));

fn gc28_prev_core_v28(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let r1 = ext2_flags >= 2147483648 ? ext2_flags - 2147483648 : ext2_flags in
  let r2 = r1 >= 1073741824 ? r1 - 1073741824 : r1 in
  let r3 = r2 >= 536870912 ? r2 - 536870912 : r2 in
  let r4 = r3 >= 268435456 ? r3 - 268435456 : r3 in
  let prev = gc27_prev_core_v27(lt, rt, ns, ma, pc, flags, ext_flags, r4) in
  ext2_flags < 268435456 || (prev >= 90001 && prev <= 90103) ? prev : gc28_v28_wrap(prev, lt, rt, ns, ext2_flags);

fn gc29_v29_federation_ttl_err(ft_tl:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ft_tl == 1 && (ns - wts) > 1238630400 ? 1 : 0;

fn gc29_v29_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let ft_tl = ext2_fl >= 34359738368 ? 1 : 0 in
  let q1 = ft_tl == 1 ? ext2_fl - 34359738368 : ext2_fl in
  let mc_dn = q1 >= 17179869184 ? 1 : 0 in
  let q2 = mc_dn == 1 ? q1 - 17179869184 : q1 in
  let rs_ex = q2 >= 8589934592 ? 1 : 0 in
  let q3 = rs_ex == 1 ? q2 - 8589934592 : q2 in
  let ss_pd = q3 >= 4294967296 ? 1 : 0 in
  ss_pd == 1 ? 90108 :
  (rs_ex == 1 ? 90109 :
  (mc_dn == 1 ? 90110 :
  (gc29_v29_federation_ttl_err(ft_tl, lt, rt, ns) == 1 ? 90111 :
    (prev >= 0 ? prev + 200000 : prev - 200000))));

fn gc29_prev_core_v29(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let q1 = ext2_flags >= 34359738368 ? ext2_flags - 34359738368 : ext2_flags in
  let q2 = q1 >= 17179869184 ? q1 - 17179869184 : q1 in
  let q3 = q2 >= 8589934592 ? q2 - 8589934592 : q2 in
  let q4 = q3 >= 4294967296 ? q3 - 4294967296 : q3 in
  let prev = gc28_prev_core_v28(lt, rt, ns, ma, pc, flags, ext_flags, q4) in
  ext2_flags < 4294967296 || (prev >= 90001 && prev <= 90107) ? prev : gc29_v29_wrap(prev, lt, rt, ns, ext2_flags);

fn gc30_v30_archive_seal_age_err(as_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    as_ag == 1 && (ns - wts) > 2477260800 ? 1 : 0;

fn gc30_v30_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let as_ag = ext2_fl >= 549755813888 ? 1 : 0 in
  let p1 = as_ag == 1 ? ext2_fl - 549755813888 : ext2_fl in
  let ep_us = p1 >= 274877906944 ? 1 : 0 in
  let p2 = ep_us == 1 ? p1 - 274877906944 : p1 in
  let pv_dp = p2 >= 137438953472 ? 1 : 0 in
  let p3 = pv_dp == 1 ? p2 - 137438953472 : p2 in
  let ba_dn = p3 >= 68719476736 ? 1 : 0 in
  ba_dn == 1 ? 90112 :
  (pv_dp == 1 ? 90113 :
  (ep_us == 1 ? 90114 :
  (gc30_v30_archive_seal_age_err(as_ag, lt, rt, ns) == 1 ? 90115 :
    (prev >= 0 ? prev + 20000 : prev - 20000))));

fn gc30_prev_core_v30(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let p1 = ext2_flags >= 549755813888 ? ext2_flags - 549755813888 : ext2_flags in
  let p2 = p1 >= 274877906944 ? p1 - 274877906944 : p1 in
  let p3 = p2 >= 137438953472 ? p2 - 137438953472 : p2 in
  let p4 = p3 >= 68719476736 ? p3 - 68719476736 : p3 in
  let prev = gc29_prev_core_v29(lt, rt, ns, ma, pc, flags, ext_flags, p4) in
  ext2_flags < 68719476736 || (prev >= 90001 && prev <= 90111) ? prev : gc30_v30_wrap(prev, lt, rt, ns, ext2_flags);

fn gc31_v31_device_attest_age_err(da_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    da_ag == 1 && (ns - wts) > 4954521600 ? 1 : 0;

fn gc31_v31_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let da_ag = ext2_fl >= 8796093022208 ? 1 : 0 in
  let o1 = da_ag == 1 ? ext2_fl - 8796093022208 : ext2_fl in
  let ah_mm = o1 >= 4398046511104 ? 1 : 0 in
  let o2 = ah_mm == 1 ? o1 - 4398046511104 : o1 in
  let lp_bl = o2 >= 2199023255552 ? 1 : 0 in
  let o3 = lp_bl == 1 ? o2 - 2199023255552 : o2 in
  let vr_oc = o3 >= 1099511627776 ? 1 : 0 in
  vr_oc == 1 ? 90116 :
  (lp_bl == 1 ? 90117 :
  (ah_mm == 1 ? 90118 :
  (gc31_v31_device_attest_age_err(da_ag, lt, rt, ns) == 1 ? 90119 :
    (prev >= 0 ? prev + 2000 : prev - 2000))));

fn gc31_prev_core_v31(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let o1 = ext2_flags >= 8796093022208 ? ext2_flags - 8796093022208 : ext2_flags in
  let o2 = o1 >= 4398046511104 ? o1 - 4398046511104 : o1 in
  let o3 = o2 >= 2199023255552 ? o2 - 2199023255552 : o2 in
  let o4 = o3 >= 1099511627776 ? o3 - 1099511627776 : o3 in
  let prev = gc30_prev_core_v30(lt, rt, ns, ma, pc, flags, ext_flags, o4) in
  ext2_flags < 1099511627776 || (prev >= 90001 && prev <= 90115) ? prev : gc31_v31_wrap(prev, lt, rt, ns, ext2_flags);

fn gc32_v32_key_backup_age_err(kb_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    kb_ag == 1 && (ns - wts) > 9909043200 ? 1 : 0;

fn gc32_v32_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let kb_ag = ext2_fl >= 140737488355328 ? 1 : 0 in
  let n1 = kb_ag == 1 ? ext2_fl - 140737488355328 : ext2_fl in
  let tp_qt = n1 >= 70368744177664 ? 1 : 0 in
  let n2 = tp_qt == 1 ? n1 - 70368744177664 : n1 in
  let sp_rv = n2 >= 35184372088832 ? 1 : 0 in
  let n3 = sp_rv == 1 ? n2 - 35184372088832 : n2 in
  let vb_to = n3 >= 17592186044416 ? 1 : 0 in
  vb_to == 1 ? 90120 :
  (sp_rv == 1 ? 90121 :
  (tp_qt == 1 ? 90122 :
  (gc32_v32_key_backup_age_err(kb_ag, lt, rt, ns) == 1 ? 90123 :
    (prev >= 0 ? prev + 200 : prev - 200))));

fn gc32_prev_core_v32(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let n1 = ext2_flags >= 140737488355328 ? ext2_flags - 140737488355328 : ext2_flags in
  let n2 = n1 >= 70368744177664 ? n1 - 70368744177664 : n1 in
  let n3 = n2 >= 35184372088832 ? n2 - 35184372088832 : n2 in
  let n4 = n3 >= 17592186044416 ? n3 - 17592186044416 : n3 in
  let prev = gc31_prev_core_v31(lt, rt, ns, ma, pc, flags, ext_flags, n4) in
  ext2_flags < 17592186044416 || (prev >= 90001 && prev <= 90119) ? prev : gc32_v32_wrap(prev, lt, rt, ns, ext2_flags);

fn gc33_v33_ratchet_token_age_err(rt_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    rt_ag == 1 && (ns - wts) > 19818086400 ? 1 : 0;

fn gc33_v33_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let rt_ag = ext2_fl >= 2251799813685248 ? 1 : 0 in
  let m1 = rt_ag == 1 ? ext2_fl - 2251799813685248 : ext2_fl in
  let sm_rj = m1 >= 1125899906842624 ? 1 : 0 in
  let m2 = sm_rj == 1 ? m1 - 1125899906842624 : m1 in
  let gd_ex = m2 >= 562949953421312 ? 1 : 0 in
  let m3 = gd_ex == 1 ? m2 - 562949953421312 : m2 in
  let cm_bl = m3 >= 281474976710656 ? 1 : 0 in
  cm_bl == 1 ? 90124 :
  (gd_ex == 1 ? 90125 :
  (sm_rj == 1 ? 90126 :
  (gc33_v33_ratchet_token_age_err(rt_ag, lt, rt, ns) == 1 ? 90127 :
    (prev >= 0 ? prev + 20 : prev - 20))));

fn gc33_prev_core_v33(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let m1 = ext2_flags >= 2251799813685248 ? ext2_flags - 2251799813685248 : ext2_flags in
  let m2 = m1 >= 1125899906842624 ? m1 - 1125899906842624 : m1 in
  let m3 = m2 >= 562949953421312 ? m2 - 562949953421312 : m2 in
  let m4 = m3 >= 281474976710656 ? m3 - 281474976710656 : m3 in
  let prev = gc32_prev_core_v32(lt, rt, ns, ma, pc, flags, ext_flags, m4) in
  ext2_flags < 281474976710656 || (prev >= 90001 && prev <= 90123) ? prev : gc33_v33_wrap(prev, lt, rt, ns, ext2_flags);

fn gc34_v34_session_bundle_age_err(sb_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sb_ag == 1 && (ns - wts) > 39636172800 ? 1 : 0;

fn gc34_v34_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let sb_ag = ext2_fl >= 36028797018963968 ? 1 : 0 in
  let l1 = sb_ag == 1 ? ext2_fl - 36028797018963968 : ext2_fl in
  let at_ex = l1 >= 18014398509481984 ? 1 : 0 in
  let l2 = at_ex == 1 ? l1 - 18014398509481984 : l1 in
  let vc_dr = l2 >= 9007199254740992 ? 1 : 0 in
  let l3 = vc_dr == 1 ? l2 - 9007199254740992 : l2 in
  let pb_dn = l3 >= 4503599627370496 ? 1 : 0 in
  pb_dn == 1 ? 90128 :
  (vc_dr == 1 ? 90129 :
  (at_ex == 1 ? 90130 :
  (gc34_v34_session_bundle_age_err(sb_ag, lt, rt, ns) == 1 ? 90131 :
    (prev >= 0 ? prev + 2 : prev - 2))));

fn gc34_prev_core_v34(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let l1 = ext2_flags >= 36028797018963968 ? ext2_flags - 36028797018963968 : ext2_flags in
  let l2 = l1 >= 18014398509481984 ? l1 - 18014398509481984 : l1 in
  let l3 = l2 >= 9007199254740992 ? l2 - 9007199254740992 : l2 in
  let l4 = l3 >= 4503599627370496 ? l3 - 4503599627370496 : l3 in
  let prev = gc33_prev_core_v33(lt, rt, ns, ma, pc, flags, ext_flags, l4) in
  ext2_flags < 4503599627370496 || (prev >= 90001 && prev <= 90127) ? prev : gc34_v34_wrap(prev, lt, rt, ns, ext2_flags);

fn gc35_v35_device_key_age_err(dk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    dk_ag == 1 && (ns - wts) > 79272345600 ? 1 : 0;

fn gc35_v35_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let dk_ag = ext2_fl >= 576460752303423488 ? 1 : 0 in
  let k1 = dk_ag == 1 ? ext2_fl - 576460752303423488 : ext2_fl in
  let sg_ex = k1 >= 288230376151711744 ? 1 : 0 in
  let k2 = sg_ex == 1 ? k1 - 288230376151711744 : k1 in
  let mr_rj = k2 >= 144115188075855872 ? 1 : 0 in
  let k3 = mr_rj == 1 ? k2 - 144115188075855872 : k2 in
  let cl_dr = k3 >= 72057594037927936 ? 1 : 0 in
  cl_dr == 1 ? 90132 :
  (mr_rj == 1 ? 90133 :
  (sg_ex == 1 ? 90134 :
  (gc35_v35_device_key_age_err(dk_ag, lt, rt, ns) == 1 ? 90135 :
    (prev >= 0 ? prev + 1 : prev - 1))));

fn gc35_prev_core_v35(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let k1 = ext2_flags >= 576460752303423488 ? ext2_flags - 576460752303423488 : ext2_flags in
  let k2 = k1 >= 288230376151711744 ? k1 - 288230376151711744 : k1 in
  let k3 = k2 >= 144115188075855872 ? k2 - 144115188075855872 : k2 in
  let k4 = k3 >= 72057594037927936 ? k3 - 72057594037927936 : k3 in
  let prev = gc34_prev_core_v34(lt, rt, ns, ma, pc, flags, ext_flags, k4) in
  ext2_flags < 72057594037927936 || (prev >= 90001 && prev <= 90131) ? prev : gc35_v35_wrap(prev, lt, rt, ns, ext2_flags);

fn gc36_v36_epoch_proof_age_err(ep_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ep_ag == 1 && (ns - wts) > 158544691200 ? 1 : 0;

fn gc36_v36_peer_skew_err(ep_ag:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    ep_ag == 1 && diff > 86400 ? 1 : 0;

fn gc36_v36_wrap(prev:int, lt:int, rt:int, ns:int, ext2_fl:int) -> int =
  let ep_ag = ext2_fl >= 4611686018427387904 ? 1 : 0 in
  let j1 = ep_ag == 1 ? ext2_fl - 4611686018427387904 : ext2_fl in
  let va_rj = j1 >= 2305843009213693952 ? 1 : 0 in
  let j2 = va_rj == 1 ? j1 - 2305843009213693952 : j1 in
  let cs_dn = j2 >= 1152921504606846976 ? 1 : 0 in
  cs_dn == 1 ? 90136 :
  (va_rj == 1 ? 90137 :
  (gc36_v36_epoch_proof_age_err(ep_ag, lt, rt, ns) == 1 ? 90138 :
  (gc36_v36_peer_skew_err(ep_ag, lt, rt) == 1 ? 90139 :
    prev)));

fn gc36_prev_core_v36(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int) -> int =
  let j1 = ext2_flags >= 4611686018427387904 ? ext2_flags - 4611686018427387904 : ext2_flags in
  let j2 = j1 >= 2305843009213693952 ? j1 - 2305843009213693952 : j1 in
  let j3 = j2 >= 1152921504606846976 ? j2 - 1152921504606846976 : j2 in
  let prev = gc35_prev_core_v35(lt, rt, ns, ma, pc, flags, ext_flags, j3) in
  ext2_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90135) ? prev : gc36_v36_wrap(prev, lt, rt, ns, ext2_flags);

// GreenChat Unified Core v37 (GC-RELEASE-V36)
// Extends ABI to 9 scalars (--scalars 9) introducing gc15_ext_flags (ext3_flags)
// bits 0..3 (error codes 90140..90143), flat fn, zero / or %, zero int64 overflow:
//   bit 0 (1): shard_route_denied (sr_dn) -> 90140 (fail-closed)
//   bit 1 (2): key_wrap_rejected (kw_rj) -> 90141 (fail-closed)
//   bit 2 (4): gc37_v37_ledger_anchor_age_err (la_ag) -> 90142 (ns - max(lt, rt) > 317089382400)
//   bit 3 (8): gc37_v37_quorum_skew_err (qs_sk) -> 90143 (|lt - rt| > 43200)

fn gc37_v37_ledger_anchor_age_err(la_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    la_ag == 1 && (ns - wts) > 317089382400 ? 1 : 0;

fn gc37_v37_quorum_skew_err(qs_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    qs_sk == 1 && diff > 43200 ? 1 : 0;

fn gc37_v37_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let qs_sk = ext3_fl >= 8 ? 1 : 0 in
  let h1 = qs_sk == 1 ? ext3_fl - 8 : ext3_fl in
  let la_ag = h1 >= 4 ? 1 : 0 in
  let h2 = la_ag == 1 ? h1 - 4 : h1 in
  let kw_rj = h2 >= 2 ? 1 : 0 in
  let h3 = kw_rj == 1 ? h2 - 2 : h2 in
  let sr_dn = h3 >= 1 ? 1 : 0 in
  sr_dn == 1 ? 90140 :
  (kw_rj == 1 ? 90141 :
  (gc37_v37_ledger_anchor_age_err(la_ag, lt, rt, ns) == 1 ? 90142 :
  (gc37_v37_quorum_skew_err(qs_sk, lt, rt) == 1 ? 90143 :
    prev)));

fn gc37_prev_core_v37(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let prev = gc36_prev_core_v36(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags) in
  ext3_flags <= 0 || (prev >= 90001 && prev <= 90139) ? prev : gc37_v37_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v38 (GC-RELEASE-V37)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 4..7 (error codes 90144..90147):
//   bit 4 (16):  route_attest_denied (ra_dn) -> 90144 (fail-closed)
//   bit 5 (32):  cipher_epoch_stale (ce_st) -> 90145 (fail-closed)
//   bit 6 (64):  presence_proof_revoked (pp_rv) -> 90146 (fail-closed)
//   bit 7 (128): gc38_v38_receipt_anchor_age_err (rc_ag) -> 90147 (ns - max(lt, rt) > 634178764800)

fn gc38_v38_receipt_anchor_age_err(rc_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    rc_ag == 1 && (ns - wts) > 634178764800 ? 1 : 0;

fn gc38_v38_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let rc_ag = ext3_fl >= 128 ? 1 : 0 in
  let g1 = rc_ag == 1 ? ext3_fl - 128 : ext3_fl in
  let pp_rv = g1 >= 64 ? 1 : 0 in
  let g2 = pp_rv == 1 ? g1 - 64 : g1 in
  let ce_st = g2 >= 32 ? 1 : 0 in
  let g3 = ce_st == 1 ? g2 - 32 : g2 in
  let ra_dn = g3 >= 16 ? 1 : 0 in
  ra_dn == 1 ? 90144 :
  (ce_st == 1 ? 90145 :
  (pp_rv == 1 ? 90146 :
  (gc38_v38_receipt_anchor_age_err(rc_ag, lt, rt, ns) == 1 ? 90147 :
    prev)));

fn gc38_prev_core_v38(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let g1 = ext3_flags >= 128 ? ext3_flags - 128 : ext3_flags in
  let g2 = g1 >= 64 ? g1 - 64 : g1 in
  let g3 = g2 >= 32 ? g2 - 32 : g2 in
  let g4 = g3 >= 16 ? g3 - 16 : g3 in
  let prev = gc37_prev_core_v37(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, g4) in
  ext3_flags < 16 || (prev >= 90001 && prev <= 90143) ? prev : gc38_v38_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v39 (GC-RELEASE-V38)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 8..11 (error codes 90148..90151):
//   bit 8  (256):  sync_quorum_revoked (sq_rv) -> 90148 (fail-closed)
//   bit 9  (512):  media_key_expired (mk_ex) -> 90149 (fail-closed)
//   bit 10 (1024): relay_pin_mismatch (rp_mm) -> 90150 (fail-closed)
//   bit 11 (2048): gc39_v39_attest_anchor_age_err (aa_ag) -> 90151 (ns - max(lt, rt) > 1268357529600)

fn gc39_v39_attest_anchor_age_err(aa_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    aa_ag == 1 && (ns - wts) > 1268357529600 ? 1 : 0;

fn gc39_v39_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let aa_ag = ext3_fl >= 2048 ? 1 : 0 in
  let f1 = aa_ag == 1 ? ext3_fl - 2048 : ext3_fl in
  let rp_mm = f1 >= 1024 ? 1 : 0 in
  let f2 = rp_mm == 1 ? f1 - 1024 : f1 in
  let mk_ex = f2 >= 512 ? 1 : 0 in
  let f3 = mk_ex == 1 ? f2 - 512 : f2 in
  let sq_rv = f3 >= 256 ? 1 : 0 in
  sq_rv == 1 ? 90148 :
  (mk_ex == 1 ? 90149 :
  (rp_mm == 1 ? 90150 :
  (gc39_v39_attest_anchor_age_err(aa_ag, lt, rt, ns) == 1 ? 90151 :
    prev)));

fn gc39_prev_core_v39(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let f1 = ext3_flags >= 2048 ? ext3_flags - 2048 : ext3_flags in
  let f2 = f1 >= 1024 ? f1 - 1024 : f1 in
  let f3 = f2 >= 512 ? f2 - 512 : f2 in
  let f4 = f3 >= 256 ? f3 - 256 : f3 in
  let prev = gc38_prev_core_v38(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, f4) in
  ext3_flags < 256 || (prev >= 90001 && prev <= 90147) ? prev : gc39_v39_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v40 (GC-RELEASE-V39)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 12..15 (error codes 90152..90155):
//   bit 12 (4096):  group_key_revoked (gk_rv) -> 90152 (fail-closed)
//   bit 13 (8192):  sender_cert_expired (sc_ex) -> 90153 (fail-closed)
//   bit 14 (16384): device_attest_mismatch (da_mm) -> 90154 (fail-closed)
//   bit 15 (32768): gc40_v40_quorum_anchor_age_err (qa_ag) -> 90155 (ns - max(lt, rt) > 2536715059200)

fn gc40_v40_quorum_anchor_age_err(qa_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    qa_ag == 1 && (ns - wts) > 2536715059200 ? 1 : 0;

fn gc40_v40_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let qa_ag = ext3_fl >= 32768 ? 1 : 0 in
  let e1 = qa_ag == 1 ? ext3_fl - 32768 : ext3_fl in
  let da_mm = e1 >= 16384 ? 1 : 0 in
  let e2 = da_mm == 1 ? e1 - 16384 : e1 in
  let sc_ex = e2 >= 8192 ? 1 : 0 in
  let e3 = sc_ex == 1 ? e2 - 8192 : e2 in
  let gk_rv = e3 >= 4096 ? 1 : 0 in
  gk_rv == 1 ? 90152 :
  (sc_ex == 1 ? 90153 :
  (da_mm == 1 ? 90154 :
  (gc40_v40_quorum_anchor_age_err(qa_ag, lt, rt, ns) == 1 ? 90155 :
    prev)));

fn gc40_prev_core_v40(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let e1 = ext3_flags >= 32768 ? ext3_flags - 32768 : ext3_flags in
  let e2 = e1 >= 16384 ? e1 - 16384 : e1 in
  let e3 = e2 >= 8192 ? e2 - 8192 : e2 in
  let e4 = e3 >= 4096 ? e3 - 4096 : e3 in
  let prev = gc39_prev_core_v39(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, e4) in
  ext3_flags < 4096 || (prev >= 90001 && prev <= 90147) ? prev :
  (prev >= 90148 && prev <= 90151 ? prev : gc40_v40_wrap(prev, lt, rt, ns, ext3_flags));

// GreenChat Unified Core v41 (GC-RELEASE-V40)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 16..19 (error codes 90156..90159):
//   bit 16 (65536):  audit_chain_revoked (ac_rv) -> 90156 (fail-closed)
//   bit 17 (131072): backup_key_expired (bk_ex) -> 90157 (fail-closed)
//   bit 18 (262144): federation_pin_mismatch (fp_mm) -> 90158 (fail-closed)
//   bit 19 (524288): gc41_v41_session_anchor_age_err (sa_ag) -> 90159 (ns - max(lt, rt) > 5073430118400)

fn gc41_v41_session_anchor_age_err(sa_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sa_ag == 1 && (ns - wts) > 5073430118400 ? 1 : 0;

fn gc41_v41_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let sa_ag = ext3_fl >= 524288 ? 1 : 0 in
  let d1 = sa_ag == 1 ? ext3_fl - 524288 : ext3_fl in
  let fp_mm = d1 >= 262144 ? 1 : 0 in
  let d2 = fp_mm == 1 ? d1 - 262144 : d1 in
  let bk_ex = d2 >= 131072 ? 1 : 0 in
  let d3 = bk_ex == 1 ? d2 - 131072 : d2 in
  let ac_rv = d3 >= 65536 ? 1 : 0 in
  ac_rv == 1 ? 90156 :
  (bk_ex == 1 ? 90157 :
  (fp_mm == 1 ? 90158 :
  (gc41_v41_session_anchor_age_err(sa_ag, lt, rt, ns) == 1 ? 90159 :
    prev)));

fn gc41_prev_core_v41(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let d1 = ext3_flags >= 524288 ? ext3_flags - 524288 : ext3_flags in
  let d2 = d1 >= 262144 ? d1 - 262144 : d1 in
  let d3 = d2 >= 131072 ? d2 - 131072 : d2 in
  let d4 = d3 >= 65536 ? d3 - 65536 : d3 in
  let prev = gc40_prev_core_v40(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, d4) in
  ext3_flags < 65536 || (prev >= 90001 && prev <= 90155) ? prev :
  gc41_v41_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v42 (GC-RELEASE-V41)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 20..23 (error codes 90160..90163):
//   bit 20 (1048576): sync_bridge_revoked (sb_rv) -> 90160 (fail-closed)
//   bit 21 (2097152): ratchet_root_expired (rr_ex) -> 90161 (fail-closed)
//   bit 22 (4194304): mesh_seal_mismatch (ms_mm) -> 90162 (fail-closed)
//   bit 23 (8388608): gc42_v42_bridge_anchor_age_err (ba_ag) -> 90163 (ns - max(lt, rt) > 10146860236800)

fn gc42_v42_bridge_anchor_age_err(ba_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ba_ag == 1 && (ns - wts) > 10146860236800 ? 1 : 0;

fn gc42_v42_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let ba_ag = ext3_fl >= 8388608 ? 1 : 0 in
  let c1 = ba_ag == 1 ? ext3_fl - 8388608 : ext3_fl in
  let ms_mm = c1 >= 4194304 ? 1 : 0 in
  let c2 = ms_mm == 1 ? c1 - 4194304 : c1 in
  let rr_ex = c2 >= 2097152 ? 1 : 0 in
  let c3 = rr_ex == 1 ? c2 - 2097152 : c2 in
  let sb_rv = c3 >= 1048576 ? 1 : 0 in
  sb_rv == 1 ? 90160 :
  (rr_ex == 1 ? 90161 :
  (ms_mm == 1 ? 90162 :
  (gc42_v42_bridge_anchor_age_err(ba_ag, lt, rt, ns) == 1 ? 90163 :
    prev)));

fn gc42_prev_core_v42(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let c1 = ext3_flags >= 8388608 ? ext3_flags - 8388608 : ext3_flags in
  let c2 = c1 >= 4194304 ? c1 - 4194304 : c1 in
  let c3 = c2 >= 2097152 ? c2 - 2097152 : c2 in
  let c4 = c3 >= 1048576 ? c3 - 1048576 : c3 in
  let prev = gc41_prev_core_v41(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, c4) in
  ext3_flags < 1048576 || (prev >= 90001 && prev <= 90159) ? prev :
  gc42_v42_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v43 (GC-RELEASE-V42)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 24..27 (error codes 90164..90167):
//   bit 24 (16777216): key_wrap_revoked (kw_rv) -> 90164 (fail-closed)
//   bit 25 (33554432): transport_epoch_expired (te_ex) -> 90165 (fail-closed)
//   bit 26 (67108864): quorum_hash_mismatch (qh_mm) -> 90166 (fail-closed)
//   bit 27 (134217728): gc43_v43_relay_anchor_age_err (rl_ag) -> 90167 (ns - max(lt, rt) > 20293720473600)

fn gc43_v43_relay_anchor_age_err(rl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    rl_ag == 1 && (ns - wts) > 20293720473600 ? 1 : 0;

fn gc43_v43_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let rl_ag = ext3_fl >= 134217728 ? 1 : 0 in
  let b1 = rl_ag == 1 ? ext3_fl - 134217728 : ext3_fl in
  let qh_mm = b1 >= 67108864 ? 1 : 0 in
  let b2 = qh_mm == 1 ? b1 - 67108864 : b1 in
  let te_ex = b2 >= 33554432 ? 1 : 0 in
  let b3 = te_ex == 1 ? b2 - 33554432 : b2 in
  let kw_rv = b3 >= 16777216 ? 1 : 0 in
  kw_rv == 1 ? 90164 :
  (te_ex == 1 ? 90165 :
  (qh_mm == 1 ? 90166 :
  (gc43_v43_relay_anchor_age_err(rl_ag, lt, rt, ns) == 1 ? 90167 :
    prev)));

fn gc43_prev_core_v43(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let b1 = ext3_flags >= 134217728 ? ext3_flags - 134217728 : ext3_flags in
  let b2 = b1 >= 67108864 ? b1 - 67108864 : b1 in
  let b3 = b2 >= 33554432 ? b2 - 33554432 : b2 in
  let b4 = b3 >= 16777216 ? b3 - 16777216 : b3 in
  let prev = gc42_prev_core_v42(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, b4) in
  ext3_flags < 16777216 || (prev >= 90001 && prev <= 90163) ? prev :
  gc43_v43_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v44 (GC-RELEASE-V43)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 28..31 (error codes 90168..90171):
//   bit 28 (268435456): session_cert_revoked (sc_rv) -> 90168 (fail-closed)
//   bit 29 (536870912): media_key_expired (mk_ex) -> 90169 (fail-closed)
//   bit 30 (1073741824): channel_seal_mismatch (cs_mm) -> 90170 (fail-closed)
//   bit 31 (2147483648): gc44_v44_federation_anchor_age_err (fa_ag) -> 90171 (ns - max(lt, rt) > 40587440947200)

fn gc44_v44_federation_anchor_age_err(fa_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    fa_ag == 1 && (ns - wts) > 40587440947200 ? 1 : 0;

fn gc44_v44_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let fa_ag = ext3_fl >= 2147483648 ? 1 : 0 in
  let a1 = fa_ag == 1 ? ext3_fl - 2147483648 : ext3_fl in
  let cs_mm = a1 >= 1073741824 ? 1 : 0 in
  let a2 = cs_mm == 1 ? a1 - 1073741824 : a1 in
  let mk_ex = a2 >= 536870912 ? 1 : 0 in
  let a3 = mk_ex == 1 ? a2 - 536870912 : a2 in
  let sc_rv = a3 >= 268435456 ? 1 : 0 in
  sc_rv == 1 ? 90168 :
  (mk_ex == 1 ? 90169 :
  (cs_mm == 1 ? 90170 :
  (gc44_v44_federation_anchor_age_err(fa_ag, lt, rt, ns) == 1 ? 90171 :
    prev)));

fn gc44_prev_core_v44(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let a1 = ext3_flags >= 2147483648 ? ext3_flags - 2147483648 : ext3_flags in
  let a2 = a1 >= 1073741824 ? a1 - 1073741824 : a1 in
  let a3 = a2 >= 536870912 ? a2 - 536870912 : a2 in
  let a4 = a3 >= 268435456 ? a3 - 268435456 : a3 in
  let prev = gc43_prev_core_v43(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, a4) in
  ext3_flags < 268435456 || (prev >= 90001 && prev <= 90167) ? prev :
  gc44_v44_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v45 (GC-RELEASE-V44)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 32..35 (error codes 90172..90175):
//   bit 32 (4294967296): relay_pin_revoked (rp_rv) -> 90172 (fail-closed)
//   bit 33 (8589934592): anchor_cert_expired (ac_ex) -> 90173 (fail-closed)
//   bit 34 (17179869184): sync_digest_mismatch (sd_mm) -> 90174 (fail-closed)
//   bit 35 (34359738368): gc45_v45_mesh_anchor_age_err (ma_ag) -> 90175 (ns - max(lt, rt) > 81174881894400)

fn gc45_v45_mesh_anchor_age_err(ma_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ma_ag == 1 && (ns - wts) > 81174881894400 ? 1 : 0;

fn gc45_v45_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let ma_ag = ext3_fl >= 34359738368 ? 1 : 0 in
  let m1 = ma_ag == 1 ? ext3_fl - 34359738368 : ext3_fl in
  let sd_mm = m1 >= 17179869184 ? 1 : 0 in
  let m2 = sd_mm == 1 ? m1 - 17179869184 : m1 in
  let ac_ex = m2 >= 8589934592 ? 1 : 0 in
  let m3 = ac_ex == 1 ? m2 - 8589934592 : m2 in
  let rp_rv = m3 >= 4294967296 ? 1 : 0 in
  rp_rv == 1 ? 90172 :
  (ac_ex == 1 ? 90173 :
  (sd_mm == 1 ? 90174 :
  (gc45_v45_mesh_anchor_age_err(ma_ag, lt, rt, ns) == 1 ? 90175 :
    prev)));

fn gc45_prev_core_v45(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let m1 = ext3_flags >= 34359738368 ? ext3_flags - 34359738368 : ext3_flags in
  let m2 = m1 >= 17179869184 ? m1 - 17179869184 : m1 in
  let m3 = m2 >= 8589934592 ? m2 - 8589934592 : m2 in
  let m4 = m3 >= 4294967296 ? m3 - 4294967296 : m3 in
  let prev = gc44_prev_core_v44(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, m4) in
  ext3_flags < 4294967296 || (prev >= 90001 && prev <= 90171) ? prev :
  gc45_v45_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v46 (GC-RELEASE-V45)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 36..39 (error codes 90176..90179):
//   bit 36 (68719476736): audit_seal_revoked (as_rv) -> 90176 (fail-closed)
//   bit 37 (137438953472): bridge_key_expired (bk_ex) -> 90177 (fail-closed)
//   bit 38 (274877906944): route_pin_mismatch (rp_mm) -> 90178 (fail-closed)
//   bit 39 (549755813888): gc46_v46_quorum_anchor_age_err (qa_ag) -> 90179 (ns - max(lt, rt) > 162349763788800)

fn gc46_v46_quorum_anchor_age_err(qa_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    qa_ag == 1 && (ns - wts) > 162349763788800 ? 1 : 0;

fn gc46_v46_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let qa_ag = ext3_fl >= 549755813888 ? 1 : 0 in
  let q1 = qa_ag == 1 ? ext3_fl - 549755813888 : ext3_fl in
  let rp_mm = q1 >= 274877906944 ? 1 : 0 in
  let q2 = rp_mm == 1 ? q1 - 274877906944 : q1 in
  let bk_ex = q2 >= 137438953472 ? 1 : 0 in
  let q3 = bk_ex == 1 ? q2 - 137438953472 : q2 in
  let as_rv = q3 >= 68719476736 ? 1 : 0 in
  as_rv == 1 ? 90176 :
  (bk_ex == 1 ? 90177 :
  (rp_mm == 1 ? 90178 :
  (gc46_v46_quorum_anchor_age_err(qa_ag, lt, rt, ns) == 1 ? 90179 :
    prev)));

fn gc46_prev_core_v46(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let q1 = ext3_flags >= 549755813888 ? ext3_flags - 549755813888 : ext3_flags in
  let q2 = q1 >= 274877906944 ? q1 - 274877906944 : q1 in
  let q3 = q2 >= 137438953472 ? q2 - 137438953472 : q2 in
  let q4 = q3 >= 68719476736 ? q3 - 68719476736 : q3 in
  let prev = gc45_prev_core_v45(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, q4) in
  ext3_flags < 68719476736 || (prev >= 90001 && prev <= 90175) ? prev :
  gc46_v46_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v47 (GC-RELEASE-V46)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 40..43 (error codes 90180..90183):
//   bit 40 (1099511627776): peer_cert_revoked (pc_rv) -> 90180 (fail-closed)
//   bit 41 (2199023255552): session_nonce_expired (sn_ex) -> 90181 (fail-closed)
//   bit 42 (4398046511104): mesh_epoch_mismatch (me_mm) -> 90182 (fail-closed)
//   bit 43 (8796093022208): gc47_v47_ledger_anchor_age_err (la_ag) -> 90183 (ns - max(lt, rt) > 324699527577600)

fn gc47_v47_ledger_anchor_age_err(la_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    la_ag == 1 && (ns - wts) > 324699527577600 ? 1 : 0;

fn gc47_v47_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let la_ag = ext3_fl >= 8796093022208 ? 1 : 0 in
  let l1 = la_ag == 1 ? ext3_fl - 8796093022208 : ext3_fl in
  let me_mm = l1 >= 4398046511104 ? 1 : 0 in
  let l2 = me_mm == 1 ? l1 - 4398046511104 : l1 in
  let sn_ex = l2 >= 2199023255552 ? 1 : 0 in
  let l3 = sn_ex == 1 ? l2 - 2199023255552 : l2 in
  let pc_rv = l3 >= 1099511627776 ? 1 : 0 in
  pc_rv == 1 ? 90180 :
  (sn_ex == 1 ? 90181 :
  (me_mm == 1 ? 90182 :
  (gc47_v47_ledger_anchor_age_err(la_ag, lt, rt, ns) == 1 ? 90183 :
    prev)));

fn gc47_prev_core_v47(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let l1 = ext3_flags >= 8796093022208 ? ext3_flags - 8796093022208 : ext3_flags in
  let l2 = l1 >= 4398046511104 ? l1 - 4398046511104 : l1 in
  let l3 = l2 >= 2199023255552 ? l2 - 2199023255552 : l2 in
  let l4 = l3 >= 1099511627776 ? l3 - 1099511627776 : l3 in
  let prev = gc46_prev_core_v46(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, l4) in
  ext3_flags < 1099511627776 || (prev >= 90001 && prev <= 90179) ? prev :
  gc47_v47_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v48 (GC-RELEASE-V47)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 44..47 (error codes 90184..90187):
//   bit 44 (17592186044416): key_rotation_revoked (kr_rv) -> 90184 (fail-closed)
//   bit 45 (35184372088832): channel_lease_expired (cl_ex) -> 90185 (fail-closed)
//   bit 46 (70368744177664): federation_sig_mismatch (fs_mm) -> 90186 (fail-closed)
//   bit 47 (140737488355328): gc48_v48_state_anchor_age_err (sa_ag) -> 90187 (ns - max(lt, rt) > 649399055155200)

fn gc48_v48_state_anchor_age_err(sa_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sa_ag == 1 && (ns - wts) > 649399055155200 ? 1 : 0;

fn gc48_v48_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let sa_ag = ext3_fl >= 140737488355328 ? 1 : 0 in
  let s1 = sa_ag == 1 ? ext3_fl - 140737488355328 : ext3_fl in
  let fs_mm = s1 >= 70368744177664 ? 1 : 0 in
  let s2 = fs_mm == 1 ? s1 - 70368744177664 : s1 in
  let cl_ex = s2 >= 35184372088832 ? 1 : 0 in
  let s3 = cl_ex == 1 ? s2 - 35184372088832 : s2 in
  let kr_rv = s3 >= 17592186044416 ? 1 : 0 in
  kr_rv == 1 ? 90184 :
  (cl_ex == 1 ? 90185 :
  (fs_mm == 1 ? 90186 :
  (gc48_v48_state_anchor_age_err(sa_ag, lt, rt, ns) == 1 ? 90187 :
    prev)));

fn gc48_prev_core_v48(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let s1 = ext3_flags >= 140737488355328 ? ext3_flags - 140737488355328 : ext3_flags in
  let s2 = s1 >= 70368744177664 ? s1 - 70368744177664 : s1 in
  let s3 = s2 >= 35184372088832 ? s2 - 35184372088832 : s2 in
  let s4 = s3 >= 17592186044416 ? s3 - 17592186044416 : s3 in
  let prev = gc47_prev_core_v47(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, s4) in
  ext3_flags < 17592186044416 || (prev >= 90001 && prev <= 90183) ? prev :
  gc48_v48_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v49 (GC-RELEASE-V48)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 48..51 (error codes 90188..90191):
//   bit 48 (281474976710656): route_epoch_revoked (re_rv) -> 90188 (fail-closed)
//   bit 49 (562949953421312): audit_token_expired (at_ex) -> 90189 (fail-closed)
//   bit 50 (1125899906842624): gateway_pin_mismatch (gp_mm) -> 90190 (fail-closed)
//   bit 51 (2251799813685248): gc49_v49_cluster_anchor_age_err (ca_ag) -> 90191 (ns - max(lt, rt) > 1298798110310400)

fn gc49_v49_cluster_anchor_age_err(ca_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ca_ag == 1 && (ns - wts) > 1298798110310400 ? 1 : 0;

fn gc49_v49_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let ca_ag = ext3_fl >= 2251799813685248 ? 1 : 0 in
  let c1 = ca_ag == 1 ? ext3_fl - 2251799813685248 : ext3_fl in
  let gp_mm = c1 >= 1125899906842624 ? 1 : 0 in
  let c2 = gp_mm == 1 ? c1 - 1125899906842624 : c1 in
  let at_ex = c2 >= 562949953421312 ? 1 : 0 in
  let c3 = at_ex == 1 ? c2 - 562949953421312 : c2 in
  let re_rv = c3 >= 281474976710656 ? 1 : 0 in
  re_rv == 1 ? 90188 :
  (at_ex == 1 ? 90189 :
  (gp_mm == 1 ? 90190 :
  (gc49_v49_cluster_anchor_age_err(ca_ag, lt, rt, ns) == 1 ? 90191 :
    prev)));

fn gc49_prev_core_v49(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let c1 = ext3_flags >= 2251799813685248 ? ext3_flags - 2251799813685248 : ext3_flags in
  let c2 = c1 >= 1125899906842624 ? c1 - 1125899906842624 : c1 in
  let c3 = c2 >= 562949953421312 ? c2 - 562949953421312 : c2 in
  let c4 = c3 >= 281474976710656 ? c3 - 281474976710656 : c3 in
  let prev = gc48_prev_core_v48(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, c4) in
  ext3_flags < 281474976710656 || (prev >= 90001 && prev <= 90187) ? prev :
  gc49_v49_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v50 (GC-RELEASE-V49)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 52..55 (error codes 90192..90195):
//   bit 52 (4503599627370496): shard_seal_revoked (ss_rv) -> 90192 (fail-closed)
//   bit 53 (9007199254740992): beacon_key_expired (bk_ex) -> 90193 (fail-closed)
//   bit 54 (18014398509481984): sync_root_mismatch (sr_mm) -> 90194 (fail-closed)
//   bit 55 (36028797018963968): gc50_v50_epoch_anchor_age_err (ea_ag) -> 90195 (ns - max(lt, rt) > 2597596220620800)

fn gc50_v50_epoch_anchor_age_err(ea_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ea_ag == 1 && (ns - wts) > 2597596220620800 ? 1 : 0;

fn gc50_v50_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let ea_ag = ext3_fl >= 36028797018963968 ? 1 : 0 in
  let e1 = ea_ag == 1 ? ext3_fl - 36028797018963968 : ext3_fl in
  let sr_mm = e1 >= 18014398509481984 ? 1 : 0 in
  let e2 = sr_mm == 1 ? e1 - 18014398509481984 : e1 in
  let bk_ex = e2 >= 9007199254740992 ? 1 : 0 in
  let e3 = bk_ex == 1 ? e2 - 9007199254740992 : e2 in
  let ss_rv = e3 >= 4503599627370496 ? 1 : 0 in
  ss_rv == 1 ? 90192 :
  (bk_ex == 1 ? 90193 :
  (sr_mm == 1 ? 90194 :
  (gc50_v50_epoch_anchor_age_err(ea_ag, lt, rt, ns) == 1 ? 90195 :
    prev)));

fn gc50_prev_core_v50(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let e1 = ext3_flags >= 36028797018963968 ? ext3_flags - 36028797018963968 : ext3_flags in
  let e2 = e1 >= 18014398509481984 ? e1 - 18014398509481984 : e1 in
  let e3 = e2 >= 9007199254740992 ? e2 - 9007199254740992 : e2 in
  let e4 = e3 >= 4503599627370496 ? e3 - 4503599627370496 : e3 in
  let prev = gc49_prev_core_v49(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, e4) in
  ext3_flags < 4503599627370496 || (prev >= 90001 && prev <= 90191) ? prev :
  gc50_v50_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v51 (GC-RELEASE-V50)
// Extends gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9) with bits 56..59 (error codes 90196..90199):
//   bit 56 (72057594037927936): ledger_seal_revoked (ls_rv) -> 90196 (fail-closed)
//   bit 57 (144115188075855872): relay_cert_expired (rc_ex) -> 90197 (fail-closed)
//   bit 58 (288230376151711744): quorum_root_mismatch (qr_mm) -> 90198 (fail-closed)
//   bit 59 (576460752303423488): gc51_v51_genesis_anchor_age_err (ga_ag) -> 90199 (ns - max(lt, rt) > 5195192441241600)

fn gc51_v51_genesis_anchor_age_err(ga_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ga_ag == 1 && (ns - wts) > 5195192441241600 ? 1 : 0;

fn gc51_v51_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let ga_ag = ext3_fl >= 576460752303423488 ? 1 : 0 in
  let f1 = ga_ag == 1 ? ext3_fl - 576460752303423488 : ext3_fl in
  let qr_mm = f1 >= 288230376151711744 ? 1 : 0 in
  let f2 = qr_mm == 1 ? f1 - 288230376151711744 : f1 in
  let rc_ex = f2 >= 144115188075855872 ? 1 : 0 in
  let f3 = rc_ex == 1 ? f2 - 144115188075855872 : f2 in
  let ls_rv = f3 >= 72057594037927936 ? 1 : 0 in
  ls_rv == 1 ? 90196 :
  (rc_ex == 1 ? 90197 :
  (qr_mm == 1 ? 90198 :
  (gc51_v51_genesis_anchor_age_err(ga_ag, lt, rt, ns) == 1 ? 90199 :
    prev)));

fn gc51_prev_core_v51(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let f1 = ext3_flags >= 576460752303423488 ? ext3_flags - 576460752303423488 : ext3_flags in
  let f2 = f1 >= 288230376151711744 ? f1 - 288230376151711744 : f1 in
  let f3 = f2 >= 144115188075855872 ? f2 - 144115188075855872 : f2 in
  let f4 = f3 >= 72057594037927936 ? f3 - 72057594037927936 : f3 in
  let prev = gc50_prev_core_v50(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, f4) in
  ext3_flags < 72057594037927936 || (prev >= 90001 && prev <= 90195) ? prev :
  gc51_v51_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v52 (GC-RELEASE-V51)
// Closes safe non-negative bits 60..62 of gc15_ext_flags (ext3_flags, 9th scalar, --scalars 9; bit 63 sign untouched):
//   bit 60 (1152921504606846976): anchor_seal_revoked (as_rv) -> 90200 (fail-closed)
//   bit 61 (2305843009213693952): quorum_cert_expired (qc_ex) -> 90201 (fail-closed)
//   bit 62 (4611686018427387904): gc52_v52_master_root_age_err (mr_ag) -> 90202 (ns - max(lt, rt) > 10390384882483200)

fn gc52_v52_master_root_age_err(mr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    mr_ag == 1 && (ns - wts) > 10390384882483200 ? 1 : 0;

fn gc52_v52_wrap(prev:int, lt:int, rt:int, ns:int, ext3_fl:int) -> int =
  let mr_ag = ext3_fl >= 4611686018427387904 ? 1 : 0 in
  let g1 = mr_ag == 1 ? ext3_fl - 4611686018427387904 : ext3_fl in
  let qc_ex = g1 >= 2305843009213693952 ? 1 : 0 in
  let g2 = qc_ex == 1 ? g1 - 2305843009213693952 : g1 in
  let as_rv = g2 >= 1152921504606846976 ? 1 : 0 in
  as_rv == 1 ? 90200 :
  (qc_ex == 1 ? 90201 :
  (gc52_v52_master_root_age_err(mr_ag, lt, rt, ns) == 1 ? 90202 :
    prev));

fn gc52_prev_core_v52(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int) -> int =
  let g1 = ext3_flags >= 4611686018427387904 ? ext3_flags - 4611686018427387904 : ext3_flags in
  let g2 = g1 >= 2305843009213693952 ? g1 - 2305843009213693952 : g1 in
  let g3 = g2 >= 1152921504606846976 ? g2 - 1152921504606846976 : g2 in
  let prev = gc51_prev_core_v51(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, g3) in
  ext3_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90199) ? prev :
  gc52_v52_wrap(prev, lt, rt, ns, ext3_flags);

// GreenChat Unified Core v53 (GC-RELEASE-V52)
// Opens ext4_flags (10th scalar, --scalars 10) with bits 0..3 (error codes 90203..90206); ext3_flags bit 63 sign untouched:
//   bit 0 (1): federation_seal_denied (fs_dn) -> 90203 (fail-closed)
//   bit 1 (2): bridge_key_rejected (bk_rj) -> 90204 (fail-closed)
//   bit 2 (4): gc53_v53_epoch_quorum_age_err (eq_ag) -> 90205 (ns - max(lt, rt) > 20780769764966400)
//   bit 3 (8): gc53_v53_federation_skew_err (fd_sk) -> 90206 (abs(lt - rt) > 86400)

fn gc53_v53_epoch_quorum_age_err(eq_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    eq_ag == 1 && (ns - wts) > 20780769764966400 ? 1 : 0;

fn gc53_v53_federation_skew_err(fd_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    fd_sk == 1 && diff > 86400 ? 1 : 0;

fn gc53_v53_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let fd_sk = ext4_fl >= 8 ? 1 : 0 in
  let h1 = fd_sk == 1 ? ext4_fl - 8 : ext4_fl in
  let eq_ag = h1 >= 4 ? 1 : 0 in
  let h2 = eq_ag == 1 ? h1 - 4 : h1 in
  let bk_rj = h2 >= 2 ? 1 : 0 in
  let h3 = bk_rj == 1 ? h2 - 2 : h2 in
  let fs_dn = h3 >= 1 ? 1 : 0 in
  fs_dn == 1 ? 90203 :
  (bk_rj == 1 ? 90204 :
  (gc53_v53_epoch_quorum_age_err(eq_ag, lt, rt, ns) == 1 ? 90205 :
  (gc53_v53_federation_skew_err(fd_sk, lt, rt) == 1 ? 90206 :
    prev)));

fn gc53_prev_core_v53(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let prev = gc52_prev_core_v52(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags) in
  ext4_flags <= 0 || (prev >= 90001 && prev <= 90202) ? prev :
  gc53_v53_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v54 (GC-RELEASE-V53)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 4..7 (error codes 90207..90210); ext3_flags bit 63 sign untouched:
//   bit 4 (16): federation_route_revoked (fr_rv) -> 90207 (fail-closed)
//   bit 5 (32): bridge_attest_expired (ba_ex) -> 90208 (fail-closed)
//   bit 6 (64): gc54_v54_mesh_epoch_age_err (me_ag) -> 90209 (ns - max(lt, rt) > 41561539529932800)
//   bit 7 (128): gc54_v54_bridge_skew_err (br_sk) -> 90210 (abs(lt - rt) > 172800)

fn gc54_v54_mesh_epoch_age_err(me_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    me_ag == 1 && (ns - wts) > 41561539529932800 ? 1 : 0;

fn gc54_v54_bridge_skew_err(br_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    br_sk == 1 && diff > 172800 ? 1 : 0;

fn gc54_v54_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let br_sk = ext4_fl >= 128 ? 1 : 0 in
  let h1 = br_sk == 1 ? ext4_fl - 128 : ext4_fl in
  let me_ag = h1 >= 64 ? 1 : 0 in
  let h2 = me_ag == 1 ? h1 - 64 : h1 in
  let ba_ex = h2 >= 32 ? 1 : 0 in
  let h3 = ba_ex == 1 ? h2 - 32 : h2 in
  let fr_rv = h3 >= 16 ? 1 : 0 in
  fr_rv == 1 ? 90207 :
  (ba_ex == 1 ? 90208 :
  (gc54_v54_mesh_epoch_age_err(me_ag, lt, rt, ns) == 1 ? 90209 :
  (gc54_v54_bridge_skew_err(br_sk, lt, rt) == 1 ? 90210 :
    prev)));

fn gc54_prev_core_v54(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 128 ? ext4_flags - 128 : ext4_flags in
  let h2 = h1 >= 64 ? h1 - 64 : h1 in
  let h3 = h2 >= 32 ? h2 - 32 : h2 in
  let h4 = h3 >= 16 ? h3 - 16 : h3 in
  let prev = gc53_prev_core_v53(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 16 || (prev >= 90001 && prev <= 90206) ? prev :
  gc54_v54_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v55 (GC-RELEASE-V54)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 8..11 (error codes 90211..90214); ext3_flags bit 63 sign untouched:
//   bit 8 (256): mesh_relay_denied (mr_dn) -> 90211 (fail-closed)
//   bit 9 (512): cross_realm_key_expired (cr_ex) -> 90212 (fail-closed)
//   bit 10 (1024): gc55_v55_federation_epoch_age_err (fe_ag) -> 90213 (ns - max(lt, rt) > 83123079059865600)
//   bit 11 (2048): gc55_v55_realm_skew_err (rl_sk) -> 90214 (abs(lt - rt) > 345600)

fn gc55_v55_federation_epoch_age_err(fe_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    fe_ag == 1 && (ns - wts) > 83123079059865600 ? 1 : 0;

fn gc55_v55_realm_skew_err(rl_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    rl_sk == 1 && diff > 345600 ? 1 : 0;

fn gc55_v55_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let rl_sk = ext4_fl >= 2048 ? 1 : 0 in
  let h1 = rl_sk == 1 ? ext4_fl - 2048 : ext4_fl in
  let fe_ag = h1 >= 1024 ? 1 : 0 in
  let h2 = fe_ag == 1 ? h1 - 1024 : h1 in
  let cr_ex = h2 >= 512 ? 1 : 0 in
  let h3 = cr_ex == 1 ? h2 - 512 : h2 in
  let mr_dn = h3 >= 256 ? 1 : 0 in
  mr_dn == 1 ? 90211 :
  (cr_ex == 1 ? 90212 :
  (gc55_v55_federation_epoch_age_err(fe_ag, lt, rt, ns) == 1 ? 90213 :
  (gc55_v55_realm_skew_err(rl_sk, lt, rt) == 1 ? 90214 :
    prev)));

fn gc55_prev_core_v55(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 2048 ? ext4_flags - 2048 : ext4_flags in
  let h2 = h1 >= 1024 ? h1 - 1024 : h1 in
  let h3 = h2 >= 512 ? h2 - 512 : h2 in
  let h4 = h3 >= 256 ? h3 - 256 : h3 in
  let prev = gc54_prev_core_v54(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 256 || (prev >= 90001 && prev <= 90210) ? prev :
  gc55_v55_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v56 (GC-RELEASE-V55)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 12..15 (error codes 90215..90218); ext3_flags bit 63 sign untouched:
//   bit 12 (4096): shard_consensus_denied (sc_dn) -> 90215 (fail-closed)
//   bit 13 (8192): gateway_token_expired (gt_ex) -> 90216 (fail-closed)
//   bit 14 (16384): gc56_v56_global_epoch_age_err (ge_ag) -> 90217 (ns - max(lt, rt) > 166246158119731200)
//   bit 15 (32768): gc56_v56_shard_skew_err (sh_sk) -> 90218 (abs(lt - rt) > 691200)

fn gc56_v56_global_epoch_age_err(ge_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ge_ag == 1 && (ns - wts) > 166246158119731200 ? 1 : 0;

fn gc56_v56_shard_skew_err(sh_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    sh_sk == 1 && diff > 691200 ? 1 : 0;

fn gc56_v56_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let sh_sk = ext4_fl >= 32768 ? 1 : 0 in
  let h1 = sh_sk == 1 ? ext4_fl - 32768 : ext4_fl in
  let ge_ag = h1 >= 16384 ? 1 : 0 in
  let h2 = ge_ag == 1 ? h1 - 16384 : h1 in
  let gt_ex = h2 >= 8192 ? 1 : 0 in
  let h3 = gt_ex == 1 ? h2 - 8192 : h2 in
  let sc_dn = h3 >= 4096 ? 1 : 0 in
  sc_dn == 1 ? 90215 :
  (gt_ex == 1 ? 90216 :
  (gc56_v56_global_epoch_age_err(ge_ag, lt, rt, ns) == 1 ? 90217 :
  (gc56_v56_shard_skew_err(sh_sk, lt, rt) == 1 ? 90218 :
    prev)));

fn gc56_prev_core_v56(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 32768 ? ext4_flags - 32768 : ext4_flags in
  let h2 = h1 >= 16384 ? h1 - 16384 : h1 in
  let h3 = h2 >= 8192 ? h2 - 8192 : h2 in
  let h4 = h3 >= 4096 ? h3 - 4096 : h3 in
  let prev = gc55_prev_core_v55(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 4096 || (prev >= 90001 && prev <= 90214) ? prev :
  gc56_v56_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v57 (GC-RELEASE-V56)
// Based on GC-RELEASE-V55 (v56.gs) + wave126-2014-clean.patch (W2005..W2014 crypto_store/securekey)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 16..19 (error codes 90219..90222); ext3_flags bit 63 sign untouched:
//   bit 16 (65536):  crypto_hmac_denied (ch_dn) -> 90219 (fail-closed)
//   bit 17 (131072): aes_gcm_key_expired (ag_ex) -> 90220 (fail-closed)
//   bit 18 (262144): gc57_v57_securekey_epoch_age_err (sk_ag) -> 90221 (ns - max(lt, rt) > 332492316239462400)
//   bit 19 (524288): gc57_v57_crypto_store_skew_err (cs_sk) -> 90222 (abs(lt - rt) > 1382400)

fn gc57_v57_securekey_epoch_age_err(sk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    sk_ag == 1 && (ns - wts) > 332492316239462400 ? 1 : 0;

fn gc57_v57_crypto_store_skew_err(cs_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    cs_sk == 1 && diff > 1382400 ? 1 : 0;

fn gc57_v57_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let cs_sk = ext4_fl >= 524288 ? 1 : 0 in
  let h1 = cs_sk == 1 ? ext4_fl - 524288 : ext4_fl in
  let sk_ag = h1 >= 262144 ? 1 : 0 in
  let h2 = sk_ag == 1 ? h1 - 262144 : h1 in
  let ag_ex = h2 >= 131072 ? 1 : 0 in
  let h3 = ag_ex == 1 ? h2 - 131072 : h2 in
  let ch_dn = h3 >= 65536 ? 1 : 0 in
  ch_dn == 1 ? 90219 :
  (ag_ex == 1 ? 90220 :
  (gc57_v57_securekey_epoch_age_err(sk_ag, lt, rt, ns) == 1 ? 90221 :
  (gc57_v57_crypto_store_skew_err(cs_sk, lt, rt) == 1 ? 90222 :
    prev)));

fn gc57_prev_core_v57(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 524288 ? ext4_flags - 524288 : ext4_flags in
  let h2 = h1 >= 262144 ? h1 - 262144 : h1 in
  let h3 = h2 >= 131072 ? h2 - 131072 : h2 in
  let h4 = h3 >= 65536 ? h3 - 65536 : h3 in
  let prev = gc56_prev_core_v56(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 65536 || (prev >= 90001 && prev <= 90218) ? prev :
  gc57_v57_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v58 (GC-RELEASE-V57)
// Based on GC-RELEASE-V56 (v57.gs) compiled on clean stack86-rc/gen4 (244,358 B < 244,500 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 20..23 (error codes 90223..90226); ext3_flags bit 63 sign untouched:
//   bit 20 (1048576): e2e_auth_wallet_denied (aw_dn) -> 90223 (fail-closed)
//   bit 21 (2097152): release_gate_token_expired (rg_ex) -> 90224 (fail-closed)
//   bit 22 (4194304): gc58_v58_release_epoch_age_err (re_ag) -> 90225 (ns - max(lt, rt) > 664984632478924800)
//   bit 23 (8388608): gc58_v58_auth_skew_err (au_sk) -> 90226 (abs(lt - rt) > 2764800)

fn gc58_v58_release_epoch_age_err(re_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    re_ag == 1 && (ns - wts) > 664984632478924800 ? 1 : 0;

fn gc58_v58_auth_skew_err(au_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    au_sk == 1 && diff > 2764800 ? 1 : 0;

fn gc58_v58_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let au_sk = ext4_fl >= 8388608 ? 1 : 0 in
  let h1 = au_sk == 1 ? ext4_fl - 8388608 : ext4_fl in
  let re_ag = h1 >= 4194304 ? 1 : 0 in
  let h2 = re_ag == 1 ? h1 - 4194304 : h1 in
  let rg_ex = h2 >= 2097152 ? 1 : 0 in
  let h3 = rg_ex == 1 ? h2 - 2097152 : h2 in
  let aw_dn = h3 >= 1048576 ? 1 : 0 in
  aw_dn == 1 ? 90223 :
  (rg_ex == 1 ? 90224 :
  (gc58_v58_release_epoch_age_err(re_ag, lt, rt, ns) == 1 ? 90225 :
  (gc58_v58_auth_skew_err(au_sk, lt, rt) == 1 ? 90226 :
    prev)));

fn gc58_prev_core_v58(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 8388608 ? ext4_flags - 8388608 : ext4_flags in
  let h2 = h1 >= 4194304 ? h1 - 4194304 : h1 in
  let h3 = h2 >= 2097152 ? h2 - 2097152 : h2 in
  let h4 = h3 >= 1048576 ? h3 - 1048576 : h3 in
  let prev = gc57_prev_core_v57(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 1048576 || (prev >= 90001 && prev <= 90222) ? prev :
  gc58_v58_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v59 (GC-RELEASE-V58)
// Based on GC-RELEASE-V57 (v58.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 24..27 (error codes 90227..90230); ext3_flags bit 63 sign untouched:
//   bit 24 (16777216):  federated_vault_denied (fv_dn) -> 90227 (fail-closed)
//   bit 25 (33554432):  session_proof_expired (sp_ex) -> 90228 (fail-closed)
//   bit 26 (67108864):  gc59_v59_vault_epoch_age_err (ve_ag) -> 90229 (ns - max(lt, rt) > 1329969264957849600)
//   bit 27 (134217728): gc59_v59_proof_skew_err (pr_sk) -> 90230 (abs(lt - rt) > 5529600)

fn gc59_v59_vault_epoch_age_err(ve_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ve_ag == 1 && (ns - wts) > 1329969264957849600 ? 1 : 0;

fn gc59_v59_proof_skew_err(pr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    pr_sk == 1 && diff > 5529600 ? 1 : 0;

fn gc59_v59_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let pr_sk = ext4_fl >= 134217728 ? 1 : 0 in
  let h1 = pr_sk == 1 ? ext4_fl - 134217728 : ext4_fl in
  let ve_ag = h1 >= 67108864 ? 1 : 0 in
  let h2 = ve_ag == 1 ? h1 - 67108864 : h1 in
  let sp_ex = h2 >= 33554432 ? 1 : 0 in
  let h3 = sp_ex == 1 ? h2 - 33554432 : h2 in
  let fv_dn = h3 >= 16777216 ? 1 : 0 in
  fv_dn == 1 ? 90227 :
  (sp_ex == 1 ? 90228 :
  (gc59_v59_vault_epoch_age_err(ve_ag, lt, rt, ns) == 1 ? 90229 :
  (gc59_v59_proof_skew_err(pr_sk, lt, rt) == 1 ? 90230 :
    prev)));

fn gc59_prev_core_v59(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 134217728 ? ext4_flags - 134217728 : ext4_flags in
  let h2 = h1 >= 67108864 ? h1 - 67108864 : h1 in
  let h3 = h2 >= 33554432 ? h2 - 33554432 : h2 in
  let h4 = h3 >= 16777216 ? h3 - 16777216 : h3 in
  let prev = gc58_prev_core_v58(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 16777216 || (prev >= 90001 && prev <= 90226) ? prev :
  gc59_v59_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v60 (GC-RELEASE-V59)
// Based on GC-RELEASE-V58 (v59.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 28..31 (error codes 90231..90234); ext3_flags bit 63 sign untouched:
//   bit 28 (268435456):  quorum_seal_denied (qs_dn) -> 90231 (fail-closed)
//   bit 29 (536870912):  epoch_attest_expired (ea_ex) -> 90232 (fail-closed)
//   bit 30 (1073741824): gc60_v60_seal_epoch_age_err (se_ag) -> 90233 (ns - max(lt, rt) > 2659938529915699200)
//   bit 31 (2147483648): gc60_v60_attest_skew_err (at_sk) -> 90234 (abs(lt - rt) > 11059200)

fn gc60_v60_seal_epoch_age_err(se_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    se_ag == 1 && (ns - wts) > 2659938529915699200 ? 1 : 0;

fn gc60_v60_attest_skew_err(at_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    at_sk == 1 && diff > 11059200 ? 1 : 0;

fn gc60_v60_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let at_sk = ext4_fl >= 2147483648 ? 1 : 0 in
  let h1 = at_sk == 1 ? ext4_fl - 2147483648 : ext4_fl in
  let se_ag = h1 >= 1073741824 ? 1 : 0 in
  let h2 = se_ag == 1 ? h1 - 1073741824 : h1 in
  let ea_ex = h2 >= 536870912 ? 1 : 0 in
  let h3 = ea_ex == 1 ? h2 - 536870912 : h2 in
  let qs_dn = h3 >= 268435456 ? 1 : 0 in
  qs_dn == 1 ? 90231 :
  (ea_ex == 1 ? 90232 :
  (gc60_v60_seal_epoch_age_err(se_ag, lt, rt, ns) == 1 ? 90233 :
  (gc60_v60_attest_skew_err(at_sk, lt, rt) == 1 ? 90234 :
    prev)));

fn gc60_prev_core_v60(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 2147483648 ? ext4_flags - 2147483648 : ext4_flags in
  let h2 = h1 >= 1073741824 ? h1 - 1073741824 : h1 in
  let h3 = h2 >= 536870912 ? h2 - 536870912 : h2 in
  let h4 = h3 >= 268435456 ? h3 - 268435456 : h3 in
  let prev = gc59_prev_core_v59(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 268435456 || (prev >= 90001 && prev <= 90230) ? prev :
  gc60_v60_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v61 (GC-RELEASE-V60 jubilee)
// Based on GC-RELEASE-V59 (v60.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 32..35 (error codes 90235..90238); ext3_flags bit 63 sign untouched:
//   bit 32 (4294967296):  jubilee_anchor_denied (ja_dn) -> 90235 (fail-closed)
//   bit 33 (8589934592):  cross_epoch_sig_expired (ce_ex) -> 90236 (fail-closed)
//   bit 34 (17179869184): gc61_v61_anchor_epoch_age_err (ae_ag) -> 90237 (ns - max(lt, rt) > 5319877059831398400)
//   bit 35 (34359738368): gc61_v61_sig_skew_err (sg_sk) -> 90238 (abs(lt - rt) > 22118400)

fn gc61_v61_anchor_epoch_age_err(ae_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ae_ag == 1 && (ns - wts) > 5319877059831398400 ? 1 : 0;

fn gc61_v61_sig_skew_err(sg_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    sg_sk == 1 && diff > 22118400 ? 1 : 0;

fn gc61_v61_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let sg_sk = ext4_fl >= 34359738368 ? 1 : 0 in
  let h1 = sg_sk == 1 ? ext4_fl - 34359738368 : ext4_fl in
  let ae_ag = h1 >= 17179869184 ? 1 : 0 in
  let h2 = ae_ag == 1 ? h1 - 17179869184 : h1 in
  let ce_ex = h2 >= 8589934592 ? 1 : 0 in
  let h3 = ce_ex == 1 ? h2 - 8589934592 : h2 in
  let ja_dn = h3 >= 4294967296 ? 1 : 0 in
  ja_dn == 1 ? 90235 :
  (ce_ex == 1 ? 90236 :
  (gc61_v61_anchor_epoch_age_err(ae_ag, lt, rt, ns) == 1 ? 90237 :
  (gc61_v61_sig_skew_err(sg_sk, lt, rt) == 1 ? 90238 :
    prev)));

fn gc61_prev_core_v61(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 34359738368 ? ext4_flags - 34359738368 : ext4_flags in
  let h2 = h1 >= 17179869184 ? h1 - 17179869184 : h1 in
  let h3 = h2 >= 8589934592 ? h2 - 8589934592 : h2 in
  let h4 = h3 >= 4294967296 ? h3 - 4294967296 : h3 in
  let prev = gc60_prev_core_v60(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 4294967296 || (prev >= 90001 && prev <= 90234) ? prev :
  gc61_v61_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v62 (GC-RELEASE-V61)
// Based on GC-RELEASE-V60 (v61.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 36..39 (error codes 90239..90242); ext3_flags bit 63 sign untouched:
//   bit 36 (68719476736):  ledger_bridge_denied (lb_dn) -> 90239 (fail-closed)
//   bit 37 (137438953472): mesh_receipt_expired (mr_ex) -> 90240 (fail-closed)
//   bit 38 (274877906944): gc62_v62_bridge_epoch_age_err (be_ag) -> 90241 (ns - max(lt, rt) > 6319877059831398400)
//   bit 39 (549755813888): gc62_v62_receipt_skew_err (rc_sk) -> 90242 (abs(lt - rt) > 44236800)

fn gc62_v62_bridge_epoch_age_err(be_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    be_ag == 1 && (ns - wts) > 6319877059831398400 ? 1 : 0;

fn gc62_v62_receipt_skew_err(rc_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    rc_sk == 1 && diff > 44236800 ? 1 : 0;

fn gc62_v62_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let rc_sk = ext4_fl >= 549755813888 ? 1 : 0 in
  let h1 = rc_sk == 1 ? ext4_fl - 549755813888 : ext4_fl in
  let be_ag = h1 >= 274877906944 ? 1 : 0 in
  let h2 = be_ag == 1 ? h1 - 274877906944 : h1 in
  let mr_ex = h2 >= 137438953472 ? 1 : 0 in
  let h3 = mr_ex == 1 ? h2 - 137438953472 : h2 in
  let lb_dn = h3 >= 68719476736 ? 1 : 0 in
  lb_dn == 1 ? 90239 :
  (mr_ex == 1 ? 90240 :
  (gc62_v62_bridge_epoch_age_err(be_ag, lt, rt, ns) == 1 ? 90241 :
  (gc62_v62_receipt_skew_err(rc_sk, lt, rt) == 1 ? 90242 :
    prev)));

fn gc62_prev_core_v62(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 549755813888 ? ext4_flags - 549755813888 : ext4_flags in
  let h2 = h1 >= 274877906944 ? h1 - 274877906944 : h1 in
  let h3 = h2 >= 137438953472 ? h2 - 137438953472 : h2 in
  let h4 = h3 >= 68719476736 ? h3 - 68719476736 : h3 in
  let prev = gc61_prev_core_v61(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 68719476736 || (prev >= 90001 && prev <= 90238) ? prev :
  gc62_v62_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v63 (GC-RELEASE-V62)
// Based on GC-RELEASE-V61 (v62.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 40..43 (error codes 90243..90246); ext3_flags bit 63 sign untouched:
//   bit 40 (1099511627776): sync_quorum_denied (sq_dn) -> 90243 (fail-closed)
//   bit 41 (2199023255552): epoch_bridge_expired (eb_ex) -> 90244 (fail-closed)
//   bit 42 (4398046511104): gc63_v63_quorum_epoch_age_err (qe_ag) -> 90245 (ns - max(lt, rt) > 7319877059831398400)
//   bit 43 (8796093022208): gc63_v63_bridge_skew_err (bs_sk) -> 90246 (abs(lt - rt) > 88473600)

fn gc63_v63_quorum_epoch_age_err(qe_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    qe_ag == 1 && (ns - wts) > 7319877059831398400 ? 1 : 0;

fn gc63_v63_bridge_skew_err(bs_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    bs_sk == 1 && diff > 88473600 ? 1 : 0;

fn gc63_v63_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let bs_sk = ext4_fl >= 8796093022208 ? 1 : 0 in
  let h1 = bs_sk == 1 ? ext4_fl - 8796093022208 : ext4_fl in
  let qe_ag = h1 >= 4398046511104 ? 1 : 0 in
  let h2 = qe_ag == 1 ? h1 - 4398046511104 : h1 in
  let eb_ex = h2 >= 2199023255552 ? 1 : 0 in
  let h3 = eb_ex == 1 ? h2 - 2199023255552 : h2 in
  let sq_dn = h3 >= 1099511627776 ? 1 : 0 in
  sq_dn == 1 ? 90243 :
  (eb_ex == 1 ? 90244 :
  (gc63_v63_quorum_epoch_age_err(qe_ag, lt, rt, ns) == 1 ? 90245 :
  (gc63_v63_bridge_skew_err(bs_sk, lt, rt) == 1 ? 90246 :
    prev)));

fn gc63_prev_core_v63(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 8796093022208 ? ext4_flags - 8796093022208 : ext4_flags in
  let h2 = h1 >= 4398046511104 ? h1 - 4398046511104 : h1 in
  let h3 = h2 >= 2199023255552 ? h2 - 2199023255552 : h2 in
  let h4 = h3 >= 1099511627776 ? h3 - 1099511627776 : h3 in
  let prev = gc62_prev_core_v62(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 1099511627776 || (prev >= 90001 && prev <= 90242) ? prev :
  gc63_v63_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v64 (GC-RELEASE-V63)
// Based on GC-RELEASE-V62 (v63.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 44..47 (error codes 90247..90250); ext3_flags bit 63 sign untouched:
//   bit 44 (17592186044416):  attest_relay_denied (ar_dn) -> 90247 (fail-closed)
//   bit 45 (35184372088832):  quorum_receipt_expired (qr_ex) -> 90248 (fail-closed)
//   bit 46 (70368744177664):  gc64_v64_relay_epoch_age_err (re_ag) -> 90249 (ns - max(lt, rt) > 8319877059831398400)
//   bit 47 (140737488355328): gc64_v64_quorum_skew_err (qs_sk) -> 90250 (abs(lt - rt) > 176947200)

fn gc64_v64_relay_epoch_age_err(re_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    re_ag == 1 && (ns - wts) > 8319877059831398400 ? 1 : 0;

fn gc64_v64_quorum_skew_err(qs_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    qs_sk == 1 && diff > 176947200 ? 1 : 0;

fn gc64_v64_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let qs_sk = ext4_fl >= 140737488355328 ? 1 : 0 in
  let h1 = qs_sk == 1 ? ext4_fl - 140737488355328 : ext4_fl in
  let re_ag = h1 >= 70368744177664 ? 1 : 0 in
  let h2 = re_ag == 1 ? h1 - 70368744177664 : h1 in
  let qr_ex = h2 >= 35184372088832 ? 1 : 0 in
  let h3 = qr_ex == 1 ? h2 - 35184372088832 : h2 in
  let ar_dn = h3 >= 17592186044416 ? 1 : 0 in
  ar_dn == 1 ? 90247 :
  (qr_ex == 1 ? 90248 :
  (gc64_v64_relay_epoch_age_err(re_ag, lt, rt, ns) == 1 ? 90249 :
  (gc64_v64_quorum_skew_err(qs_sk, lt, rt) == 1 ? 90250 :
    prev)));

fn gc64_prev_core_v64(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 140737488355328 ? ext4_flags - 140737488355328 : ext4_flags in
  let h2 = h1 >= 70368744177664 ? h1 - 70368744177664 : h1 in
  let h3 = h2 >= 35184372088832 ? h2 - 35184372088832 : h2 in
  let h4 = h3 >= 17592186044416 ? h3 - 17592186044416 : h3 in
  let prev = gc63_prev_core_v63(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 17592186044416 || (prev >= 90001 && prev <= 90246) ? prev :
  gc64_v64_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v65 (GC-RELEASE-V64)
// Based on GC-RELEASE-V63 (v64.gs) compiled on clean stack87-rc/gen4 (243,766 B < 244,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 48..51 (error codes 90251..90254); ext3_flags bit 63 sign untouched:
//   bit 48 (281474976710656):  epoch_vault_denied (ev_dn) -> 90251 (fail-closed)
//   bit 49 (562949953421312):  bridge_attest_expired (ba_ex) -> 90252 (fail-closed)
//   bit 50 (1125899906842624): gc65_v65_vault_epoch_age_err (ve65_ag) -> 90253 (ns - max(lt, rt) > 8819877059831398400)
//   bit 51 (2251799813685248): gc65_v65_attest_skew_err (as_sk) -> 90254 (abs(lt - rt) > 353894400)

fn gc65_v65_vault_epoch_age_err(ve65_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ve65_ag == 1 && (ns - wts) > 8819877059831398400 ? 1 : 0;

fn gc65_v65_attest_skew_err(as_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    as_sk == 1 && diff > 353894400 ? 1 : 0;

fn gc65_v65_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let as_sk = ext4_fl >= 2251799813685248 ? 1 : 0 in
  let h1 = as_sk == 1 ? ext4_fl - 2251799813685248 : ext4_fl in
  let ve65_ag = h1 >= 1125899906842624 ? 1 : 0 in
  let h2 = ve65_ag == 1 ? h1 - 1125899906842624 : h1 in
  let ba_ex = h2 >= 562949953421312 ? 1 : 0 in
  let h3 = ba_ex == 1 ? h2 - 562949953421312 : h2 in
  let ev_dn = h3 >= 281474976710656 ? 1 : 0 in
  ev_dn == 1 ? 90251 :
  (ba_ex == 1 ? 90252 :
  (gc65_v65_vault_epoch_age_err(ve65_ag, lt, rt, ns) == 1 ? 90253 :
  (gc65_v65_attest_skew_err(as_sk, lt, rt) == 1 ? 90254 :
    prev)));

fn gc65_prev_core_v65(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 2251799813685248 ? ext4_flags - 2251799813685248 : ext4_flags in
  let h2 = h1 >= 1125899906842624 ? h1 - 1125899906842624 : h1 in
  let h3 = h2 >= 562949953421312 ? h2 - 562949953421312 : h2 in
  let h4 = h3 >= 281474976710656 ? h3 - 281474976710656 : h3 in
  let prev = gc64_prev_core_v64(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 281474976710656 || (prev >= 90001 && prev <= 90250) ? prev :
  gc65_v65_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v66 (GC-RELEASE-V65)
// Based on GC-RELEASE-V64 (v65.gs) compiled on clean stack88-rc/gen4 (242,758 B < 243,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 52..55 (error codes 90255..90258); ext3_flags bit 63 sign untouched:
//   bit 52 (4503599627370496):  mesh_seal_denied (ms_dn) -> 90255 (fail-closed)
//   bit 53 (9007199254740992):  anchor_receipt_expired (ar_ex) -> 90256 (fail-closed)
//   bit 54 (18014398509481984): gc66_v66_seal_epoch_age_err (se66_ag) -> 90257 (ns - max(lt, rt) > 9019877059831398400)
//   bit 55 (36028797018963968): gc66_v66_receipt_skew_err (rs_sk) -> 90258 (abs(lt - rt) > 707788800)

fn gc66_v66_seal_epoch_age_err(se66_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    se66_ag == 1 && (ns - wts) > 9019877059831398400 ? 1 : 0;

fn gc66_v66_receipt_skew_err(rs_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    rs_sk == 1 && diff > 707788800 ? 1 : 0;

fn gc66_v66_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let rs_sk = ext4_fl >= 36028797018963968 ? 1 : 0 in
  let h1 = rs_sk == 1 ? ext4_fl - 36028797018963968 : ext4_fl in
  let se66_ag = h1 >= 18014398509481984 ? 1 : 0 in
  let h2 = se66_ag == 1 ? h1 - 18014398509481984 : h1 in
  let ar_ex = h2 >= 9007199254740992 ? 1 : 0 in
  let h3 = ar_ex == 1 ? h2 - 9007199254740992 : h2 in
  let ms_dn = h3 >= 4503599627370496 ? 1 : 0 in
  ms_dn == 1 ? 90255 :
  (ar_ex == 1 ? 90256 :
  (gc66_v66_seal_epoch_age_err(se66_ag, lt, rt, ns) == 1 ? 90257 :
  (gc66_v66_receipt_skew_err(rs_sk, lt, rt) == 1 ? 90258 :
    prev)));

fn gc66_prev_core_v66(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 36028797018963968 ? ext4_flags - 36028797018963968 : ext4_flags in
  let h2 = h1 >= 18014398509481984 ? h1 - 18014398509481984 : h1 in
  let h3 = h2 >= 9007199254740992 ? h2 - 9007199254740992 : h2 in
  let h4 = h3 >= 4503599627370496 ? h3 - 4503599627370496 : h3 in
  let prev = gc65_prev_core_v65(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 4503599627370496 || (prev >= 90001 && prev <= 90254) ? prev :
  gc66_v66_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v67 (GC-RELEASE-V66)
// Based on GC-RELEASE-V65 (v66.gs) compiled on clean stack88-rc/gen4 (242,758 B < 243,000 B)
// Expands ext4_flags (10th scalar, --scalars 10) with bits 56..59 (error codes 90259..90262); ext3_flags bit 63 sign untouched:
//   bit 56 (72057594037927936):  relay_quorum_denied (rq_dn) -> 90259 (fail-closed)
//   bit 57 (144115188075855872): vault_bridge_expired (vb_ex) -> 90260 (fail-closed)
//   bit 58 (288230376151711744): gc67_v67_quorum_epoch_age_err (qe67_ag) -> 90261 (ns - max(lt, rt) > 9119877059831398400)
//   bit 59 (576460752303423488): gc67_v67_bridge_skew_err (bs67_sk) -> 90262 (abs(lt - rt) > 1415577600)

fn gc67_v67_quorum_epoch_age_err(qe67_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    qe67_ag == 1 && (ns - wts) > 9119877059831398400 ? 1 : 0;

fn gc67_v67_bridge_skew_err(bs67_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    bs67_sk == 1 && diff > 1415577600 ? 1 : 0;

fn gc67_v67_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let bs67_sk = ext4_fl >= 576460752303423488 ? 1 : 0 in
  let h1 = bs67_sk == 1 ? ext4_fl - 576460752303423488 : ext4_fl in
  let qe67_ag = h1 >= 288230376151711744 ? 1 : 0 in
  let h2 = qe67_ag == 1 ? h1 - 288230376151711744 : h1 in
  let vb_ex = h2 >= 144115188075855872 ? 1 : 0 in
  let h3 = vb_ex == 1 ? h2 - 144115188075855872 : h2 in
  let rq_dn = h3 >= 72057594037927936 ? 1 : 0 in
  rq_dn == 1 ? 90259 :
  (vb_ex == 1 ? 90260 :
  (gc67_v67_quorum_epoch_age_err(qe67_ag, lt, rt, ns) == 1 ? 90261 :
  (gc67_v67_bridge_skew_err(bs67_sk, lt, rt) == 1 ? 90262 :
    prev)));

fn gc67_prev_core_v67(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 576460752303423488 ? ext4_flags - 576460752303423488 : ext4_flags in
  let h2 = h1 >= 288230376151711744 ? h1 - 288230376151711744 : h1 in
  let h3 = h2 >= 144115188075855872 ? h2 - 144115188075855872 : h2 in
  let h4 = h3 >= 72057594037927936 ? h3 - 72057594037927936 : h3 in
  let prev = gc66_prev_core_v66(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h4) in
  ext4_flags < 72057594037927936 || (prev >= 90001 && prev <= 90258) ? prev :
  gc67_v67_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v68 (GC-RELEASE-V67) — closes ext4_flags bits 60..62
// Based on GC-RELEASE-V66 (v67.gs) compiled on clean stack89-rc/gen4 (242,054 B < 242,300 B)
// Expands ext4_flags (10th scalar, --scalars 10) with remaining non-sign bits 60..62 (codes 90263..90265);
// both ext4_flags bit 63 and ext3_flags bit 63 sign bits remain strictly untouched:
//   bit 60 (1152921504606846976): terminal_epoch_denied (te_dn) -> 90263 (fail-closed)
//   bit 61 (2305843009213693952): final_seal_expired (fs_ex) -> 90264 (fail-closed)
//   bit 62 (4611686018427387904): gc68_v68_terminal_age_err (ta68_ag) -> 90265 (ns - max(lt, rt) > 9199877059831398400)

fn gc68_v68_terminal_age_err(ta68_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    ta68_ag == 1 && (ns - wts) > 9199877059831398400 ? 1 : 0;

fn gc68_v68_wrap(prev:int, lt:int, rt:int, ns:int, ext4_fl:int) -> int =
  let ta68_ag = ext4_fl >= 4611686018427387904 ? 1 : 0 in
  let h1 = ta68_ag == 1 ? ext4_fl - 4611686018427387904 : ext4_fl in
  let fs_ex = h1 >= 2305843009213693952 ? 1 : 0 in
  let h2 = fs_ex == 1 ? h1 - 2305843009213693952 : h1 in
  let te_dn = h2 >= 1152921504606846976 ? 1 : 0 in
  te_dn == 1 ? 90263 :
  (fs_ex == 1 ? 90264 :
  (gc68_v68_terminal_age_err(ta68_ag, lt, rt, ns) == 1 ? 90265 :
    prev));

fn gc68_prev_core_v68(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int) -> int =
  let h1 = ext4_flags >= 4611686018427387904 ? ext4_flags - 4611686018427387904 : ext4_flags in
  let h2 = h1 >= 2305843009213693952 ? h1 - 2305843009213693952 : h1 in
  let h3 = h2 >= 1152921504606846976 ? h2 - 1152921504606846976 : h2 in
  let prev = gc67_prev_core_v67(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, h3) in
  ext4_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90262) ? prev :
  gc68_v68_wrap(prev, lt, rt, ns, ext4_flags);

// GreenChat Unified Core v69 (GC-RELEASE-V68) — introduces ext5_flags (11th scalar, --scalars 11)
// Based on GC-RELEASE-V67 (v68.gs) compiled on clean stack89-rc/gen4 (242,054 B < 242,300 B)
// Preserves full v68 compatibility when ext5_flags == 0.
// Opens ext5_flags bits 0..3 (error codes 90266..90269); sign bits ext3/ext4/ext5 bit 63 strictly untouched:
//   bit 0 (1): ext5_genesis_denied (e5_dn) -> 90266 (fail-closed)
//   bit 1 (2): ext5_epoch_expired (e5_ex) -> 90267 (fail-closed)
//   bit 2 (4): gc69_v69_epoch_age_err (e5_ag) -> 90268 (ns - max(lt, rt) > 1000000)
//   bit 3 (8): gc69_v69_clock_skew_err (e5_sk) -> 90269 (abs(lt - rt) > 3600)

fn gc69_v69_epoch_age_err(e5_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_ag == 1 && (ns - wts) > 1000000 ? 1 : 0;

fn gc69_v69_clock_skew_err(e5_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_sk == 1 && diff > 3600 ? 1 : 0;

fn gc69_v69_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_sk = ext5_fl >= 8 ? 1 : 0 in
  let h1 = e5_sk == 1 ? ext5_fl - 8 : ext5_fl in
  let e5_ag = h1 >= 4 ? 1 : 0 in
  let h2 = e5_ag == 1 ? h1 - 4 : h1 in
  let e5_ex = h2 >= 2 ? 1 : 0 in
  let h3 = e5_ex == 1 ? h2 - 2 : h2 in
  let e5_dn = h3 >= 1 ? 1 : 0 in
  e5_dn == 1 ? 90266 :
  (e5_ex == 1 ? 90267 :
  (gc69_v69_epoch_age_err(e5_ag, lt, rt, ns) == 1 ? 90268 :
  (gc69_v69_clock_skew_err(e5_sk, lt, rt) == 1 ? 90269 :
    prev)));

fn gc69_prev_core_v69(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let prev = gc68_prev_core_v68(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags) in
  ext5_flags <= 0 || (prev >= 90001 && prev <= 90265) ? prev :
  gc69_v69_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v70 (GC-RELEASE-V69)
// Based on GC-RELEASE-V68 (v69.gs) compiled on clean stack89-rc/gen4 (242,054 B < 242,300 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 4..7 (error codes 90270..90273);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 4 (16):  ext5_sync_denied (e5_sy_dn) -> 90270 (fail-closed)
//   bit 5 (32):  ext5_lease_expired (e5_ls_ex) -> 90271 (fail-closed)
//   bit 6 (64):  gc70_v70_sync_age_err (e5_sy_ag) -> 90272 (ns - max(lt, rt) > 2000000)
//   bit 7 (128): gc70_v70_lease_skew_err (e5_ls_sk) -> 90273 (abs(lt - rt) > 7200)

fn gc70_v70_sync_age_err(e5_sy_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_sy_ag == 1 && (ns - wts) > 2000000 ? 1 : 0;

fn gc70_v70_lease_skew_err(e5_ls_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_ls_sk == 1 && diff > 7200 ? 1 : 0;

fn gc70_v70_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_ls_sk = ext5_fl >= 128 ? 1 : 0 in
  let h1 = e5_ls_sk == 1 ? ext5_fl - 128 : ext5_fl in
  let e5_sy_ag = h1 >= 64 ? 1 : 0 in
  let h2 = e5_sy_ag == 1 ? h1 - 64 : h1 in
  let e5_ls_ex = h2 >= 32 ? 1 : 0 in
  let h3 = e5_ls_ex == 1 ? h2 - 32 : h2 in
  let e5_sy_dn = h3 >= 16 ? 1 : 0 in
  e5_sy_dn == 1 ? 90270 :
  (e5_ls_ex == 1 ? 90271 :
  (gc70_v70_sync_age_err(e5_sy_ag, lt, rt, ns) == 1 ? 90272 :
  (gc70_v70_lease_skew_err(e5_ls_sk, lt, rt) == 1 ? 90273 :
    prev)));

fn gc70_prev_core_v70(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 128 ? ext5_flags - 128 : ext5_flags in
  let h2 = h1 >= 64 ? h1 - 64 : h1 in
  let h3 = h2 >= 32 ? h2 - 32 : h2 in
  let h4 = h3 >= 16 ? h3 - 16 : h3 in
  let prev = gc69_prev_core_v69(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 16 || (prev >= 90001 && prev <= 90269) ? prev :
  gc70_v70_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v71 (GC-RELEASE-V70)
// Based on GC-RELEASE-V69 (v70.gs) compiled on clean stack89-rc/gen4 (242,054 B < 242,300 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 8..11 (error codes 90274..90277);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 8  (256):  ext5_attest_denied (e5_at_dn) -> 90274 (fail-closed)
//   bit 9  (512):  ext5_grant_expired (e5_gr_ex) -> 90275 (fail-closed)
//   bit 10 (1024): gc71_v71_attest_age_err (e5_at_ag) -> 90276 (ns - max(lt, rt) > 4000000)
//   bit 11 (2048): gc71_v71_grant_skew_err (e5_gr_sk) -> 90277 (abs(lt - rt) > 14400)

fn gc71_v71_attest_age_err(e5_at_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_at_ag == 1 && (ns - wts) > 4000000 ? 1 : 0;

fn gc71_v71_grant_skew_err(e5_gr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_gr_sk == 1 && diff > 14400 ? 1 : 0;

fn gc71_v71_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_gr_sk = ext5_fl >= 2048 ? 1 : 0 in
  let h1 = e5_gr_sk == 1 ? ext5_fl - 2048 : ext5_fl in
  let e5_at_ag = h1 >= 1024 ? 1 : 0 in
  let h2 = e5_at_ag == 1 ? h1 - 1024 : h1 in
  let e5_gr_ex = h2 >= 512 ? 1 : 0 in
  let h3 = e5_gr_ex == 1 ? h2 - 512 : h2 in
  let e5_at_dn = h3 >= 256 ? 1 : 0 in
  e5_at_dn == 1 ? 90274 :
  (e5_gr_ex == 1 ? 90275 :
  (gc71_v71_attest_age_err(e5_at_ag, lt, rt, ns) == 1 ? 90276 :
  (gc71_v71_grant_skew_err(e5_gr_sk, lt, rt) == 1 ? 90277 :
    prev)));

fn gc71_prev_core_v71(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 2048 ? ext5_flags - 2048 : ext5_flags in
  let h2 = h1 >= 1024 ? h1 - 1024 : h1 in
  let h3 = h2 >= 512 ? h2 - 512 : h2 in
  let h4 = h3 >= 256 ? h3 - 256 : h3 in
  let prev = gc70_prev_core_v70(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 256 || (prev >= 90001 && prev <= 90273) ? prev :
  gc71_v71_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v72 (GC-RELEASE-V71)
// Based on GC-RELEASE-V70 (v71.gs) compiled on jubilee record clean stack90-rc/gen4 (240,438 B < 241,600 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 12..15 (error codes 90278..90281);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 12 (4096):  ext5_bundle_denied (e5_bn_dn) -> 90278 (fail-closed)
//   bit 13 (8192):  ext5_ticket_expired (e5_tk_ex) -> 90279 (fail-closed)
//   bit 14 (16384): gc72_v72_bundle_age_err (e5_bn_ag) -> 90280 (ns - max(lt, rt) > 8000000)
//   bit 15 (32768): gc72_v72_ticket_skew_err (e5_tk_sk) -> 90281 (abs(lt - rt) > 28800)

fn gc72_v72_bundle_age_err(e5_bn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_bn_ag == 1 && (ns - wts) > 8000000 ? 1 : 0;

fn gc72_v72_ticket_skew_err(e5_tk_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_tk_sk == 1 && diff > 28800 ? 1 : 0;

fn gc72_v72_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_tk_sk = ext5_fl >= 32768 ? 1 : 0 in
  let h1 = e5_tk_sk == 1 ? ext5_fl - 32768 : ext5_fl in
  let e5_bn_ag = h1 >= 16384 ? 1 : 0 in
  let h2 = e5_bn_ag == 1 ? h1 - 16384 : h1 in
  let e5_tk_ex = h2 >= 8192 ? 1 : 0 in
  let h3 = e5_tk_ex == 1 ? h2 - 8192 : h2 in
  let e5_bn_dn = h3 >= 4096 ? 1 : 0 in
  e5_bn_dn == 1 ? 90278 :
  (e5_tk_ex == 1 ? 90279 :
  (gc72_v72_bundle_age_err(e5_bn_ag, lt, rt, ns) == 1 ? 90280 :
  (gc72_v72_ticket_skew_err(e5_tk_sk, lt, rt) == 1 ? 90281 :
    prev)));

fn gc72_prev_core_v72(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 32768 ? ext5_flags - 32768 : ext5_flags in
  let h2 = h1 >= 16384 ? h1 - 16384 : h1 in
  let h3 = h2 >= 8192 ? h2 - 8192 : h2 in
  let h4 = h3 >= 4096 ? h3 - 4096 : h3 in
  let prev = gc71_prev_core_v71(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 4096 || (prev >= 90001 && prev <= 90277) ? prev :
  gc72_v72_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v73 (GC-RELEASE-V72)
// Based on GC-RELEASE-V71 (v72.gs) compiled on jubilee record clean stack90-rc/gen4 (240,438 B < 241,600 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 16..19 (error codes 90282..90285);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 16 (65536):  ext5_channel_denied (e5_ch_dn) -> 90282 (fail-closed)
//   bit 17 (131072): ext5_anchor_expired (e5_an_ex) -> 90283 (fail-closed)
//   bit 18 (262144): gc73_v73_channel_age_err (e5_ch_ag) -> 90284 (ns - max(lt, rt) > 16000000)
//   bit 19 (524288): gc73_v73_anchor_skew_err (e5_an_sk) -> 90285 (abs(lt - rt) > 57600)

fn gc73_v73_channel_age_err(e5_ch_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_ch_ag == 1 && (ns - wts) > 16000000 ? 1 : 0;

fn gc73_v73_anchor_skew_err(e5_an_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_an_sk == 1 && diff > 57600 ? 1 : 0;

fn gc73_v73_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_an_sk = ext5_fl >= 524288 ? 1 : 0 in
  let h1 = e5_an_sk == 1 ? ext5_fl - 524288 : ext5_fl in
  let e5_ch_ag = h1 >= 262144 ? 1 : 0 in
  let h2 = e5_ch_ag == 1 ? h1 - 262144 : h1 in
  let e5_an_ex = h2 >= 131072 ? 1 : 0 in
  let h3 = e5_an_ex == 1 ? h2 - 131072 : h2 in
  let e5_ch_dn = h3 >= 65536 ? 1 : 0 in
  e5_ch_dn == 1 ? 90282 :
  (e5_an_ex == 1 ? 90283 :
  (gc73_v73_channel_age_err(e5_ch_ag, lt, rt, ns) == 1 ? 90284 :
  (gc73_v73_anchor_skew_err(e5_an_sk, lt, rt) == 1 ? 90285 :
    prev)));

fn gc73_prev_core_v73(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 524288 ? ext5_flags - 524288 : ext5_flags in
  let h2 = h1 >= 262144 ? h1 - 262144 : h1 in
  let h3 = h2 >= 131072 ? h2 - 131072 : h2 in
  let h4 = h3 >= 65536 ? h3 - 65536 : h3 in
  let prev = gc72_prev_core_v72(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 65536 || (prev >= 90001 && prev <= 90281) ? prev :
  gc73_v73_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v74 (GC-RELEASE-V73)
// Based on GC-RELEASE-V72 (v73.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 20..23 (error codes 90286..90289);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 20 (1048576): ext5_shard_denied (e5_sh_dn) -> 90286 (fail-closed)
//   bit 21 (2097152): ext5_token_expired (e5_tn_ex) -> 90287 (fail-closed)
//   bit 22 (4194304): gc74_v74_shard_age_err (e5_sh_ag) -> 90288 (ns - max(lt, rt) > 32000000)
//   bit 23 (8388608): gc74_v74_token_skew_err (e5_tn_sk) -> 90289 (abs(lt - rt) > 115200)

fn gc74_v74_shard_age_err(e5_sh_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_sh_ag == 1 && (ns - wts) > 32000000 ? 1 : 0;

fn gc74_v74_token_skew_err(e5_tn_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_tn_sk == 1 && diff > 115200 ? 1 : 0;

fn gc74_v74_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_tn_sk = ext5_fl >= 8388608 ? 1 : 0 in
  let h1 = e5_tn_sk == 1 ? ext5_fl - 8388608 : ext5_fl in
  let e5_sh_ag = h1 >= 4194304 ? 1 : 0 in
  let h2 = e5_sh_ag == 1 ? h1 - 4194304 : h1 in
  let e5_tn_ex = h2 >= 2097152 ? 1 : 0 in
  let h3 = e5_tn_ex == 1 ? h2 - 2097152 : h2 in
  let e5_sh_dn = h3 >= 1048576 ? 1 : 0 in
  e5_sh_dn == 1 ? 90286 :
  (e5_tn_ex == 1 ? 90287 :
  (gc74_v74_shard_age_err(e5_sh_ag, lt, rt, ns) == 1 ? 90288 :
  (gc74_v74_token_skew_err(e5_tn_sk, lt, rt) == 1 ? 90289 :
    prev)));

fn gc74_prev_core_v74(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 8388608 ? ext5_flags - 8388608 : ext5_flags in
  let h2 = h1 >= 4194304 ? h1 - 4194304 : h1 in
  let h3 = h2 >= 2097152 ? h2 - 2097152 : h2 in
  let h4 = h3 >= 1048576 ? h3 - 1048576 : h3 in
  let prev = gc73_prev_core_v73(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 1048576 || (prev >= 90001 && prev <= 90285) ? prev :
  gc74_v74_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v75 (GC-RELEASE-V74)
// Based on GC-RELEASE-V73 (v74.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 24..27 (error codes 90290..90293);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 24 (16777216):  ext5_route_denied (e5_rt_dn) -> 90290 (fail-closed)
//   bit 25 (33554432):  ext5_claim_expired (e5_cl_ex) -> 90291 (fail-closed)
//   bit 26 (67108864):  gc75_v75_route_age_err (e5_rt_ag) -> 90292 (ns - max(lt, rt) > 64000000)
//   bit 27 (134217728): gc75_v75_claim_skew_err (e5_cl_sk) -> 90293 (abs(lt - rt) > 230400)

fn gc75_v75_route_age_err(e5_rt_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_rt_ag == 1 && (ns - wts) > 64000000 ? 1 : 0;

fn gc75_v75_claim_skew_err(e5_cl_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_cl_sk == 1 && diff > 230400 ? 1 : 0;

fn gc75_v75_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_cl_sk = ext5_fl >= 134217728 ? 1 : 0 in
  let h1 = e5_cl_sk == 1 ? ext5_fl - 134217728 : ext5_fl in
  let e5_rt_ag = h1 >= 67108864 ? 1 : 0 in
  let h2 = e5_rt_ag == 1 ? h1 - 67108864 : h1 in
  let e5_cl_ex = h2 >= 33554432 ? 1 : 0 in
  let h3 = e5_cl_ex == 1 ? h2 - 33554432 : h2 in
  let e5_rt_dn = h3 >= 16777216 ? 1 : 0 in
  e5_rt_dn == 1 ? 90290 :
  (e5_cl_ex == 1 ? 90291 :
  (gc75_v75_route_age_err(e5_rt_ag, lt, rt, ns) == 1 ? 90292 :
  (gc75_v75_claim_skew_err(e5_cl_sk, lt, rt) == 1 ? 90293 :
    prev)));

fn gc75_prev_core_v75(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 134217728 ? ext5_flags - 134217728 : ext5_flags in
  let h2 = h1 >= 67108864 ? h1 - 67108864 : h1 in
  let h3 = h2 >= 33554432 ? h2 - 33554432 : h2 in
  let h4 = h3 >= 16777216 ? h3 - 16777216 : h3 in
  let prev = gc74_prev_core_v74(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 16777216 || (prev >= 90001 && prev <= 90289) ? prev :
  gc75_v75_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v76 (GC-RELEASE-V75)
// Based on GC-RELEASE-V74 (v75.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 28..31 (error codes 90294..90297);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 28 (268435456):  ext5_frame_denied (e5_fr_dn) -> 90294 (fail-closed)
//   bit 29 (536870912):  ext5_nonce_expired (e5_nc_ex) -> 90295 (fail-closed)
//   bit 30 (1073741824): gc76_v76_frame_age_err (e5_fr_ag) -> 90296 (ns - max(lt, rt) > 128000000)
//   bit 31 (2147483648): gc76_v76_nonce_skew_err (e5_nc_sk) -> 90297 (abs(lt - rt) > 460800)

fn gc76_v76_frame_age_err(e5_fr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_fr_ag == 1 && (ns - wts) > 128000000 ? 1 : 0;

fn gc76_v76_nonce_skew_err(e5_nc_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_nc_sk == 1 && diff > 460800 ? 1 : 0;

fn gc76_v76_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_nc_sk = ext5_fl >= 2147483648 ? 1 : 0 in
  let h1 = e5_nc_sk == 1 ? ext5_fl - 2147483648 : ext5_fl in
  let e5_fr_ag = h1 >= 1073741824 ? 1 : 0 in
  let h2 = e5_fr_ag == 1 ? h1 - 1073741824 : h1 in
  let e5_nc_ex = h2 >= 536870912 ? 1 : 0 in
  let h3 = e5_nc_ex == 1 ? h2 - 536870912 : h2 in
  let e5_fr_dn = h3 >= 268435456 ? 1 : 0 in
  e5_fr_dn == 1 ? 90294 :
  (e5_nc_ex == 1 ? 90295 :
  (gc76_v76_frame_age_err(e5_fr_ag, lt, rt, ns) == 1 ? 90296 :
  (gc76_v76_nonce_skew_err(e5_nc_sk, lt, rt) == 1 ? 90297 :
    prev)));

fn gc76_prev_core_v76(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 2147483648 ? ext5_flags - 2147483648 : ext5_flags in
  let h2 = h1 >= 1073741824 ? h1 - 1073741824 : h1 in
  let h3 = h2 >= 536870912 ? h2 - 536870912 : h2 in
  let h4 = h3 >= 268435456 ? h3 - 268435456 : h3 in
  let prev = gc75_prev_core_v75(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 268435456 || (prev >= 90001 && prev <= 90293) ? prev :
  gc76_v76_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v77 (GC-RELEASE-V76)
// Based on GC-RELEASE-V75 (v76.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 32..35 (error codes 90298..90301);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 32 (4294967296):  ext5_slice_denied (e5_sl_dn) -> 90298 (fail-closed)
//   bit 33 (8589934592):  ext5_proof_expired (e5_pr_ex) -> 90299 (fail-closed)
//   bit 34 (17179869184): gc77_v77_slice_age_err (e5_sl_ag) -> 90300 (ns - max(lt, rt) > 256000000)
//   bit 35 (34359738368): gc77_v77_proof_skew_err (e5_pr_sk) -> 90301 (abs(lt - rt) > 921600)

fn gc77_v77_slice_age_err(e5_sl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_sl_ag == 1 && (ns - wts) > 256000000 ? 1 : 0;

fn gc77_v77_proof_skew_err(e5_pr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_pr_sk == 1 && diff > 921600 ? 1 : 0;

fn gc77_v77_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_pr_sk = ext5_fl >= 34359738368 ? 1 : 0 in
  let h1 = e5_pr_sk == 1 ? ext5_fl - 34359738368 : ext5_fl in
  let e5_sl_ag = h1 >= 17179869184 ? 1 : 0 in
  let h2 = e5_sl_ag == 1 ? h1 - 17179869184 : h1 in
  let e5_pr_ex = h2 >= 8589934592 ? 1 : 0 in
  let h3 = e5_pr_ex == 1 ? h2 - 8589934592 : h2 in
  let e5_sl_dn = h3 >= 4294967296 ? 1 : 0 in
  e5_sl_dn == 1 ? 90298 :
  (e5_pr_ex == 1 ? 90299 :
  (gc77_v77_slice_age_err(e5_sl_ag, lt, rt, ns) == 1 ? 90300 :
  (gc77_v77_proof_skew_err(e5_pr_sk, lt, rt) == 1 ? 90301 :
    prev)));

fn gc77_prev_core_v77(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 34359738368 ? ext5_flags - 34359738368 : ext5_flags in
  let h2 = h1 >= 17179869184 ? h1 - 17179869184 : h1 in
  let h3 = h2 >= 8589934592 ? h2 - 8589934592 : h2 in
  let h4 = h3 >= 4294967296 ? h3 - 4294967296 : h3 in
  let prev = gc76_prev_core_v76(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 4294967296 || (prev >= 90001 && prev <= 90297) ? prev :
  gc77_v77_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v78 (GC-RELEASE-V77)
// Based on GC-RELEASE-V76 (v77.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 36..39 (error codes 90302..90305);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 36 (68719476736):  ext5_block_denied (e5_bk_dn) -> 90302 (fail-closed)
//   bit 37 (137438953472): ext5_vault_expired (e5_vl_ex) -> 90303 (fail-closed)
//   bit 38 (274877906944): gc78_v78_block_age_err (e5_bk_ag) -> 90304 (ns - max(lt, rt) > 512000000)
//   bit 39 (549755813888): gc78_v78_vault_skew_err (e5_vl_sk) -> 90305 (abs(lt - rt) > 1843200)

fn gc78_v78_block_age_err(e5_bk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_bk_ag == 1 && (ns - wts) > 512000000 ? 1 : 0;

fn gc78_v78_vault_skew_err(e5_vl_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_vl_sk == 1 && diff > 1843200 ? 1 : 0;

fn gc78_v78_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_vl_sk = ext5_fl >= 549755813888 ? 1 : 0 in
  let h1 = e5_vl_sk == 1 ? ext5_fl - 549755813888 : ext5_fl in
  let e5_bk_ag = h1 >= 274877906944 ? 1 : 0 in
  let h2 = e5_bk_ag == 1 ? h1 - 274877906944 : h1 in
  let e5_vl_ex = h2 >= 137438953472 ? 1 : 0 in
  let h3 = e5_vl_ex == 1 ? h2 - 137438953472 : h2 in
  let e5_bk_dn = h3 >= 68719476736 ? 1 : 0 in
  e5_bk_dn == 1 ? 90302 :
  (e5_vl_ex == 1 ? 90303 :
  (gc78_v78_block_age_err(e5_bk_ag, lt, rt, ns) == 1 ? 90304 :
  (gc78_v78_vault_skew_err(e5_vl_sk, lt, rt) == 1 ? 90305 :
    prev)));

fn gc78_prev_core_v78(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 549755813888 ? ext5_flags - 549755813888 : ext5_flags in
  let h2 = h1 >= 274877906944 ? h1 - 274877906944 : h1 in
  let h3 = h2 >= 137438953472 ? h2 - 137438953472 : h2 in
  let h4 = h3 >= 68719476736 ? h3 - 68719476736 : h3 in
  let prev = gc77_prev_core_v77(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 68719476736 || (prev >= 90001 && prev <= 90301) ? prev :
  gc78_v78_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v79 (GC-RELEASE-V78)
// Based on GC-RELEASE-V77 (v78.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 40..43 (error codes 90306..90309);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 40 (1099511627776): ext5_epoch_denied (e5_ep_dn) -> 90306 (fail-closed)
//   bit 41 (2199023255552): ext5_lease_expired (e5_le_ex) -> 90307 (fail-closed)
//   bit 42 (4398046511104): gc79_v79_epoch_age_err (e5_ep_ag) -> 90308 (ns - max(lt, rt) > 1024000000)
//   bit 43 (8796093022208): gc79_v79_lease_skew_err (e5_le_sk) -> 90309 (abs(lt - rt) > 3686400)

fn gc79_v79_epoch_age_err(e5_ep_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_ep_ag == 1 && (ns - wts) > 1024000000 ? 1 : 0;

fn gc79_v79_lease_skew_err(e5_le_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_le_sk == 1 && diff > 3686400 ? 1 : 0;

fn gc79_v79_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_le_sk = ext5_fl >= 8796093022208 ? 1 : 0 in
  let h1 = e5_le_sk == 1 ? ext5_fl - 8796093022208 : ext5_fl in
  let e5_ep_ag = h1 >= 4398046511104 ? 1 : 0 in
  let h2 = e5_ep_ag == 1 ? h1 - 4398046511104 : h1 in
  let e5_le_ex = h2 >= 2199023255552 ? 1 : 0 in
  let h3 = e5_le_ex == 1 ? h2 - 2199023255552 : h2 in
  let e5_ep_dn = h3 >= 1099511627776 ? 1 : 0 in
  e5_ep_dn == 1 ? 90306 :
  (e5_le_ex == 1 ? 90307 :
  (gc79_v79_epoch_age_err(e5_ep_ag, lt, rt, ns) == 1 ? 90308 :
  (gc79_v79_lease_skew_err(e5_le_sk, lt, rt) == 1 ? 90309 :
    prev)));

fn gc79_prev_core_v79(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 8796093022208 ? ext5_flags - 8796093022208 : ext5_flags in
  let h2 = h1 >= 4398046511104 ? h1 - 4398046511104 : h1 in
  let h3 = h2 >= 2199023255552 ? h2 - 2199023255552 : h2 in
  let h4 = h3 >= 1099511627776 ? h3 - 1099511627776 : h3 in
  let prev = gc78_prev_core_v78(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 1099511627776 || (prev >= 90001 && prev <= 90305) ? prev :
  gc79_v79_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v80 (GC-RELEASE-V79)
// Based on GC-RELEASE-V78 (v79.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 44..47 (error codes 90310..90313);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 44 (17592186044416):  ext5_shard_denied (e5_sd_dn) -> 90310 (fail-closed)
//   bit 45 (35184372088832):  ext5_token_expired (e5_tk_ex) -> 90311 (fail-closed)
//   bit 46 (70368744177664):  gc80_v80_shard_age_err (e5_sd_ag) -> 90312 (ns - max(lt, rt) > 2048000000)
//   bit 47 (140737488355328): gc80_v80_token_skew_err (e5_tk_sk) -> 90313 (abs(lt - rt) > 7372800)

fn gc80_v80_shard_age_err(e5_sd_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_sd_ag == 1 && (ns - wts) > 2048000000 ? 1 : 0;

fn gc80_v80_token_skew_err(e5_tk_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_tk_sk == 1 && diff > 7372800 ? 1 : 0;

fn gc80_v80_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_tk_sk = ext5_fl >= 140737488355328 ? 1 : 0 in
  let h1 = e5_tk_sk == 1 ? ext5_fl - 140737488355328 : ext5_fl in
  let e5_sd_ag = h1 >= 70368744177664 ? 1 : 0 in
  let h2 = e5_sd_ag == 1 ? h1 - 70368744177664 : h1 in
  let e5_tk_ex = h2 >= 35184372088832 ? 1 : 0 in
  let h3 = e5_tk_ex == 1 ? h2 - 35184372088832 : h2 in
  let e5_sd_dn = h3 >= 17592186044416 ? 1 : 0 in
  e5_sd_dn == 1 ? 90310 :
  (e5_tk_ex == 1 ? 90311 :
  (gc80_v80_shard_age_err(e5_sd_ag, lt, rt, ns) == 1 ? 90312 :
  (gc80_v80_token_skew_err(e5_tk_sk, lt, rt) == 1 ? 90313 :
    prev)));

fn gc80_prev_core_v80(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 140737488355328 ? ext5_flags - 140737488355328 : ext5_flags in
  let h2 = h1 >= 70368744177664 ? h1 - 70368744177664 : h1 in
  let h3 = h2 >= 35184372088832 ? h2 - 35184372088832 : h2 in
  let h4 = h3 >= 17592186044416 ? h3 - 17592186044416 : h3 in
  let prev = gc79_prev_core_v79(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 17592186044416 || (prev >= 90001 && prev <= 90309) ? prev :
  gc80_v80_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v81 (GC-RELEASE-V80, jubilee)
// Based on GC-RELEASE-V79 (v80.gs) compiled on historic record clean stack91-rc/gen4 (237,430 B < 240,000 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 48..51 (error codes 90314..90317);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 48 (281474976710656):  ext5_route_denied (e5_ro_dn) -> 90314 (fail-closed)
//   bit 49 (562949953421312):  ext5_stamp_expired (e5_st_ex) -> 90315 (fail-closed)
//   bit 50 (1125899906842624): gc81_v81_route_age_err (e5_ro_ag) -> 90316 (ns - max(lt, rt) > 4096000000)
//   bit 51 (2251799813685248): gc81_v81_stamp_skew_err (e5_st_sk) -> 90317 (abs(lt - rt) > 14745600)

fn gc81_v81_route_age_err(e5_ro_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_ro_ag == 1 && (ns - wts) > 4096000000 ? 1 : 0;

fn gc81_v81_stamp_skew_err(e5_st_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_st_sk == 1 && diff > 14745600 ? 1 : 0;

fn gc81_v81_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_st_sk = ext5_fl >= 2251799813685248 ? 1 : 0 in
  let h1 = e5_st_sk == 1 ? ext5_fl - 2251799813685248 : ext5_fl in
  let e5_ro_ag = h1 >= 1125899906842624 ? 1 : 0 in
  let h2 = e5_ro_ag == 1 ? h1 - 1125899906842624 : h1 in
  let e5_st_ex = h2 >= 562949953421312 ? 1 : 0 in
  let h3 = e5_st_ex == 1 ? h2 - 562949953421312 : h2 in
  let e5_ro_dn = h3 >= 281474976710656 ? 1 : 0 in
  e5_ro_dn == 1 ? 90314 :
  (e5_st_ex == 1 ? 90315 :
  (gc81_v81_route_age_err(e5_ro_ag, lt, rt, ns) == 1 ? 90316 :
  (gc81_v81_stamp_skew_err(e5_st_sk, lt, rt) == 1 ? 90317 :
    prev)));

fn gc81_prev_core_v81(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 2251799813685248 ? ext5_flags - 2251799813685248 : ext5_flags in
  let h2 = h1 >= 1125899906842624 ? h1 - 1125899906842624 : h1 in
  let h3 = h2 >= 562949953421312 ? h2 - 562949953421312 : h2 in
  let h4 = h3 >= 281474976710656 ? h3 - 281474976710656 : h3 in
  let prev = gc80_prev_core_v80(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 281474976710656 || (prev >= 90001 && prev <= 90313) ? prev :
  gc81_v81_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v82 (GC-RELEASE-V81)
// Based on GC-RELEASE-V80 (v81.gs) compiled on historic record clean stack93-rc/gen4 (234,374 B < 234,500 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 52..55 (error codes 90318..90321);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 52 (4503599627370496):  ext5_grant_denied (e5_gr_dn) -> 90318 (fail-closed)
//   bit 53 (9007199254740992):  ext5_nonce2_expired (e5_n2_ex) -> 90319 (fail-closed)
//   bit 54 (18014398509481984): gc82_v82_grant_age_err (e5_gr_ag) -> 90320 (ns - max(lt, rt) > 8192000000)
//   bit 55 (36028797018963968): gc82_v82_nonce2_skew_err (e5_n2_sk) -> 90321 (abs(lt - rt) > 29491200)

fn gc82_v82_grant_age_err(e5_gr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_gr_ag == 1 && (ns - wts) > 8192000000 ? 1 : 0;

fn gc82_v82_nonce2_skew_err(e5_n2_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_n2_sk == 1 && diff > 29491200 ? 1 : 0;

fn gc82_v82_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_n2_sk = ext5_fl >= 36028797018963968 ? 1 : 0 in
  let h1 = e5_n2_sk == 1 ? ext5_fl - 36028797018963968 : ext5_fl in
  let e5_gr_ag = h1 >= 18014398509481984 ? 1 : 0 in
  let h2 = e5_gr_ag == 1 ? h1 - 18014398509481984 : h1 in
  let e5_n2_ex = h2 >= 9007199254740992 ? 1 : 0 in
  let h3 = e5_n2_ex == 1 ? h2 - 9007199254740992 : h2 in
  let e5_gr_dn = h3 >= 4503599627370496 ? 1 : 0 in
  e5_gr_dn == 1 ? 90318 :
  (e5_n2_ex == 1 ? 90319 :
  (gc82_v82_grant_age_err(e5_gr_ag, lt, rt, ns) == 1 ? 90320 :
  (gc82_v82_nonce2_skew_err(e5_n2_sk, lt, rt) == 1 ? 90321 :
    prev)));

fn gc82_prev_core_v82(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 36028797018963968 ? ext5_flags - 36028797018963968 : ext5_flags in
  let h2 = h1 >= 18014398509481984 ? h1 - 18014398509481984 : h1 in
  let h3 = h2 >= 9007199254740992 ? h2 - 9007199254740992 : h2 in
  let h4 = h3 >= 4503599627370496 ? h3 - 4503599627370496 : h3 in
  let prev = gc81_prev_core_v81(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 4503599627370496 || (prev >= 90001 && prev <= 90317) ? prev :
  gc82_v82_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v83 (GC-RELEASE-V82)
// Based on GC-RELEASE-V81 (v82.gs) compiled on record clean stack93-rc/gen4 (234,374 B < 234,500 B)
// Expands ext5_flags (11th scalar, --scalars 11) with bits 56..59 (error codes 90322..90325);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 56 (72057594037927936):  ext5_chain_denied (e5_ch_dn) -> 90322 (fail-closed)
//   bit 57 (144115188075855872): ext5_seal2_expired (e5_s2_ex) -> 90323 (fail-closed)
//   bit 58 (288230376151711744): gc83_v83_chain_age_err (e5_ch_ag) -> 90324 (ns - max(lt, rt) > 16384000000)
//   bit 59 (576460752303423488): gc83_v83_seal2_skew_err (e5_s2_sk) -> 90325 (abs(lt - rt) > 58982400)

fn gc83_v83_chain_age_err(e5_ch_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_ch_ag == 1 && (ns - wts) > 16384000000 ? 1 : 0;

fn gc83_v83_seal2_skew_err(e5_s2_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e5_s2_sk == 1 && diff > 58982400 ? 1 : 0;

fn gc83_v83_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_s2_sk = ext5_fl >= 576460752303423488 ? 1 : 0 in
  let h1 = e5_s2_sk == 1 ? ext5_fl - 576460752303423488 : ext5_fl in
  let e5_ch_ag = h1 >= 288230376151711744 ? 1 : 0 in
  let h2 = e5_ch_ag == 1 ? h1 - 288230376151711744 : h1 in
  let e5_s2_ex = h2 >= 144115188075855872 ? 1 : 0 in
  let h3 = e5_s2_ex == 1 ? h2 - 144115188075855872 : h2 in
  let e5_ch_dn = h3 >= 72057594037927936 ? 1 : 0 in
  e5_ch_dn == 1 ? 90322 :
  (e5_s2_ex == 1 ? 90323 :
  (gc83_v83_chain_age_err(e5_ch_ag, lt, rt, ns) == 1 ? 90324 :
  (gc83_v83_seal2_skew_err(e5_s2_sk, lt, rt) == 1 ? 90325 :
    prev)));

fn gc83_prev_core_v83(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 576460752303423488 ? ext5_flags - 576460752303423488 : ext5_flags in
  let h2 = h1 >= 288230376151711744 ? h1 - 288230376151711744 : h1 in
  let h3 = h2 >= 144115188075855872 ? h2 - 144115188075855872 : h2 in
  let h4 = h3 >= 72057594037927936 ? h3 - 72057594037927936 : h3 in
  let prev = gc82_prev_core_v82(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h4) in
  ext5_flags < 72057594037927936 || (prev >= 90001 && prev <= 90321) ? prev :
  gc83_v83_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v84 (GC-RELEASE-V83)
// Based on GC-RELEASE-V82 (v83.gs) compiled on record clean stack93-rc/gen4 (234,374 B < 234,500 B)
// Closes remaining non-sign bits of ext5_flags (11th scalar, --scalars 11): bits 60..62 (error codes 90326..90328);
// sign bits ext3_flags, ext4_flags, and ext5_flags bit 63 remain strictly untouched:
//   bit 60 (1152921504606846976): ext5_final_denied (e5_fn_dn) -> 90326 (fail-closed)
//   bit 61 (2305843009213693952): ext5_crown_expired (e5_cr_ex) -> 90327 (fail-closed)
//   bit 62 (4611686018427387904): gc84_v84_final_age_err (e5_fn_ag) -> 90328 (ns - max(lt, rt) > 32768000000)

fn gc84_v84_final_age_err(e5_fn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e5_fn_ag == 1 && (ns - wts) > 32768000000 ? 1 : 0;

fn gc84_v84_wrap(prev:int, lt:int, rt:int, ns:int, ext5_fl:int) -> int =
  let e5_fn_ag = ext5_fl >= 4611686018427387904 ? 1 : 0 in
  let h1 = e5_fn_ag == 1 ? ext5_fl - 4611686018427387904 : ext5_fl in
  let e5_cr_ex = h1 >= 2305843009213693952 ? 1 : 0 in
  let h2 = e5_cr_ex == 1 ? h1 - 2305843009213693952 : h1 in
  let e5_fn_dn = h2 >= 1152921504606846976 ? 1 : 0 in
  e5_fn_dn == 1 ? 90326 :
  (e5_cr_ex == 1 ? 90327 :
  (gc84_v84_final_age_err(e5_fn_ag, lt, rt, ns) == 1 ? 90328 :
    prev));

fn gc84_prev_core_v84(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int) -> int =
  let h1 = ext5_flags >= 4611686018427387904 ? ext5_flags - 4611686018427387904 : ext5_flags in
  let h2 = h1 >= 2305843009213693952 ? h1 - 2305843009213693952 : h1 in
  let h3 = h2 >= 1152921504606846976 ? h2 - 1152921504606846976 : h2 in
  let prev = gc83_prev_core_v83(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, h3) in
  ext5_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90325) ? prev :
  gc84_v84_wrap(prev, lt, rt, ns, ext5_flags);

// GreenChat Unified Core v85 (GC-RELEASE-V84)
// Based on GC-RELEASE-V83 (v84.gs) compiled on record clean stack94-rc/gen4 (231,622 B)
// Opens ext6_flags (12th scalar, --scalars 12) bits 0..3 (error codes 90329..90332);
// sign bits ext3_flags, ext4_flags, ext5_flags, and ext6_flags bit 63 remain strictly untouched:
//   bit 0 (1): ext6_layer_denied (e6_ly_dn) -> 90329 (fail-closed)
//   bit 1 (2): ext6_epoch_expired (e6_ep_ex) -> 90330 (fail-closed)
//   bit 2 (4): gc85_v85_layer_age_err (e6_ly_ag) -> 90331 (ns - max(lt, rt) > 65536000000)
//   bit 3 (8): gc85_v85_epoch_skew_err (e6_ep_sk) -> 90332 (abs(lt - rt) > 117964800)

fn gc85_v85_layer_age_err(e6_ly_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_ly_ag == 1 && (ns - wts) > 65536000000 ? 1 : 0;

fn gc85_v85_epoch_skew_err(e6_ep_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_ep_sk == 1 && diff > 117964800 ? 1 : 0;

fn gc85_v85_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_ep_sk = ext6_fl >= 8 ? 1 : 0 in
  let h1 = e6_ep_sk == 1 ? ext6_fl - 8 : ext6_fl in
  let e6_ly_ag = h1 >= 4 ? 1 : 0 in
  let h2 = e6_ly_ag == 1 ? h1 - 4 : h1 in
  let e6_ep_ex = h2 >= 2 ? 1 : 0 in
  let h3 = e6_ep_ex == 1 ? h2 - 2 : h2 in
  let e6_ly_dn = h3 >= 1 ? 1 : 0 in
  e6_ly_dn == 1 ? 90329 :
  (e6_ep_ex == 1 ? 90330 :
  (gc85_v85_layer_age_err(e6_ly_ag, lt, rt, ns) == 1 ? 90331 :
  (gc85_v85_epoch_skew_err(e6_ep_sk, lt, rt) == 1 ? 90332 :
    prev)));

fn gc85_prev_core_v85(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let prev = gc84_prev_core_v84(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags) in
  ext6_flags < 1 || (prev >= 90001 && prev <= 90328) ? prev :
  gc85_v85_wrap(prev, lt, rt, ns, ext6_flags);

// GreenChat Unified Core v86 (GC-RELEASE-V85)
// Based on GC-RELEASE-V84 (v85.gs) on stack94-rc/gen4 (231,622 B), 12-scalar ABI
// Extends ext6_flags with bits 4..7 (error codes 90333..90336):
//   bit 4 (16):  ext6_vault_denied (e6_vl_dn) -> 90333
//   bit 5 (32):  ext6_proof_expired (e6_pr_ex) -> 90334
//   bit 6 (64):  gc86_v86_vault_age_err (e6_vl_ag) -> 90335 (ns - max(lt, rt) > 131072000000)
//   bit 7 (128): gc86_v86_proof_skew_err (e6_pr_sk) -> 90336 (abs(lt - rt) > 235929600)

fn gc86_v86_vault_age_err(e6_vl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_vl_ag == 1 && (ns - wts) > 131072000000 ? 1 : 0;

fn gc86_v86_proof_skew_err(e6_pr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_pr_sk == 1 && diff > 235929600 ? 1 : 0;

fn gc86_v86_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_pr_sk = ext6_fl >= 128 ? 1 : 0 in
  let h1 = e6_pr_sk == 1 ? ext6_fl - 128 : ext6_fl in
  let e6_vl_ag = h1 >= 64 ? 1 : 0 in
  let h2 = e6_vl_ag == 1 ? h1 - 64 : h1 in
  let e6_pr_ex = h2 >= 32 ? 1 : 0 in
  let h3 = e6_pr_ex == 1 ? h2 - 32 : h2 in
  let e6_vl_dn = h3 >= 16 ? 1 : 0 in
  e6_vl_dn == 1 ? 90333 :
  (e6_pr_ex == 1 ? 90334 :
  (gc86_v86_vault_age_err(e6_vl_ag, lt, rt, ns) == 1 ? 90335 :
  (gc86_v86_proof_skew_err(e6_pr_sk, lt, rt) == 1 ? 90336 :
    prev)));

fn gc86_prev_core_v86(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 128 ? ext6_flags - 128 : ext6_flags in
  let h2 = h1 >= 64 ? h1 - 64 : h1 in
  let h3 = h2 >= 32 ? h2 - 32 : h2 in
  let h4 = h3 >= 16 ? h3 - 16 : h3 in
  let prev = gc85_prev_core_v85(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 16 || (prev >= 90001 && prev <= 90332) ? prev :
  gc86_v86_wrap(prev, lt, rt, ns, ext6_flags);

// GreenChat Unified Core v87 (GC-RELEASE-V87)
// Based on v86.gs (220,480 B) on record stack98-rc/gen4 (226,006 B), 12-scalar ABI
// Ref: wave126-2925-clean.patch (sha256 16939fcb3c38ec487334ac22a163b7ca9e548c4f70c7a78d98be610768a72873)
// Extends ext6_flags with bits 8..11 (error codes 90337..90340):
//   bit 8  (256):  ext6_quorum_denied (e6_qm_dn) -> 90337
//   bit 9  (512):  ext6_lease_expired (e6_ls_ex) -> 90338
//   bit 10 (1024): gc87_v87_quorum_age_err (e6_qm_ag) -> 90339 (ns - max(lt, rt) > 262144000000)
//   bit 11 (2048): gc87_v87_lease_skew_err (e6_ls_sk) -> 90340 (abs(lt - rt) > 471859200)

fn gc87_v87_quorum_age_err(e6_qm_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_qm_ag == 1 && (ns - wts) > 262144000000 ? 1 : 0;

fn gc87_v87_lease_skew_err(e6_ls_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_ls_sk == 1 && diff > 471859200 ? 1 : 0;

fn gc87_v87_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_ls_sk = ext6_fl >= 2048 ? 1 : 0 in
  let h1 = e6_ls_sk == 1 ? ext6_fl - 2048 : ext6_fl in
  let e6_qm_ag = h1 >= 1024 ? 1 : 0 in
  let h2 = e6_qm_ag == 1 ? h1 - 1024 : h1 in
  let e6_ls_ex = h2 >= 512 ? 1 : 0 in
  let h3 = e6_ls_ex == 1 ? h2 - 512 : h2 in
  let e6_qm_dn = h3 >= 256 ? 1 : 0 in
  e6_qm_dn == 1 ? 90337 :
  (e6_ls_ex == 1 ? 90338 :
  (gc87_v87_quorum_age_err(e6_qm_ag, lt, rt, ns) == 1 ? 90339 :
  (gc87_v87_lease_skew_err(e6_ls_sk, lt, rt) == 1 ? 90340 :
    prev)));

fn gc87_prev_core_v87(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 2048 ? ext6_flags - 2048 : ext6_flags in
  let h2 = h1 >= 1024 ? h1 - 1024 : h1 in
  let h3 = h2 >= 512 ? h2 - 512 : h2 in
  let h4 = h3 >= 256 ? h3 - 256 : h3 in
  let prev = gc86_prev_core_v86(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 256 || (prev >= 90001 && prev <= 90336) ? prev :
  gc87_v87_wrap(prev, lt, rt, ns, ext6_flags);

// GreenChat Unified Core v88 (GC-RELEASE-V88)
// Based on v87.gs (223,136 B) on record stack98-rc/gen4 (226,006 B), 12-scalar ABI
// Ref: wave126-2945-clean.patch (sha256 06ee8a9e...)
// Extends ext6_flags with bits 12..15 (error codes 90341..90344):
//   bit 12 (4096):  ext6_fence_denied (e6_fn_dn) -> 90341
//   bit 13 (8192):  ext6_grant_expired (e6_gr_ex) -> 90342
//   bit 14 (16384): gc88_v88_fence_age_err (e6_fn_ag) -> 90343 (ns - max(lt, rt) > 524288000000)
//   bit 15 (32768): gc88_v88_grant_skew_err (e6_gr_sk) -> 90344 (abs(lt - rt) > 943718400)

fn gc88_v88_fence_age_err(e6_fn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_fn_ag == 1 && (ns - wts) > 524288000000 ? 1 : 0;

fn gc88_v88_grant_skew_err(e6_gr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_gr_sk == 1 && diff > 943718400 ? 1 : 0;

fn gc88_v88_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_gr_sk = ext6_fl >= 32768 ? 1 : 0 in
  let h1 = e6_gr_sk == 1 ? ext6_fl - 32768 : ext6_fl in
  let e6_fn_ag = h1 >= 16384 ? 1 : 0 in
  let h2 = e6_fn_ag == 1 ? h1 - 16384 : h1 in
  let e6_gr_ex = h2 >= 8192 ? 1 : 0 in
  let h3 = e6_gr_ex == 1 ? h2 - 8192 : h2 in
  let e6_fn_dn = h3 >= 4096 ? 1 : 0 in
  e6_fn_dn == 1 ? 90341 :
  (e6_gr_ex == 1 ? 90342 :
  (gc88_v88_fence_age_err(e6_fn_ag, lt, rt, ns) == 1 ? 90343 :
  (gc88_v88_grant_skew_err(e6_gr_sk, lt, rt) == 1 ? 90344 :
    prev)));

fn gc88_prev_core_v88(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 32768 ? ext6_flags - 32768 : ext6_flags in
  let h2 = h1 >= 16384 ? h1 - 16384 : h1 in
  let h3 = h2 >= 8192 ? h2 - 8192 : h2 in
  let h4 = h3 >= 4096 ? h3 - 4096 : h3 in
  let prev = gc87_prev_core_v87(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 4096 || (prev >= 90001 && prev <= 90340) ? prev :
  gc88_v88_wrap(prev, lt, rt, ns, ext6_flags);

// GreenChat Unified Core v89 (GC-RELEASE-V89)
// Based on v88.gs (225,776 B) on record stack98-rc/gen4 (226,006 B), 12-scalar ABI
// Ref: wave126-2955-clean.patch (sha256 07d12eb1...)
// Extends ext6_flags with bits 16..19 (error codes 90345..90348):
//   bit 16 (65536):  ext6_attest_denied (e6_at_dn) -> 90345
//   bit 17 (131072): ext6_token_expired (e6_tk_ex) -> 90346
//   bit 18 (262144): gc89_v89_attest_age_err (e6_at_ag) -> 90347 (ns - max(lt, rt) > 1048576000000)
//   bit 19 (524288): gc89_v89_token_skew_err (e6_tk_sk) -> 90348 (abs(lt - rt) > 1887436800)

fn gc89_v89_attest_age_err(e6_at_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_at_ag == 1 && (ns - wts) > 1048576000000 ? 1 : 0;

fn gc89_v89_token_skew_err(e6_tk_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_tk_sk == 1 && diff > 1887436800 ? 1 : 0;

fn gc89_v89_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_tk_sk = ext6_fl >= 524288 ? 1 : 0 in
  let h1 = e6_tk_sk == 1 ? ext6_fl - 524288 : ext6_fl in
  let e6_at_ag = h1 >= 262144 ? 1 : 0 in
  let h2 = e6_at_ag == 1 ? h1 - 262144 : h1 in
  let e6_tk_ex = h2 >= 131072 ? 1 : 0 in
  let h3 = e6_tk_ex == 1 ? h2 - 131072 : h2 in
  let e6_at_dn = h3 >= 65536 ? 1 : 0 in
  e6_at_dn == 1 ? 90345 :
  (e6_tk_ex == 1 ? 90346 :
  (gc89_v89_attest_age_err(e6_at_ag, lt, rt, ns) == 1 ? 90347 :
  (gc89_v89_token_skew_err(e6_tk_sk, lt, rt) == 1 ? 90348 :
    prev)));

fn gc89_prev_core_v89(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 524288 ? ext6_flags - 524288 : ext6_flags in
  let h2 = h1 >= 262144 ? h1 - 262144 : h1 in
  let h3 = h2 >= 131072 ? h2 - 131072 : h2 in
  let h4 = h3 >= 65536 ? h3 - 65536 : h3 in
  let prev = gc88_prev_core_v88(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 65536 || (prev >= 90001 && prev <= 90344) ? prev :
  gc89_v89_wrap(prev, lt, rt, ns, ext6_flags);

// GreenChat Unified Core v90 (GC-RELEASE-V90, jubilee)
// Based on v89.gs (228,416 B) on record stack98-rc/gen4 (226,006 B), 12-scalar ABI
// Ref: wave126-2965-clean.patch (sha256 83c12db7...)
// Extends ext6_flags with bits 20..23 (error codes 90349..90352):
//   bit 20 (1048576): ext6_seal_denied (e6_sl_dn) -> 90349
//   bit 21 (2097152): ext6_nonce_expired (e6_nc_ex) -> 90350
//   bit 22 (4194304): gc90_v90_seal_age_err (e6_sl_ag) -> 90351 (ns - max(lt, rt) > 2097152000000)
//   bit 23 (8388608): gc90_v90_nonce_skew_err (e6_nc_sk) -> 90352 (abs(lt - rt) > 3774873600)

fn gc90_v90_seal_age_err(e6_sl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_sl_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc90_v90_nonce_skew_err(e6_nc_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_nc_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc90_v90_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_nc_sk = ext6_fl >= 8388608 ? 1 : 0 in
  let h1 = e6_nc_sk == 1 ? ext6_fl - 8388608 : ext6_fl in
  let e6_sl_ag = h1 >= 4194304 ? 1 : 0 in
  let h2 = e6_sl_ag == 1 ? h1 - 4194304 : h1 in
  let e6_nc_ex = h2 >= 2097152 ? 1 : 0 in
  let h3 = e6_nc_ex == 1 ? h2 - 2097152 : h2 in
  let e6_sl_dn = h3 >= 1048576 ? 1 : 0 in
  e6_sl_dn == 1 ? 90349 :
  (e6_nc_ex == 1 ? 90350 :
  (gc90_v90_seal_age_err(e6_sl_ag, lt, rt, ns) == 1 ? 90351 :
  (gc90_v90_nonce_skew_err(e6_nc_sk, lt, rt) == 1 ? 90352 :
    prev)));

fn gc90_prev_core_v90(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 8388608 ? ext6_flags - 8388608 : ext6_flags in
  let h2 = h1 >= 4194304 ? h1 - 4194304 : h1 in
  let h3 = h2 >= 2097152 ? h2 - 2097152 : h2 in
  let h4 = h3 >= 1048576 ? h3 - 1048576 : h3 in
  let prev = gc89_prev_core_v89(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 1048576 || (prev >= 90001 && prev <= 90348) ? prev :
  gc90_v90_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V91: ext6_flags bits 24..27 (codes 90353..90356; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 24 (16777216):  ext6_dock_denied (e6_dk_dn) -> 90353 (fail-closed)
//   bit 25 (33554432):  ext6_dock_expired (e6_dk_ex) -> 90354 (fail-closed)
//   bit 26 (67108864):  gc91_v91_dock_age_err (e6_dk_ag) -> 90355 (ns - max(lt, rt) > 2097152000000)
//   bit 27 (134217728): gc91_v91_dock_skew_err (e6_dk_sk) -> 90356 (abs(lt - rt) > 3774873600)

fn gc91_v91_dock_age_err(e6_dk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_dk_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc91_v91_dock_skew_err(e6_dk_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_dk_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc91_v91_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_dk_sk = ext6_fl >= 134217728 ? 1 : 0 in
  let h1 = e6_dk_sk == 1 ? ext6_fl - 134217728 : ext6_fl in
  let e6_dk_ag = h1 >= 67108864 ? 1 : 0 in
  let h2 = e6_dk_ag == 1 ? h1 - 67108864 : h1 in
  let e6_dk_ex = h2 >= 33554432 ? 1 : 0 in
  let h3 = e6_dk_ex == 1 ? h2 - 33554432 : h2 in
  let e6_dk_dn = h3 >= 16777216 ? 1 : 0 in
  e6_dk_dn == 1 ? 90353 :
  (e6_dk_ex == 1 ? 90354 :
  (gc91_v91_dock_age_err(e6_dk_ag, lt, rt, ns) == 1 ? 90355 :
  (gc91_v91_dock_skew_err(e6_dk_sk, lt, rt) == 1 ? 90356 :
    prev)));

fn gc91_prev_core_v91(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 134217728 ? ext6_flags - 134217728 : ext6_flags in
  let h2 = h1 >= 67108864 ? h1 - 67108864 : h1 in
  let h3 = h2 >= 33554432 ? h2 - 33554432 : h2 in
  let h4 = h3 >= 16777216 ? h3 - 16777216 : h3 in
  let prev = gc90_prev_core_v90(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 16777216 || (prev >= 90001 && prev <= 90352) ? prev :
  gc91_v91_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V92: ext6_flags bits 28..31 (codes 90357..90360; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 28 (268435456):  ext6_dock_model_denied (e6_dm_dn) -> 90357 (fail-closed)
//   bit 29 (536870912):  ext6_dock_model_expired (e6_dm_ex) -> 90358 (fail-closed)
//   bit 30 (1073741824): gc92_v92_dock_model_age_err (e6_dm_ag) -> 90359 (ns - max(lt, rt) > 2097152000000)
//   bit 31 (2147483648): gc92_v92_dock_model_skew_err (e6_dm_sk) -> 90360 (abs(lt - rt) > 3774873600)

fn gc92_v92_dock_model_age_err(e6_dm_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_dm_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc92_v92_dock_model_skew_err(e6_dm_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_dm_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc92_v92_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_dm_sk = ext6_fl >= 2147483648 ? 1 : 0 in
  let h1 = e6_dm_sk == 1 ? ext6_fl - 2147483648 : ext6_fl in
  let e6_dm_ag = h1 >= 1073741824 ? 1 : 0 in
  let h2 = e6_dm_ag == 1 ? h1 - 1073741824 : h1 in
  let e6_dm_ex = h2 >= 536870912 ? 1 : 0 in
  let h3 = e6_dm_ex == 1 ? h2 - 536870912 : h2 in
  let e6_dm_dn = h3 >= 268435456 ? 1 : 0 in
  e6_dm_dn == 1 ? 90357 :
  (e6_dm_ex == 1 ? 90358 :
  (gc92_v92_dock_model_age_err(e6_dm_ag, lt, rt, ns) == 1 ? 90359 :
  (gc92_v92_dock_model_skew_err(e6_dm_sk, lt, rt) == 1 ? 90360 :
    prev)));

fn gc92_prev_core_v92(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 2147483648 ? ext6_flags - 2147483648 : ext6_flags in
  let h2 = h1 >= 1073741824 ? h1 - 1073741824 : h1 in
  let h3 = h2 >= 536870912 ? h2 - 536870912 : h2 in
  let h4 = h3 >= 268435456 ? h3 - 268435456 : h3 in
  let prev = gc91_prev_core_v91(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 268435456 || (prev >= 90001 && prev <= 90356) ? prev :
  gc92_v92_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V93: ext6_flags bits 32..35 (codes 90361..90364; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 32 (4294967296):  ext6_dock_pos_denied (e6_dp_dn) -> 90361 (fail-closed)
//   bit 33 (8589934592):  ext6_dock_pos_expired (e6_dp_ex) -> 90362 (fail-closed)
//   bit 34 (17179869184): gc93_v93_dock_pos_age_err (e6_dp_ag) -> 90363 (ns - max(lt, rt) > 2097152000000)
//   bit 35 (34359738368): gc93_v93_dock_pos_skew_err (e6_dp_sk) -> 90364 (abs(lt - rt) > 3774873600)

fn gc93_v93_dock_pos_age_err(e6_dp_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_dp_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc93_v93_dock_pos_skew_err(e6_dp_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_dp_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc93_v93_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_dp_sk = ext6_fl >= 34359738368 ? 1 : 0 in
  let h1 = e6_dp_sk == 1 ? ext6_fl - 34359738368 : ext6_fl in
  let e6_dp_ag = h1 >= 17179869184 ? 1 : 0 in
  let h2 = e6_dp_ag == 1 ? h1 - 17179869184 : h1 in
  let e6_dp_ex = h2 >= 8589934592 ? 1 : 0 in
  let h3 = e6_dp_ex == 1 ? h2 - 8589934592 : h2 in
  let e6_dp_dn = h3 >= 4294967296 ? 1 : 0 in
  e6_dp_dn == 1 ? 90361 :
  (e6_dp_ex == 1 ? 90362 :
  (gc93_v93_dock_pos_age_err(e6_dp_ag, lt, rt, ns) == 1 ? 90363 :
  (gc93_v93_dock_pos_skew_err(e6_dp_sk, lt, rt) == 1 ? 90364 :
    prev)));

fn gc93_prev_core_v93(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 34359738368 ? ext6_flags - 34359738368 : ext6_flags in
  let h2 = h1 >= 17179869184 ? h1 - 17179869184 : h1 in
  let h3 = h2 >= 8589934592 ? h2 - 8589934592 : h2 in
  let h4 = h3 >= 4294967296 ? h3 - 4294967296 : h3 in
  let prev = gc92_prev_core_v92(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 4294967296 || (prev >= 90001 && prev <= 90360) ? prev :
  gc93_v93_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V94: ext6_flags bits 36..39 (codes 90365..90368; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 36 (68719476736):  ext6_dock_press_denied (e6_pr_dn) -> 90365 (fail-closed)
//   bit 37 (137438953472): ext6_dock_press_expired (e6_pr_ex) -> 90366 (fail-closed)
//   bit 38 (274877906944): gc94_v94_dock_press_age_err (e6_pr_ag) -> 90367 (ns - max(lt, rt) > 2097152000000)
//   bit 39 (549755813888): gc94_v94_dock_press_skew_err (e6_pr_sk) -> 90368 (abs(lt - rt) > 3774873600)

fn gc94_v94_dock_press_age_err(e6_pr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_pr_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc94_v94_dock_press_skew_err(e6_pr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_pr_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc94_v94_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_pr_sk = ext6_fl >= 549755813888 ? 1 : 0 in
  let h1 = e6_pr_sk == 1 ? ext6_fl - 549755813888 : ext6_fl in
  let e6_pr_ag = h1 >= 274877906944 ? 1 : 0 in
  let h2 = e6_pr_ag == 1 ? h1 - 274877906944 : h1 in
  let e6_pr_ex = h2 >= 137438953472 ? 1 : 0 in
  let h3 = e6_pr_ex == 1 ? h2 - 137438953472 : h2 in
  let e6_pr_dn = h3 >= 68719476736 ? 1 : 0 in
  e6_pr_dn == 1 ? 90365 :
  (e6_pr_ex == 1 ? 90366 :
  (gc94_v94_dock_press_age_err(e6_pr_ag, lt, rt, ns) == 1 ? 90367 :
  (gc94_v94_dock_press_skew_err(e6_pr_sk, lt, rt) == 1 ? 90368 :
    prev)));

fn gc94_prev_core_v94(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 549755813888 ? ext6_flags - 549755813888 : ext6_flags in
  let h2 = h1 >= 274877906944 ? h1 - 274877906944 : h1 in
  let h3 = h2 >= 137438953472 ? h2 - 137438953472 : h2 in
  let h4 = h3 >= 68719476736 ? h3 - 68719476736 : h3 in
  let prev = gc93_prev_core_v93(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 68719476736 || (prev >= 90001 && prev <= 90364) ? prev :
  gc94_v94_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V95: ext6_flags bits 40..43 (codes 90369..90372; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 40 (1099511627776): ext6_upd_check_denied (e6_uc_dn) -> 90369 (fail-closed)
//   bit 41 (2199023255552): ext6_upd_check_expired (e6_uc_ex) -> 90370 (fail-closed)
//   bit 42 (4398046511104): gc95_v95_upd_check_age_err (e6_uc_ag) -> 90371 (ns - max(lt, rt) > 2097152000000)
//   bit 43 (8796093022208): gc95_v95_upd_check_skew_err (e6_uc_sk) -> 90372 (abs(lt - rt) > 3774873600)

fn gc95_v95_upd_check_age_err(e6_uc_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_uc_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc95_v95_upd_check_skew_err(e6_uc_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_uc_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc95_v95_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_uc_sk = ext6_fl >= 8796093022208 ? 1 : 0 in
  let h1 = e6_uc_sk == 1 ? ext6_fl - 8796093022208 : ext6_fl in
  let e6_uc_ag = h1 >= 4398046511104 ? 1 : 0 in
  let h2 = e6_uc_ag == 1 ? h1 - 4398046511104 : h1 in
  let e6_uc_ex = h2 >= 2199023255552 ? 1 : 0 in
  let h3 = e6_uc_ex == 1 ? h2 - 2199023255552 : h2 in
  let e6_uc_dn = h3 >= 1099511627776 ? 1 : 0 in
  e6_uc_dn == 1 ? 90369 :
  (e6_uc_ex == 1 ? 90370 :
  (gc95_v95_upd_check_age_err(e6_uc_ag, lt, rt, ns) == 1 ? 90371 :
  (gc95_v95_upd_check_skew_err(e6_uc_sk, lt, rt) == 1 ? 90372 :
    prev)));

fn gc95_prev_core_v95(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 8796093022208 ? ext6_flags - 8796093022208 : ext6_flags in
  let h2 = h1 >= 4398046511104 ? h1 - 4398046511104 : h1 in
  let h3 = h2 >= 2199023255552 ? h2 - 2199023255552 : h2 in
  let h4 = h3 >= 1099511627776 ? h3 - 1099511627776 : h3 in
  let prev = gc94_prev_core_v94(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 1099511627776 || (prev >= 90001 && prev <= 90368) ? prev :
  gc95_v95_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V96: ext6_flags bits 44..47 (codes 90373..90376; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 44 (17592186044416):  ext6_ban_screen_denied (e6_bs_dn) -> 90373 (fail-closed)
//   bit 45 (35184372088832):  ext6_ban_screen_expired (e6_bs_ex) -> 90374 (fail-closed)
//   bit 46 (70368744177664):  gc96_v96_ban_screen_age_err (e6_bs_ag) -> 90375 (ns - max(lt, rt) > 2097152000000)
//   bit 47 (140737488355328): gc96_v96_ban_screen_skew_err (e6_bs_sk) -> 90376 (abs(lt - rt) > 3774873600)

fn gc96_v96_ban_screen_age_err(e6_bs_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_bs_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc96_v96_ban_screen_skew_err(e6_bs_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_bs_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc96_v96_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_bs_sk = ext6_fl >= 140737488355328 ? 1 : 0 in
  let h1 = e6_bs_sk == 1 ? ext6_fl - 140737488355328 : ext6_fl in
  let e6_bs_ag = h1 >= 70368744177664 ? 1 : 0 in
  let h2 = e6_bs_ag == 1 ? h1 - 70368744177664 : h1 in
  let e6_bs_ex = h2 >= 35184372088832 ? 1 : 0 in
  let h3 = e6_bs_ex == 1 ? h2 - 35184372088832 : h2 in
  let e6_bs_dn = h3 >= 17592186044416 ? 1 : 0 in
  e6_bs_dn == 1 ? 90373 :
  (e6_bs_ex == 1 ? 90374 :
  (gc96_v96_ban_screen_age_err(e6_bs_ag, lt, rt, ns) == 1 ? 90375 :
  (gc96_v96_ban_screen_skew_err(e6_bs_sk, lt, rt) == 1 ? 90376 :
    prev)));

fn gc96_prev_core_v96(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 140737488355328 ? ext6_flags - 140737488355328 : ext6_flags in
  let h2 = h1 >= 70368744177664 ? h1 - 70368744177664 : h1 in
  let h3 = h2 >= 35184372088832 ? h2 - 35184372088832 : h2 in
  let h4 = h3 >= 17592186044416 ? h3 - 17592186044416 : h3 in
  let prev = gc95_prev_core_v95(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 17592186044416 || (prev >= 90001 && prev <= 90372) ? prev :
  gc96_v96_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V97: ext6_flags bits 48..51 (codes 90377..90380; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 48 (281474976710656):  ext6_scr_gate_denied (e6_sg_dn) -> 90377 (fail-closed)
//   bit 49 (562949953421312):  ext6_scr_gate_expired (e6_sg_ex) -> 90378 (fail-closed)
//   bit 50 (1125899906842624): gc97_v97_scr_gate_age_err (e6_sg_ag) -> 90379 (ns - max(lt, rt) > 2097152000000)
//   bit 51 (2251799813685248): gc97_v97_scr_gate_skew_err (e6_sg_sk) -> 90380 (abs(lt - rt) > 3774873600)

fn gc97_v97_scr_gate_age_err(e6_sg_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_sg_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc97_v97_scr_gate_skew_err(e6_sg_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_sg_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc97_v97_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_sg_sk = ext6_fl >= 2251799813685248 ? 1 : 0 in
  let h1 = e6_sg_sk == 1 ? ext6_fl - 2251799813685248 : ext6_fl in
  let e6_sg_ag = h1 >= 1125899906842624 ? 1 : 0 in
  let h2 = e6_sg_ag == 1 ? h1 - 1125899906842624 : h1 in
  let e6_sg_ex = h2 >= 562949953421312 ? 1 : 0 in
  let h3 = e6_sg_ex == 1 ? h2 - 562949953421312 : h2 in
  let e6_sg_dn = h3 >= 281474976710656 ? 1 : 0 in
  e6_sg_dn == 1 ? 90377 :
  (e6_sg_ex == 1 ? 90378 :
  (gc97_v97_scr_gate_age_err(e6_sg_ag, lt, rt, ns) == 1 ? 90379 :
  (gc97_v97_scr_gate_skew_err(e6_sg_sk, lt, rt) == 1 ? 90380 :
    prev)));

fn gc97_prev_core_v97(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 2251799813685248 ? ext6_flags - 2251799813685248 : ext6_flags in
  let h2 = h1 >= 1125899906842624 ? h1 - 1125899906842624 : h1 in
  let h3 = h2 >= 562949953421312 ? h2 - 562949953421312 : h2 in
  let h4 = h3 >= 281474976710656 ? h3 - 281474976710656 : h3 in
  let prev = gc96_prev_core_v96(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 281474976710656 || (prev >= 90001 && prev <= 90376) ? prev :
  gc97_v97_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V98: ext6_flags bits 52..55 (codes 90381..90384; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 52 (4503599627370496):  ext6_notif_gate_denied (e6_ng_dn) -> 90381 (fail-closed)
//   bit 53 (9007199254740992):  ext6_notif_gate_expired (e6_ng_ex) -> 90382 (fail-closed)
//   bit 54 (18014398509481984): gc98_v98_notif_gate_age_err (e6_ng_ag) -> 90383 (ns - max(lt, rt) > 2097152000000)
//   bit 55 (36028797018963968): gc98_v98_notif_gate_skew_err (e6_ng_sk) -> 90384 (abs(lt - rt) > 3774873600)

fn gc98_v98_notif_gate_age_err(e6_ng_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_ng_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc98_v98_notif_gate_skew_err(e6_ng_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_ng_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc98_v98_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_ng_sk = ext6_fl >= 36028797018963968 ? 1 : 0 in
  let h1 = e6_ng_sk == 1 ? ext6_fl - 36028797018963968 : ext6_fl in
  let e6_ng_ag = h1 >= 18014398509481984 ? 1 : 0 in
  let h2 = e6_ng_ag == 1 ? h1 - 18014398509481984 : h1 in
  let e6_ng_ex = h2 >= 9007199254740992 ? 1 : 0 in
  let h3 = e6_ng_ex == 1 ? h2 - 9007199254740992 : h2 in
  let e6_ng_dn = h3 >= 4503599627370496 ? 1 : 0 in
  e6_ng_dn == 1 ? 90381 :
  (e6_ng_ex == 1 ? 90382 :
  (gc98_v98_notif_gate_age_err(e6_ng_ag, lt, rt, ns) == 1 ? 90383 :
  (gc98_v98_notif_gate_skew_err(e6_ng_sk, lt, rt) == 1 ? 90384 :
    prev)));

fn gc98_prev_core_v98(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 36028797018963968 ? ext6_flags - 36028797018963968 : ext6_flags in
  let h2 = h1 >= 18014398509481984 ? h1 - 18014398509481984 : h1 in
  let h3 = h2 >= 9007199254740992 ? h2 - 9007199254740992 : h2 in
  let h4 = h3 >= 4503599627370496 ? h3 - 4503599627370496 : h3 in
  let prev = gc97_prev_core_v97(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 4503599627370496 || (prev >= 90001 && prev <= 90380) ? prev :
  gc98_v98_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V99: ext6_flags bits 56..59 (codes 90385..90388; sign bits ext3/ext4/ext5/ext6 bit 63 untouched)
//   bit 56 (72057594037927936):  ext6_attach_gate_denied (e6_ag_dn) -> 90385 (fail-closed)
//   bit 57 (144115188075855872): ext6_attach_gate_expired (e6_ag_ex) -> 90386 (fail-closed)
//   bit 58 (288230376151711744): gc99_v99_attach_gate_age_err (e6_ag_ag) -> 90387 (ns - max(lt, rt) > 2097152000000)
//   bit 59 (576460752303423488): gc99_v99_attach_gate_skew_err (e6_ag_sk) -> 90388 (abs(lt - rt) > 3774873600)

fn gc99_v99_attach_gate_age_err(e6_ag_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e6_ag_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc99_v99_attach_gate_skew_err(e6_ag_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_ag_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc99_v99_wrap(prev:int, lt:int, rt:int, ns:int, ext6_fl:int) -> int =
  let e6_ag_sk = ext6_fl >= 576460752303423488 ? 1 : 0 in
  let h1 = e6_ag_sk == 1 ? ext6_fl - 576460752303423488 : ext6_fl in
  let e6_ag_ag = h1 >= 288230376151711744 ? 1 : 0 in
  let h2 = e6_ag_ag == 1 ? h1 - 288230376151711744 : h1 in
  let e6_ag_ex = h2 >= 144115188075855872 ? 1 : 0 in
  let h3 = e6_ag_ex == 1 ? h2 - 144115188075855872 : h2 in
  let e6_ag_dn = h3 >= 72057594037927936 ? 1 : 0 in
  e6_ag_dn == 1 ? 90385 :
  (e6_ag_ex == 1 ? 90386 :
  (gc99_v99_attach_gate_age_err(e6_ag_ag, lt, rt, ns) == 1 ? 90387 :
  (gc99_v99_attach_gate_skew_err(e6_ag_sk, lt, rt) == 1 ? 90388 :
    prev)));

fn gc99_prev_core_v99(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 576460752303423488 ? ext6_flags - 576460752303423488 : ext6_flags in
  let h2 = h1 >= 288230376151711744 ? h1 - 288230376151711744 : h1 in
  let h3 = h2 >= 144115188075855872 ? h2 - 144115188075855872 : h2 in
  let h4 = h3 >= 72057594037927936 ? h3 - 72057594037927936 : h3 in
  let prev = gc98_prev_core_v98(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h4) in
  ext6_flags < 72057594037927936 || (prev >= 90001 && prev <= 90384) ? prev :
  gc99_v99_wrap(prev, lt, rt, ns, ext6_flags);

// GC-RELEASE-V100 (JUBILEE): ext6_flags bits 60..62 ONLY (codes 90389..90391; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 60 (1152921504606846976): ext6_jubilee_gate_denied (e6_jb_dn) -> 90389 (fail-closed)
//   bit 61 (2305843009213693952): ext6_jubilee_gate_expired (e6_jb_ex) -> 90390 (fail-closed)
//   bit 62 (4611686018427387904): gc100_v100_jubilee_gate_skew_err (e6_jb_sk) -> 90391 (abs(lt - rt) > 3774873600)

fn gc100_v100_jubilee_gate_skew_err(e6_jb_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e6_jb_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc100_v100_wrap(prev:int, lt:int, rt:int, ext6_fl:int) -> int =
  let e6_jb_sk = ext6_fl >= 4611686018427387904 ? 1 : 0 in
  let h1 = e6_jb_sk == 1 ? ext6_fl - 4611686018427387904 : ext6_fl in
  let e6_jb_ex = h1 >= 2305843009213693952 ? 1 : 0 in
  let h2 = e6_jb_ex == 1 ? h1 - 2305843009213693952 : h1 in
  let e6_jb_dn = h2 >= 1152921504606846976 ? 1 : 0 in
  e6_jb_dn == 1 ? 90389 :
  (e6_jb_ex == 1 ? 90390 :
  (gc100_v100_jubilee_gate_skew_err(e6_jb_sk, lt, rt) == 1 ? 90391 :
    prev));

fn gc100_prev_core_v100(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int) -> int =
  let h1 = ext6_flags >= 4611686018427387904 ? ext6_flags - 4611686018427387904 : ext6_flags in
  let h2 = h1 >= 2305843009213693952 ? h1 - 2305843009213693952 : h1 in
  let h3 = h2 >= 1152921504606846976 ? h2 - 1152921504606846976 : h2 in
  let prev = gc99_prev_core_v99(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, h3) in
  ext6_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90388) ? prev :
  gc100_v100_wrap(prev, lt, rt, ext6_flags);

// GC-RELEASE-V101: ext7_flags bits 0..3 (13-scalar ABI; codes 90392..90395; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 0 (1): ext7_boot_gate_denied (e7_bg_dn) -> 90392 (fail-closed)
//   bit 1 (2): ext7_boot_gate_expired (e7_bg_ex) -> 90393 (fail-closed)
//   bit 2 (4): gc101_v101_boot_gate_age_err (e7_bg_ag) -> 90394 (ns - max(lt, rt) > 2097152000000)
//   bit 3 (8): gc101_v101_boot_gate_skew_err (e7_bg_sk) -> 90395 (abs(lt - rt) > 3774873600)

fn gc101_v101_boot_gate_age_err(e7_bg_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_bg_ag == 1 && (ns - wts) > 2097152000000 ? 1 : 0;

fn gc101_v101_boot_gate_skew_err(e7_bg_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_bg_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc101_v101_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_bg_sk = ext7_fl >= 8 ? 1 : 0 in
  let h1 = e7_bg_sk == 1 ? ext7_fl - 8 : ext7_fl in
  let e7_bg_ag = h1 >= 4 ? 1 : 0 in
  let h2 = e7_bg_ag == 1 ? h1 - 4 : h1 in
  let e7_bg_ex = h2 >= 2 ? 1 : 0 in
  let h3 = e7_bg_ex == 1 ? h2 - 2 : h2 in
  let e7_bg_dn = h3 >= 1 ? 1 : 0 in
  e7_bg_dn == 1 ? 90392 :
  (e7_bg_ex == 1 ? 90393 :
  (gc101_v101_boot_gate_age_err(e7_bg_ag, lt, rt, ns) == 1 ? 90394 :
  (gc101_v101_boot_gate_skew_err(e7_bg_sk, lt, rt) == 1 ? 90395 :
    prev)));

fn gc101_prev_core_v101(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let prev = gc100_prev_core_v100(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags) in
  ext7_flags < 1 || (prev >= 90001 && prev <= 90391) ? prev :
  gc101_v101_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V102: ext7_flags bits 4..7 (13-scalar ABI; codes 90396..90399; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 4 (16):  ext7_avatar_gate_denied (e7_av_dn) -> 90396 (fail-closed)
//   bit 5 (32):  ext7_avatar_gate_expired (e7_av_ex) -> 90397 (fail-closed)
//   bit 6 (64):  gc102_v102_avatar_gate_age_err (e7_av_ag) -> 90398 (ns - max(lt, rt) > 60000)
//   bit 7 (128): gc102_v102_avatar_gate_skew_err (e7_av_sk) -> 90399 (abs(lt - rt) > 3774873600)

fn gc102_v102_avatar_gate_age_err(e7_av_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_av_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc102_v102_avatar_gate_skew_err(e7_av_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_av_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc102_v102_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_av_sk = ext7_fl >= 128 ? 1 : 0 in
  let h1 = e7_av_sk == 1 ? ext7_fl - 128 : ext7_fl in
  let e7_av_ag = h1 >= 64 ? 1 : 0 in
  let h2 = e7_av_ag == 1 ? h1 - 64 : h1 in
  let e7_av_ex = h2 >= 32 ? 1 : 0 in
  let h3 = e7_av_ex == 1 ? h2 - 32 : h2 in
  let e7_av_dn = h3 >= 16 ? 1 : 0 in
  e7_av_dn == 1 ? 90396 :
  (e7_av_ex == 1 ? 90397 :
  (gc102_v102_avatar_gate_age_err(e7_av_ag, lt, rt, ns) == 1 ? 90398 :
  (gc102_v102_avatar_gate_skew_err(e7_av_sk, lt, rt) == 1 ? 90399 :
    prev)));

fn gc102_prev_core_v102(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 128 ? ext7_flags - 128 : ext7_flags in
  let h2 = h1 >= 64 ? h1 - 64 : h1 in
  let h3 = h2 >= 32 ? h2 - 32 : h2 in
  let h4 = h3 >= 16 ? h3 - 16 : h3 in
  let prev = gc101_prev_core_v101(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 16 || (prev >= 90001 && prev <= 90395) ? prev :
  gc102_v102_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V103: ext7_flags bits 8..11 (13-scalar ABI; codes 90400..90403; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 8 (256):   ext7_media_gate_denied (e7_md_dn) -> 90400 (fail-closed)
//   bit 9 (512):   ext7_media_gate_expired (e7_md_ex) -> 90401 (fail-closed)
//   bit 10 (1024): gc103_v103_media_gate_age_err (e7_md_ag) -> 90402 (ns - max(lt, rt) > 60000)
//   bit 11 (2048): gc103_v103_media_gate_skew_err (e7_md_sk) -> 90403 (abs(lt - rt) > 3774873600)

fn gc103_v103_media_gate_age_err(e7_md_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_md_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc103_v103_media_gate_skew_err(e7_md_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_md_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc103_v103_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_md_sk = ext7_fl >= 2048 ? 1 : 0 in
  let h1 = e7_md_sk == 1 ? ext7_fl - 2048 : ext7_fl in
  let e7_md_ag = h1 >= 1024 ? 1 : 0 in
  let h2 = e7_md_ag == 1 ? h1 - 1024 : h1 in
  let e7_md_ex = h2 >= 512 ? 1 : 0 in
  let h3 = e7_md_ex == 1 ? h2 - 512 : h2 in
  let e7_md_dn = h3 >= 256 ? 1 : 0 in
  e7_md_dn == 1 ? 90400 :
  (e7_md_ex == 1 ? 90401 :
  (gc103_v103_media_gate_age_err(e7_md_ag, lt, rt, ns) == 1 ? 90402 :
  (gc103_v103_media_gate_skew_err(e7_md_sk, lt, rt) == 1 ? 90403 :
    prev)));

fn gc103_prev_core_v103(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 2048 ? ext7_flags - 2048 : ext7_flags in
  let h2 = h1 >= 1024 ? h1 - 1024 : h1 in
  let h3 = h2 >= 512 ? h2 - 512 : h2 in
  let h4 = h3 >= 256 ? h3 - 256 : h3 in
  let prev = gc102_prev_core_v102(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 256 || (prev >= 90001 && prev <= 90399) ? prev :
  gc103_v103_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V104: ext7_flags bits 12..15 (13-scalar ABI; codes 90404..90407; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 12 (4096):  ext7_presence_gate_denied (e7_pr_dn) -> 90404 (fail-closed)
//   bit 13 (8192):  ext7_presence_gate_expired (e7_pr_ex) -> 90405 (fail-closed)
//   bit 14 (16384): gc104_v104_presence_gate_age_err (e7_pr_ag) -> 90406 (ns - max(lt, rt) > 60000)
//   bit 15 (32768): gc104_v104_presence_gate_skew_err (e7_pr_sk) -> 90407 (abs(lt - rt) > 3774873600)

fn gc104_v104_presence_gate_age_err(e7_pr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_pr_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc104_v104_presence_gate_skew_err(e7_pr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_pr_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc104_v104_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_pr_sk = ext7_fl >= 32768 ? 1 : 0 in
  let h1 = e7_pr_sk == 1 ? ext7_fl - 32768 : ext7_fl in
  let e7_pr_ag = h1 >= 16384 ? 1 : 0 in
  let h2 = e7_pr_ag == 1 ? h1 - 16384 : h1 in
  let e7_pr_ex = h2 >= 8192 ? 1 : 0 in
  let h3 = e7_pr_ex == 1 ? h2 - 8192 : h2 in
  let e7_pr_dn = h3 >= 4096 ? 1 : 0 in
  e7_pr_dn == 1 ? 90404 :
  (e7_pr_ex == 1 ? 90405 :
  (gc104_v104_presence_gate_age_err(e7_pr_ag, lt, rt, ns) == 1 ? 90406 :
  (gc104_v104_presence_gate_skew_err(e7_pr_sk, lt, rt) == 1 ? 90407 :
    prev)));

fn gc104_prev_core_v104(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 32768 ? ext7_flags - 32768 : ext7_flags in
  let h2 = h1 >= 16384 ? h1 - 16384 : h1 in
  let h3 = h2 >= 8192 ? h2 - 8192 : h2 in
  let h4 = h3 >= 4096 ? h3 - 4096 : h3 in
  let prev = gc103_prev_core_v103(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 4096 || (prev >= 90001 && prev <= 90403) ? prev :
  gc104_v104_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V105: ext7_flags bits 16..19 (13-scalar ABI; codes 90408..90411; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 16 (65536):  ext7_typing_gate_denied (e7_ty_dn) -> 90408 (fail-closed)
//   bit 17 (131072): ext7_typing_gate_expired (e7_ty_ex) -> 90409 (fail-closed)
//   bit 18 (262144): gc105_v105_typing_gate_age_err (e7_ty_ag) -> 90410 (ns - max(lt, rt) > 60000)
//   bit 19 (524288): gc105_v105_typing_gate_skew_err (e7_ty_sk) -> 90411 (abs(lt - rt) > 3774873600)

fn gc105_v105_typing_gate_age_err(e7_ty_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_ty_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc105_v105_typing_gate_skew_err(e7_ty_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_ty_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc105_v105_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_ty_sk = ext7_fl >= 524288 ? 1 : 0 in
  let h1 = e7_ty_sk == 1 ? ext7_fl - 524288 : ext7_fl in
  let e7_ty_ag = h1 >= 262144 ? 1 : 0 in
  let h2 = e7_ty_ag == 1 ? h1 - 262144 : h1 in
  let e7_ty_ex = h2 >= 131072 ? 1 : 0 in
  let h3 = e7_ty_ex == 1 ? h2 - 131072 : h2 in
  let e7_ty_dn = h3 >= 65536 ? 1 : 0 in
  e7_ty_dn == 1 ? 90408 :
  (e7_ty_ex == 1 ? 90409 :
  (gc105_v105_typing_gate_age_err(e7_ty_ag, lt, rt, ns) == 1 ? 90410 :
  (gc105_v105_typing_gate_skew_err(e7_ty_sk, lt, rt) == 1 ? 90411 :
    prev)));

fn gc105_prev_core_v105(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 524288 ? ext7_flags - 524288 : ext7_flags in
  let h2 = h1 >= 262144 ? h1 - 262144 : h1 in
  let h3 = h2 >= 131072 ? h2 - 131072 : h2 in
  let h4 = h3 >= 65536 ? h3 - 65536 : h3 in
  let prev = gc104_prev_core_v104(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 65536 || (prev >= 90001 && prev <= 90407) ? prev :
  gc105_v105_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V106: ext7_flags bits 20..23 (13-scalar ABI; codes 90412..90415; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 20 (1048576): ext7_reaction_gate_denied (e7_rc_dn) -> 90412 (fail-closed)
//   bit 21 (2097152): ext7_reaction_gate_expired (e7_rc_ex) -> 90413 (fail-closed)
//   bit 22 (4194304): gc106_v106_reaction_gate_age_err (e7_rc_ag) -> 90414 (ns - max(lt, rt) > 60000)
//   bit 23 (8388608): gc106_v106_reaction_gate_skew_err (e7_rc_sk) -> 90415 (abs(lt - rt) > 3774873600)

fn gc106_v106_reaction_gate_age_err(e7_rc_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_rc_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc106_v106_reaction_gate_skew_err(e7_rc_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_rc_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc106_v106_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_rc_sk = ext7_fl >= 8388608 ? 1 : 0 in
  let h1 = e7_rc_sk == 1 ? ext7_fl - 8388608 : ext7_fl in
  let e7_rc_ag = h1 >= 4194304 ? 1 : 0 in
  let h2 = e7_rc_ag == 1 ? h1 - 4194304 : h1 in
  let e7_rc_ex = h2 >= 2097152 ? 1 : 0 in
  let h3 = e7_rc_ex == 1 ? h2 - 2097152 : h2 in
  let e7_rc_dn = h3 >= 1048576 ? 1 : 0 in
  e7_rc_dn == 1 ? 90412 :
  (e7_rc_ex == 1 ? 90413 :
  (gc106_v106_reaction_gate_age_err(e7_rc_ag, lt, rt, ns) == 1 ? 90414 :
  (gc106_v106_reaction_gate_skew_err(e7_rc_sk, lt, rt) == 1 ? 90415 :
    prev)));

fn gc106_prev_core_v106(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 8388608 ? ext7_flags - 8388608 : ext7_flags in
  let h2 = h1 >= 4194304 ? h1 - 4194304 : h1 in
  let h3 = h2 >= 2097152 ? h2 - 2097152 : h2 in
  let h4 = h3 >= 1048576 ? h3 - 1048576 : h3 in
  let prev = gc105_prev_core_v105(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 1048576 || (prev >= 90001 && prev <= 90411) ? prev :
  gc106_v106_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V107: ext7_flags bits 24..27 (13-scalar ABI; codes 90416..90419; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 24 (16777216):  ext7_receipt_gate_denied (e7_rp_dn) -> 90416 (fail-closed)
//   bit 25 (33554432):  ext7_receipt_gate_expired (e7_rp_ex) -> 90417 (fail-closed)
//   bit 26 (67108864):  gc107_v107_receipt_gate_age_err (e7_rp_ag) -> 90418 (ns - max(lt, rt) > 60000)
//   bit 27 (134217728): gc107_v107_receipt_gate_skew_err (e7_rp_sk) -> 90419 (abs(lt - rt) > 3774873600)

fn gc107_v107_receipt_gate_age_err(e7_rp_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_rp_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc107_v107_receipt_gate_skew_err(e7_rp_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_rp_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc107_v107_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_rp_sk = ext7_fl >= 134217728 ? 1 : 0 in
  let h1 = e7_rp_sk == 1 ? ext7_fl - 134217728 : ext7_fl in
  let e7_rp_ag = h1 >= 67108864 ? 1 : 0 in
  let h2 = e7_rp_ag == 1 ? h1 - 67108864 : h1 in
  let e7_rp_ex = h2 >= 33554432 ? 1 : 0 in
  let h3 = e7_rp_ex == 1 ? h2 - 33554432 : h2 in
  let e7_rp_dn = h3 >= 16777216 ? 1 : 0 in
  e7_rp_dn == 1 ? 90416 :
  (e7_rp_ex == 1 ? 90417 :
  (gc107_v107_receipt_gate_age_err(e7_rp_ag, lt, rt, ns) == 1 ? 90418 :
  (gc107_v107_receipt_gate_skew_err(e7_rp_sk, lt, rt) == 1 ? 90419 :
    prev)));

fn gc107_prev_core_v107(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 134217728 ? ext7_flags - 134217728 : ext7_flags in
  let h2 = h1 >= 67108864 ? h1 - 67108864 : h1 in
  let h3 = h2 >= 33554432 ? h2 - 33554432 : h2 in
  let h4 = h3 >= 16777216 ? h3 - 16777216 : h3 in
  let prev = gc106_prev_core_v106(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 16777216 || (prev >= 90001 && prev <= 90415) ? prev :
  gc107_v107_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V108: ext7_flags bits 28..31 (13-scalar ABI; codes 90420..90423; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 28 (268435456):  ext7_draft_gate_denied (e7_dr_dn) -> 90420 (fail-closed)
//   bit 29 (536870912):  ext7_draft_gate_expired (e7_dr_ex) -> 90421 (fail-closed)
//   bit 30 (1073741824): gc108_v108_draft_gate_age_err (e7_dr_ag) -> 90422 (ns - max(lt, rt) > 60000)
//   bit 31 (2147483648): gc108_v108_draft_gate_skew_err (e7_dr_sk) -> 90423 (abs(lt - rt) > 3774873600)

fn gc108_v108_draft_gate_age_err(e7_dr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_dr_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc108_v108_draft_gate_skew_err(e7_dr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_dr_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc108_v108_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_dr_sk = ext7_fl >= 2147483648 ? 1 : 0 in
  let h1 = e7_dr_sk == 1 ? ext7_fl - 2147483648 : ext7_fl in
  let e7_dr_ag = h1 >= 1073741824 ? 1 : 0 in
  let h2 = e7_dr_ag == 1 ? h1 - 1073741824 : h1 in
  let e7_dr_ex = h2 >= 536870912 ? 1 : 0 in
  let h3 = e7_dr_ex == 1 ? h2 - 536870912 : h2 in
  let e7_dr_dn = h3 >= 268435456 ? 1 : 0 in
  e7_dr_dn == 1 ? 90420 :
  (e7_dr_ex == 1 ? 90421 :
  (gc108_v108_draft_gate_age_err(e7_dr_ag, lt, rt, ns) == 1 ? 90422 :
  (gc108_v108_draft_gate_skew_err(e7_dr_sk, lt, rt) == 1 ? 90423 :
    prev)));

fn gc108_prev_core_v108(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 2147483648 ? ext7_flags - 2147483648 : ext7_flags in
  let h2 = h1 >= 1073741824 ? h1 - 1073741824 : h1 in
  let h3 = h2 >= 536870912 ? h2 - 536870912 : h2 in
  let h4 = h3 >= 268435456 ? h3 - 268435456 : h3 in
  let prev = gc107_prev_core_v107(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 268435456 || (prev >= 90001 && prev <= 90419) ? prev :
  gc108_v108_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V109: ext7_flags bits 32..35 (13-scalar ABI; codes 90424..90427; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 32 (4294967296):  ext7_pin_gate_denied (e7_pn_dn) -> 90424 (fail-closed)
//   bit 33 (8589934592):  ext7_pin_gate_expired (e7_pn_ex) -> 90425 (fail-closed)
//   bit 34 (17179869184): gc109_v109_pin_gate_age_err (e7_pn_ag) -> 90426 (ns - max(lt, rt) > 60000)
//   bit 35 (34359738368): gc109_v109_pin_gate_skew_err (e7_pn_sk) -> 90427 (abs(lt - rt) > 3774873600)

fn gc109_v109_pin_gate_age_err(e7_pn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_pn_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc109_v109_pin_gate_skew_err(e7_pn_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_pn_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc109_v109_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_pn_sk = ext7_fl >= 34359738368 ? 1 : 0 in
  let h1 = e7_pn_sk == 1 ? ext7_fl - 34359738368 : ext7_fl in
  let e7_pn_ag = h1 >= 17179869184 ? 1 : 0 in
  let h2 = e7_pn_ag == 1 ? h1 - 17179869184 : h1 in
  let e7_pn_ex = h2 >= 8589934592 ? 1 : 0 in
  let h3 = e7_pn_ex == 1 ? h2 - 8589934592 : h2 in
  let e7_pn_dn = h3 >= 4294967296 ? 1 : 0 in
  e7_pn_dn == 1 ? 90424 :
  (e7_pn_ex == 1 ? 90425 :
  (gc109_v109_pin_gate_age_err(e7_pn_ag, lt, rt, ns) == 1 ? 90426 :
  (gc109_v109_pin_gate_skew_err(e7_pn_sk, lt, rt) == 1 ? 90427 :
    prev)));

fn gc109_prev_core_v109(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 34359738368 ? ext7_flags - 34359738368 : ext7_flags in
  let h2 = h1 >= 17179869184 ? h1 - 17179869184 : h1 in
  let h3 = h2 >= 8589934592 ? h2 - 8589934592 : h2 in
  let h4 = h3 >= 4294967296 ? h3 - 4294967296 : h3 in
  let prev = gc108_prev_core_v108(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 4294967296 || (prev >= 90001 && prev <= 90423) ? prev :
  gc109_v109_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V110: ext7_flags bits 36..39 (13-scalar ABI; codes 90428..90431; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 36 (68719476736):  ext7_snap_gate_denied (e7_sn_dn) -> 90428 (fail-closed)
//   bit 37 (137438953472): ext7_snap_gate_expired (e7_sn_ex) -> 90429 (fail-closed)
//   bit 38 (274877906944): gc110_v110_snap_gate_age_err (e7_sn_ag) -> 90430 (ns - max(lt, rt) > 60000)
//   bit 39 (549755813888): gc110_v110_snap_gate_skew_err (e7_sn_sk) -> 90431 (abs(lt - rt) > 3774873600)

fn gc110_v110_snap_gate_age_err(e7_sn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_sn_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc110_v110_snap_gate_skew_err(e7_sn_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_sn_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc110_v110_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_sn_sk = ext7_fl >= 549755813888 ? 1 : 0 in
  let h1 = e7_sn_sk == 1 ? ext7_fl - 549755813888 : ext7_fl in
  let e7_sn_ag = h1 >= 274877906944 ? 1 : 0 in
  let h2 = e7_sn_ag == 1 ? h1 - 274877906944 : h1 in
  let e7_sn_ex = h2 >= 137438953472 ? 1 : 0 in
  let h3 = e7_sn_ex == 1 ? h2 - 137438953472 : h2 in
  let e7_sn_dn = h3 >= 68719476736 ? 1 : 0 in
  e7_sn_dn == 1 ? 90428 :
  (e7_sn_ex == 1 ? 90429 :
  (gc110_v110_snap_gate_age_err(e7_sn_ag, lt, rt, ns) == 1 ? 90430 :
  (gc110_v110_snap_gate_skew_err(e7_sn_sk, lt, rt) == 1 ? 90431 :
    prev)));

fn gc110_prev_core_v110(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 549755813888 ? ext7_flags - 549755813888 : ext7_flags in
  let h2 = h1 >= 274877906944 ? h1 - 274877906944 : h1 in
  let h3 = h2 >= 137438953472 ? h2 - 137438953472 : h2 in
  let h4 = h3 >= 68719476736 ? h3 - 68719476736 : h3 in
  let prev = gc109_prev_core_v109(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 68719476736 || (prev >= 90001 && prev <= 90427) ? prev :
  gc110_v110_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V111: ext7_flags bits 40..43 (13-scalar ABI; codes 90432..90435; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 40 (1099511627776): ext7_info_gate_denied (e7_in_dn) -> 90432 (fail-closed)
//   bit 41 (2199023255552): ext7_info_gate_expired (e7_in_ex) -> 90433 (fail-closed)
//   bit 42 (4398046511104): gc111_v111_info_gate_age_err (e7_in_ag) -> 90434 (ns - max(lt, rt) > 60000)
//   bit 43 (8796093022208): gc111_v111_info_gate_skew_err (e7_in_sk) -> 90435 (abs(lt - rt) > 3774873600)

fn gc111_v111_info_gate_age_err(e7_in_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_in_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc111_v111_info_gate_skew_err(e7_in_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_in_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc111_v111_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_in_sk = ext7_fl >= 8796093022208 ? 1 : 0 in
  let h1 = e7_in_sk == 1 ? ext7_fl - 8796093022208 : ext7_fl in
  let e7_in_ag = h1 >= 4398046511104 ? 1 : 0 in
  let h2 = e7_in_ag == 1 ? h1 - 4398046511104 : h1 in
  let e7_in_ex = h2 >= 2199023255552 ? 1 : 0 in
  let h3 = e7_in_ex == 1 ? h2 - 2199023255552 : h2 in
  let e7_in_dn = h3 >= 1099511627776 ? 1 : 0 in
  e7_in_dn == 1 ? 90432 :
  (e7_in_ex == 1 ? 90433 :
  (gc111_v111_info_gate_age_err(e7_in_ag, lt, rt, ns) == 1 ? 90434 :
  (gc111_v111_info_gate_skew_err(e7_in_sk, lt, rt) == 1 ? 90435 :
    prev)));

fn gc111_prev_core_v111(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 8796093022208 ? ext7_flags - 8796093022208 : ext7_flags in
  let h2 = h1 >= 4398046511104 ? h1 - 4398046511104 : h1 in
  let h3 = h2 >= 2199023255552 ? h2 - 2199023255552 : h2 in
  let h4 = h3 >= 1099511627776 ? h3 - 1099511627776 : h3 in
  let prev = gc110_prev_core_v110(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 1099511627776 || (prev >= 90001 && prev <= 90431) ? prev :
  gc111_v111_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V112: ext7_flags bits 44..47 (13-scalar ABI; codes 90436..90439; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 44 (17592186044416):  ext7_list_gate_denied (e7_ls_dn) -> 90436 (fail-closed)
//   bit 45 (35184372088832):  ext7_list_gate_expired (e7_ls_ex) -> 90437 (fail-closed)
//   bit 46 (70368744177664):  gc112_v112_list_gate_age_err (e7_ls_ag) -> 90438 (ns - max(lt, rt) > 60000)
//   bit 47 (140737488355328): gc112_v112_list_gate_skew_err (e7_ls_sk) -> 90439 (abs(lt - rt) > 3774873600)

fn gc112_v112_list_gate_age_err(e7_ls_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_ls_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc112_v112_list_gate_skew_err(e7_ls_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_ls_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc112_v112_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_ls_sk = ext7_fl >= 140737488355328 ? 1 : 0 in
  let h1 = e7_ls_sk == 1 ? ext7_fl - 140737488355328 : ext7_fl in
  let e7_ls_ag = h1 >= 70368744177664 ? 1 : 0 in
  let h2 = e7_ls_ag == 1 ? h1 - 70368744177664 : h1 in
  let e7_ls_ex = h2 >= 35184372088832 ? 1 : 0 in
  let h3 = e7_ls_ex == 1 ? h2 - 35184372088832 : h2 in
  let e7_ls_dn = h3 >= 17592186044416 ? 1 : 0 in
  e7_ls_dn == 1 ? 90436 :
  (e7_ls_ex == 1 ? 90437 :
  (gc112_v112_list_gate_age_err(e7_ls_ag, lt, rt, ns) == 1 ? 90438 :
  (gc112_v112_list_gate_skew_err(e7_ls_sk, lt, rt) == 1 ? 90439 :
    prev)));

fn gc112_prev_core_v112(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 140737488355328 ? ext7_flags - 140737488355328 : ext7_flags in
  let h2 = h1 >= 70368744177664 ? h1 - 70368744177664 : h1 in
  let h3 = h2 >= 35184372088832 ? h2 - 35184372088832 : h2 in
  let h4 = h3 >= 17592186044416 ? h3 - 17592186044416 : h3 in
  let prev = gc111_prev_core_v111(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 17592186044416 || (prev >= 90001 && prev <= 90435) ? prev :
  gc112_v112_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V113: ext7_flags bits 48..51 (13-scalar ABI; codes 90440..90443; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 48 (281474976710656):  ext7_chat_gate_denied (e7_ch_dn) -> 90440 (fail-closed)
//   bit 49 (562949953421312):  ext7_chat_gate_expired (e7_ch_ex) -> 90441 (fail-closed)
//   bit 50 (1125899906842624): gc113_v113_chat_gate_age_err (e7_ch_ag) -> 90442 (ns - max(lt, rt) > 60000)
//   bit 51 (2251799813685248): gc113_v113_chat_gate_skew_err (e7_ch_sk) -> 90443 (abs(lt - rt) > 3774873600)

fn gc113_v113_chat_gate_age_err(e7_ch_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_ch_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc113_v113_chat_gate_skew_err(e7_ch_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_ch_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc113_v113_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_ch_sk = ext7_fl >= 2251799813685248 ? 1 : 0 in
  let h1 = e7_ch_sk == 1 ? ext7_fl - 2251799813685248 : ext7_fl in
  let e7_ch_ag = h1 >= 1125899906842624 ? 1 : 0 in
  let h2 = e7_ch_ag == 1 ? h1 - 1125899906842624 : h1 in
  let e7_ch_ex = h2 >= 562949953421312 ? 1 : 0 in
  let h3 = e7_ch_ex == 1 ? h2 - 562949953421312 : h2 in
  let e7_ch_dn = h3 >= 281474976710656 ? 1 : 0 in
  e7_ch_dn == 1 ? 90440 :
  (e7_ch_ex == 1 ? 90441 :
  (gc113_v113_chat_gate_age_err(e7_ch_ag, lt, rt, ns) == 1 ? 90442 :
  (gc113_v113_chat_gate_skew_err(e7_ch_sk, lt, rt) == 1 ? 90443 :
    prev)));

fn gc113_prev_core_v113(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 2251799813685248 ? ext7_flags - 2251799813685248 : ext7_flags in
  let h2 = h1 >= 1125899906842624 ? h1 - 1125899906842624 : h1 in
  let h3 = h2 >= 562949953421312 ? h2 - 562949953421312 : h2 in
  let h4 = h3 >= 281474976710656 ? h3 - 281474976710656 : h3 in
  let prev = gc112_prev_core_v112(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 281474976710656 || (prev >= 90001 && prev <= 90439) ? prev :
  gc113_v113_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V114: ext7_flags bits 52..55 (13-scalar ABI; codes 90444..90447; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 52 (4503599627370496):  ext7_mute_gate_denied (e7_mt_dn) -> 90444 (fail-closed)
//   bit 53 (9007199254740992):  ext7_mute_gate_expired (e7_mt_ex) -> 90445 (fail-closed)
//   bit 54 (18014398509481984): gc114_v114_mute_gate_age_err (e7_mt_ag) -> 90446 (ns - max(lt, rt) > 60000)
//   bit 55 (36028797018963968): gc114_v114_mute_gate_skew_err (e7_mt_sk) -> 90447 (abs(lt - rt) > 3774873600)

fn gc114_v114_mute_gate_age_err(e7_mt_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_mt_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc114_v114_mute_gate_skew_err(e7_mt_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_mt_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc114_v114_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_mt_sk = ext7_fl >= 36028797018963968 ? 1 : 0 in
  let h1 = e7_mt_sk == 1 ? ext7_fl - 36028797018963968 : ext7_fl in
  let e7_mt_ag = h1 >= 18014398509481984 ? 1 : 0 in
  let h2 = e7_mt_ag == 1 ? h1 - 18014398509481984 : h1 in
  let e7_mt_ex = h2 >= 9007199254740992 ? 1 : 0 in
  let h3 = e7_mt_ex == 1 ? h2 - 9007199254740992 : h2 in
  let e7_mt_dn = h3 >= 4503599627370496 ? 1 : 0 in
  e7_mt_dn == 1 ? 90444 :
  (e7_mt_ex == 1 ? 90445 :
  (gc114_v114_mute_gate_age_err(e7_mt_ag, lt, rt, ns) == 1 ? 90446 :
  (gc114_v114_mute_gate_skew_err(e7_mt_sk, lt, rt) == 1 ? 90447 :
    prev)));

fn gc114_prev_core_v114(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 36028797018963968 ? ext7_flags - 36028797018963968 : ext7_flags in
  let h2 = h1 >= 18014398509481984 ? h1 - 18014398509481984 : h1 in
  let h3 = h2 >= 9007199254740992 ? h2 - 9007199254740992 : h2 in
  let h4 = h3 >= 4503599627370496 ? h3 - 4503599627370496 : h3 in
  let prev = gc113_prev_core_v113(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 4503599627370496 || (prev >= 90001 && prev <= 90443) ? prev :
  gc114_v114_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V115: ext7_flags bits 56..59 (13-scalar ABI; codes 90448..90451; sign bits ext3/ext4/ext5/ext6 bit 63 STRICTLY untouched)
//   bit 56 (72057594037927936):  ext7_sort_gate_denied (e7_sr_dn) -> 90448 (fail-closed)
//   bit 57 (144115188075855872): ext7_sort_gate_expired (e7_sr_ex) -> 90449 (fail-closed)
//   bit 58 (288230376151711744): gc115_v115_sort_gate_age_err (e7_sr_ag) -> 90450 (ns - max(lt, rt) > 60000)
//   bit 59 (576460752303423488): gc115_v115_sort_gate_skew_err (e7_sr_sk) -> 90451 (abs(lt - rt) > 3774873600)

fn gc115_v115_sort_gate_age_err(e7_sr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_sr_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc115_v115_sort_gate_skew_err(e7_sr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e7_sr_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc115_v115_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_sr_sk = ext7_fl >= 576460752303423488 ? 1 : 0 in
  let h1 = e7_sr_sk == 1 ? ext7_fl - 576460752303423488 : ext7_fl in
  let e7_sr_ag = h1 >= 288230376151711744 ? 1 : 0 in
  let h2 = e7_sr_ag == 1 ? h1 - 288230376151711744 : h1 in
  let e7_sr_ex = h2 >= 144115188075855872 ? 1 : 0 in
  let h3 = e7_sr_ex == 1 ? h2 - 144115188075855872 : h2 in
  let e7_sr_dn = h3 >= 72057594037927936 ? 1 : 0 in
  e7_sr_dn == 1 ? 90448 :
  (e7_sr_ex == 1 ? 90449 :
  (gc115_v115_sort_gate_age_err(e7_sr_ag, lt, rt, ns) == 1 ? 90450 :
  (gc115_v115_sort_gate_skew_err(e7_sr_sk, lt, rt) == 1 ? 90451 :
    prev)));

fn gc115_prev_core_v115(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 576460752303423488 ? ext7_flags - 576460752303423488 : ext7_flags in
  let h2 = h1 >= 288230376151711744 ? h1 - 288230376151711744 : h1 in
  let h3 = h2 >= 144115188075855872 ? h2 - 144115188075855872 : h2 in
  let h4 = h3 >= 72057594037927936 ? h3 - 72057594037927936 : h3 in
  let prev = gc114_prev_core_v114(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h4) in
  ext7_flags < 72057594037927936 || (prev >= 90001 && prev <= 90447) ? prev :
  gc115_v115_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V116 (ext7_flags bits 60..62, codes 90452..90454; closing all non-sign bits of ext7_flags)
//   bit 60 (1152921504606846976): ext7_final_gate_denied (e7_fn_dn) -> 90452
//   bit 61 (2305843009213693952): ext7_final_gate_expired (e7_fn_ex) -> 90453
//   bit 62 (4611686018427387904): gc116_v116_final_gate_age_err (e7_fn_ag) -> 90454 (ns - max(lt, rt) > 60000)

fn gc116_v116_final_gate_age_err(e7_fn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e7_fn_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc116_v116_wrap(prev:int, lt:int, rt:int, ns:int, ext7_fl:int) -> int =
  let e7_fn_ag = ext7_fl >= 4611686018427387904 ? 1 : 0 in
  let h1 = e7_fn_ag == 1 ? ext7_fl - 4611686018427387904 : ext7_fl in
  let e7_fn_ex = h1 >= 2305843009213693952 ? 1 : 0 in
  let h2 = e7_fn_ex == 1 ? h1 - 2305843009213693952 : h1 in
  let e7_fn_dn = h2 >= 1152921504606846976 ? 1 : 0 in
  e7_fn_dn == 1 ? 90452 :
  (e7_fn_ex == 1 ? 90453 :
  (gc116_v116_final_gate_age_err(e7_fn_ag, lt, rt, ns) == 1 ? 90454 :
    prev));

fn gc116_prev_core_v116(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int) -> int =
  let h1 = ext7_flags >= 4611686018427387904 ? ext7_flags - 4611686018427387904 : ext7_flags in
  let h2 = h1 >= 2305843009213693952 ? h1 - 2305843009213693952 : h1 in
  let h3 = h2 >= 1152921504606846976 ? h2 - 1152921504606846976 : h2 in
  let prev = gc115_prev_core_v115(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, h3) in
  ext7_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90451) ? prev :
  gc116_v116_wrap(prev, lt, rt, ns, ext7_flags);

// GC-RELEASE-V117 (ABI expanded to --scalars 14; ext8_flags bits 0..3, codes 90455..90458)
//   bit 0 (1): ext8_qr_gate_denied (e8_qr_dn) -> 90455
//   bit 1 (2): ext8_qr_gate_expired (e8_qr_ex) -> 90456
//   bit 2 (4): gc117_v117_qr_gate_age_err (e8_qr_ag) -> 90457 (ns - max(lt, rt) > 60000)
//   bit 3 (8): gc117_v117_qr_gate_skew_err (e8_qr_sk) -> 90458 (abs(lt - rt) > 3774873600)

fn gc117_v117_qr_gate_age_err(e8_qr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_qr_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc117_v117_qr_gate_skew_err(e8_qr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_qr_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc117_v117_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_qr_sk = ext8_fl >= 8 ? 1 : 0 in
  let h1 = e8_qr_sk == 1 ? ext8_fl - 8 : ext8_fl in
  let e8_qr_ag = h1 >= 4 ? 1 : 0 in
  let h2 = e8_qr_ag == 1 ? h1 - 4 : h1 in
  let e8_qr_ex = h2 >= 2 ? 1 : 0 in
  let h3 = e8_qr_ex == 1 ? h2 - 2 : h2 in
  let e8_qr_dn = h3 >= 1 ? 1 : 0 in
  e8_qr_dn == 1 ? 90455 :
  (e8_qr_ex == 1 ? 90456 :
  (gc117_v117_qr_gate_age_err(e8_qr_ag, lt, rt, ns) == 1 ? 90457 :
  (gc117_v117_qr_gate_skew_err(e8_qr_sk, lt, rt) == 1 ? 90458 :
    prev)));

fn gc117_prev_core_v117(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let prev = gc116_prev_core_v116(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags) in
  ext8_flags < 1 || (prev >= 90001 && prev <= 90454) ? prev :
  gc117_v117_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V118 (ext8_flags bits 4..7, codes 90459..90462)
//   bit 4 (16):  ext8_board_gate_denied (e8_bd_dn) -> 90459
//   bit 5 (32):  ext8_board_gate_expired (e8_bd_ex) -> 90460
//   bit 6 (64):  gc118_v118_board_gate_age_err (e8_bd_ag) -> 90461 (ns - max(lt, rt) > 60000)
//   bit 7 (128): gc118_v118_board_gate_skew_err (e8_bd_sk) -> 90462 (abs(lt - rt) > 3774873600)

fn gc118_v118_board_gate_age_err(e8_bd_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_bd_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc118_v118_board_gate_skew_err(e8_bd_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_bd_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc118_v118_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_bd_sk = ext8_fl >= 128 ? 1 : 0 in
  let h1 = e8_bd_sk == 1 ? ext8_fl - 128 : ext8_fl in
  let e8_bd_ag = h1 >= 64 ? 1 : 0 in
  let h2 = e8_bd_ag == 1 ? h1 - 64 : h1 in
  let e8_bd_ex = h2 >= 32 ? 1 : 0 in
  let h3 = e8_bd_ex == 1 ? h2 - 32 : h2 in
  let e8_bd_dn = h3 >= 16 ? 1 : 0 in
  e8_bd_dn == 1 ? 90459 :
  (e8_bd_ex == 1 ? 90460 :
  (gc118_v118_board_gate_age_err(e8_bd_ag, lt, rt, ns) == 1 ? 90461 :
  (gc118_v118_board_gate_skew_err(e8_bd_sk, lt, rt) == 1 ? 90462 :
    prev)));

fn gc118_prev_core_v118(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 128 ? ext8_flags - 128 : ext8_flags in
  let h2 = h1 >= 64 ? h1 - 64 : h1 in
  let h3 = h2 >= 32 ? h2 - 32 : h2 in
  let h4 = h3 >= 16 ? h3 - 16 : h3 in
  let prev = gc117_prev_core_v117(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 16 || (prev >= 90001 && prev <= 90458) ? prev :
  gc118_v118_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V119 (ext8_flags bits 8..11, codes 90463..90466)
//   bit 8 (256):   ext8_sched_gate_denied (e8_sc_dn) -> 90463
//   bit 9 (512):   ext8_sched_gate_expired (e8_sc_ex) -> 90464
//   bit 10 (1024): gc119_v119_sched_gate_age_err (e8_sc_ag) -> 90465 (ns - max(lt, rt) > 60000)
//   bit 11 (2048): gc119_v119_sched_gate_skew_err (e8_sc_sk) -> 90466 (abs(lt - rt) > 3774873600)

fn gc119_v119_sched_gate_age_err(e8_sc_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_sc_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc119_v119_sched_gate_skew_err(e8_sc_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_sc_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc119_v119_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_sc_sk = ext8_fl >= 2048 ? 1 : 0 in
  let h1 = e8_sc_sk == 1 ? ext8_fl - 2048 : ext8_fl in
  let e8_sc_ag = h1 >= 1024 ? 1 : 0 in
  let h2 = e8_sc_ag == 1 ? h1 - 1024 : h1 in
  let e8_sc_ex = h2 >= 512 ? 1 : 0 in
  let h3 = e8_sc_ex == 1 ? h2 - 512 : h2 in
  let e8_sc_dn = h3 >= 256 ? 1 : 0 in
  e8_sc_dn == 1 ? 90463 :
  (e8_sc_ex == 1 ? 90464 :
  (gc119_v119_sched_gate_age_err(e8_sc_ag, lt, rt, ns) == 1 ? 90465 :
  (gc119_v119_sched_gate_skew_err(e8_sc_sk, lt, rt) == 1 ? 90466 :
    prev)));

fn gc119_prev_core_v119(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 2048 ? ext8_flags - 2048 : ext8_flags in
  let h2 = h1 >= 1024 ? h1 - 1024 : h1 in
  let h3 = h2 >= 512 ? h2 - 512 : h2 in
  let h4 = h3 >= 256 ? h3 - 256 : h3 in
  let prev = gc118_prev_core_v118(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 256 || (prev >= 90001 && prev <= 90462) ? prev :
  gc119_v119_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V120 Jubilee (ext8_flags bits 12..15, codes 90467..90470)
//   bit 12 (4096):  ext8_jubilee_gate_denied (e8_jb_dn) -> 90467
//   bit 13 (8192):  ext8_jubilee_gate_expired (e8_jb_ex) -> 90468
//   bit 14 (16384): gc120_v120_jubilee_gate_age_err (e8_jb_ag) -> 90469 (ns - max(lt, rt) > 60000)
//   bit 15 (32768): gc120_v120_jubilee_gate_skew_err (e8_jb_sk) -> 90470 (abs(lt - rt) > 3774873600)

fn gc120_v120_jubilee_gate_age_err(e8_jb_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_jb_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc120_v120_jubilee_gate_skew_err(e8_jb_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_jb_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc120_v120_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_jb_sk = ext8_fl >= 32768 ? 1 : 0 in
  let h1 = e8_jb_sk == 1 ? ext8_fl - 32768 : ext8_fl in
  let e8_jb_ag = h1 >= 16384 ? 1 : 0 in
  let h2 = e8_jb_ag == 1 ? h1 - 16384 : h1 in
  let e8_jb_ex = h2 >= 8192 ? 1 : 0 in
  let h3 = e8_jb_ex == 1 ? h2 - 8192 : h2 in
  let e8_jb_dn = h3 >= 4096 ? 1 : 0 in
  e8_jb_dn == 1 ? 90467 :
  (e8_jb_ex == 1 ? 90468 :
  (gc120_v120_jubilee_gate_age_err(e8_jb_ag, lt, rt, ns) == 1 ? 90469 :
  (gc120_v120_jubilee_gate_skew_err(e8_jb_sk, lt, rt) == 1 ? 90470 :
    prev)));

fn gc120_prev_core_v120(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 32768 ? ext8_flags - 32768 : ext8_flags in
  let h2 = h1 >= 16384 ? h1 - 16384 : h1 in
  let h3 = h2 >= 8192 ? h2 - 8192 : h2 in
  let h4 = h3 >= 4096 ? h3 - 4096 : h3 in
  let prev = gc119_prev_core_v119(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 4096 || (prev >= 90001 && prev <= 90466) ? prev :
  gc120_v120_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V121 (ext8_flags bits 16..19, codes 90471..90474)
//   bit 16 (65536):  ext8_status_gate_denied (e8_st_dn) -> 90471
//   bit 17 (131072): ext8_status_gate_expired (e8_st_ex) -> 90472
//   bit 18 (262144): gc121_v121_status_gate_age_err (e8_st_ag) -> 90473 (ns - max(lt, rt) > 60000)
//   bit 19 (524288): gc121_v121_status_gate_skew_err (e8_st_sk) -> 90474 (abs(lt - rt) > 3774873600)

fn gc121_v121_status_gate_age_err(e8_st_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_st_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc121_v121_status_gate_skew_err(e8_st_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_st_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc121_v121_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_st_sk = ext8_fl >= 524288 ? 1 : 0 in
  let h1 = e8_st_sk == 1 ? ext8_fl - 524288 : ext8_fl in
  let e8_st_ag = h1 >= 262144 ? 1 : 0 in
  let h2 = e8_st_ag == 1 ? h1 - 262144 : h1 in
  let e8_st_ex = h2 >= 131072 ? 1 : 0 in
  let h3 = e8_st_ex == 1 ? h2 - 131072 : h2 in
  let e8_st_dn = h3 >= 65536 ? 1 : 0 in
  e8_st_dn == 1 ? 90471 :
  (e8_st_ex == 1 ? 90472 :
  (gc121_v121_status_gate_age_err(e8_st_ag, lt, rt, ns) == 1 ? 90473 :
  (gc121_v121_status_gate_skew_err(e8_st_sk, lt, rt) == 1 ? 90474 :
    prev)));

fn gc121_prev_core_v121(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 524288 ? ext8_flags - 524288 : ext8_flags in
  let h2 = h1 >= 262144 ? h1 - 262144 : h1 in
  let h3 = h2 >= 131072 ? h2 - 131072 : h2 in
  let h4 = h3 >= 65536 ? h3 - 65536 : h3 in
  let prev = gc120_prev_core_v120(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 65536 || (prev >= 90001 && prev <= 90470) ? prev :
  gc121_v121_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V122 (ext8_flags bits 20..23, codes 90475..90478)
//   bit 20 (1048576): ext8_deal_gate_denied (e8_dl_dn) -> 90475
//   bit 21 (2097152): ext8_deal_gate_expired (e8_dl_ex) -> 90476
//   bit 22 (4194304): gc122_v122_deal_gate_age_err (e8_dl_ag) -> 90477 (ns - max(lt, rt) > 60000)
//   bit 23 (8388608): gc122_v122_deal_gate_skew_err (e8_dl_sk) -> 90478 (abs(lt - rt) > 3774873600)

fn gc122_v122_deal_gate_age_err(e8_dl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_dl_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc122_v122_deal_gate_skew_err(e8_dl_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_dl_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc122_v122_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_dl_sk = ext8_fl >= 8388608 ? 1 : 0 in
  let h1 = e8_dl_sk == 1 ? ext8_fl - 8388608 : ext8_fl in
  let e8_dl_ag = h1 >= 4194304 ? 1 : 0 in
  let h2 = e8_dl_ag == 1 ? h1 - 4194304 : h1 in
  let e8_dl_ex = h2 >= 2097152 ? 1 : 0 in
  let h3 = e8_dl_ex == 1 ? h2 - 2097152 : h2 in
  let e8_dl_dn = h3 >= 1048576 ? 1 : 0 in
  e8_dl_dn == 1 ? 90475 :
  (e8_dl_ex == 1 ? 90476 :
  (gc122_v122_deal_gate_age_err(e8_dl_ag, lt, rt, ns) == 1 ? 90477 :
  (gc122_v122_deal_gate_skew_err(e8_dl_sk, lt, rt) == 1 ? 90478 :
    prev)));

fn gc122_prev_core_v122(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 8388608 ? ext8_flags - 8388608 : ext8_flags in
  let h2 = h1 >= 4194304 ? h1 - 4194304 : h1 in
  let h3 = h2 >= 2097152 ? h2 - 2097152 : h2 in
  let h4 = h3 >= 1048576 ? h3 - 1048576 : h3 in
  let prev = gc121_prev_core_v121(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 1048576 || (prev >= 90001 && prev <= 90474) ? prev :
  gc122_v122_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V123 (ext8_flags bits 24..27, codes 90479..90482)
//   bit 24 (16777216):  ext8_market_gate_denied (e8_mk_dn) -> 90479
//   bit 25 (33554432):  ext8_market_gate_expired (e8_mk_ex) -> 90480
//   bit 26 (67108864):  gc123_v123_market_gate_age_err (e8_mk_ag) -> 90481 (ns - max(lt, rt) > 60000)
//   bit 27 (134217728): gc123_v123_market_gate_skew_err (e8_mk_sk) -> 90482 (abs(lt - rt) > 3774873600)

fn gc123_v123_market_gate_age_err(e8_mk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_mk_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc123_v123_market_gate_skew_err(e8_mk_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_mk_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc123_v123_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_mk_sk = ext8_fl >= 134217728 ? 1 : 0 in
  let h1 = e8_mk_sk == 1 ? ext8_fl - 134217728 : ext8_fl in
  let e8_mk_ag = h1 >= 67108864 ? 1 : 0 in
  let h2 = e8_mk_ag == 1 ? h1 - 67108864 : h1 in
  let e8_mk_ex = h2 >= 33554432 ? 1 : 0 in
  let h3 = e8_mk_ex == 1 ? h2 - 33554432 : h2 in
  let e8_mk_dn = h3 >= 16777216 ? 1 : 0 in
  e8_mk_dn == 1 ? 90479 :
  (e8_mk_ex == 1 ? 90480 :
  (gc123_v123_market_gate_age_err(e8_mk_ag, lt, rt, ns) == 1 ? 90481 :
  (gc123_v123_market_gate_skew_err(e8_mk_sk, lt, rt) == 1 ? 90482 :
    prev)));

fn gc123_prev_core_v123(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 134217728 ? ext8_flags - 134217728 : ext8_flags in
  let h2 = h1 >= 67108864 ? h1 - 67108864 : h1 in
  let h3 = h2 >= 33554432 ? h2 - 33554432 : h2 in
  let h4 = h3 >= 16777216 ? h3 - 16777216 : h3 in
  let prev = gc122_prev_core_v122(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 16777216 || (prev >= 90001 && prev <= 90478) ? prev :
  gc123_v123_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V124 (ext8_flags bits 28..31, codes 90483..90486)
//   bit 28 (268435456):  ext8_offer_gate_denied (e8_of_dn) -> 90483
//   bit 29 (536870912):  ext8_offer_gate_expired (e8_of_ex) -> 90484
//   bit 30 (1073741824): gc124_v124_offer_gate_age_err (e8_of_ag) -> 90485 (ns - max(lt, rt) > 60000)
//   bit 31 (2147483648): gc124_v124_offer_gate_skew_err (e8_of_sk) -> 90486 (abs(lt - rt) > 3774873600)

fn gc124_v124_offer_gate_age_err(e8_of_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_of_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc124_v124_offer_gate_skew_err(e8_of_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_of_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc124_v124_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_of_sk = ext8_fl >= 2147483648 ? 1 : 0 in
  let h1 = e8_of_sk == 1 ? ext8_fl - 2147483648 : ext8_fl in
  let e8_of_ag = h1 >= 1073741824 ? 1 : 0 in
  let h2 = e8_of_ag == 1 ? h1 - 1073741824 : h1 in
  let e8_of_ex = h2 >= 536870912 ? 1 : 0 in
  let h3 = e8_of_ex == 1 ? h2 - 536870912 : h2 in
  let e8_of_dn = h3 >= 268435456 ? 1 : 0 in
  e8_of_dn == 1 ? 90483 :
  (e8_of_ex == 1 ? 90484 :
  (gc124_v124_offer_gate_age_err(e8_of_ag, lt, rt, ns) == 1 ? 90485 :
  (gc124_v124_offer_gate_skew_err(e8_of_sk, lt, rt) == 1 ? 90486 :
    prev)));

fn gc124_prev_core_v124(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 2147483648 ? ext8_flags - 2147483648 : ext8_flags in
  let h2 = h1 >= 1073741824 ? h1 - 1073741824 : h1 in
  let h3 = h2 >= 536870912 ? h2 - 536870912 : h2 in
  let h4 = h3 >= 268435456 ? h3 - 268435456 : h3 in
  let prev = gc123_prev_core_v123(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 268435456 || (prev >= 90001 && prev <= 90482) ? prev :
  gc124_v124_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V125 Jubilee (ext8_flags bits 32..35, codes 90487..90490)
//   bit 32 (4294967296):  ext8_jubilee125_gate_denied (e8_j125_dn) -> 90487
//   bit 33 (8589934592):  ext8_jubilee125_gate_expired (e8_j125_ex) -> 90488
//   bit 34 (17179869184): gc125_v125_jubilee125_gate_age_err (e8_j125_ag) -> 90489 (ns - max(lt, rt) > 60000)
//   bit 35 (34359738368): gc125_v125_jubilee125_gate_skew_err (e8_j125_sk) -> 90490 (abs(lt - rt) > 3774873600)

fn gc125_v125_jubilee125_gate_age_err(e8_j125_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_j125_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc125_v125_jubilee125_gate_skew_err(e8_j125_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_j125_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc125_v125_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_j125_sk = ext8_fl >= 34359738368 ? 1 : 0 in
  let h1 = e8_j125_sk == 1 ? ext8_fl - 34359738368 : ext8_fl in
  let e8_j125_ag = h1 >= 17179869184 ? 1 : 0 in
  let h2 = e8_j125_ag == 1 ? h1 - 17179869184 : h1 in
  let e8_j125_ex = h2 >= 8589934592 ? 1 : 0 in
  let h3 = e8_j125_ex == 1 ? h2 - 8589934592 : h2 in
  let e8_j125_dn = h3 >= 4294967296 ? 1 : 0 in
  e8_j125_dn == 1 ? 90487 :
  (e8_j125_ex == 1 ? 90488 :
  (gc125_v125_jubilee125_gate_age_err(e8_j125_ag, lt, rt, ns) == 1 ? 90489 :
  (gc125_v125_jubilee125_gate_skew_err(e8_j125_sk, lt, rt) == 1 ? 90490 :
    prev)));

fn gc125_prev_core_v125(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 34359738368 ? ext8_flags - 34359738368 : ext8_flags in
  let h2 = h1 >= 17179869184 ? h1 - 17179869184 : h1 in
  let h3 = h2 >= 8589934592 ? h2 - 8589934592 : h2 in
  let h4 = h3 >= 4294967296 ? h3 - 4294967296 : h3 in
  let prev = gc124_prev_core_v124(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 4294967296 || (prev >= 90001 && prev <= 90486) ? prev :
  gc125_v125_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V126 (ext8_flags bits 36..39, codes 90491..90494)
//   bit 36 (68719476736):  ext8_drawing_gate_denied (e8_dr_dn) -> 90491
//   bit 37 (137438953472): ext8_drawing_gate_expired (e8_dr_ex) -> 90492
//   bit 38 (274877906944): gc126_v126_drawing_gate_age_err (e8_dr_ag) -> 90493 (ns - max(lt, rt) > 60000)
//   bit 39 (549755813888): gc126_v126_drawing_gate_skew_err (e8_dr_sk) -> 90494 (abs(lt - rt) > 3774873600)

fn gc126_v126_drawing_gate_age_err(e8_dr_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_dr_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc126_v126_drawing_gate_skew_err(e8_dr_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_dr_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc126_v126_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_dr_sk = ext8_fl >= 549755813888 ? 1 : 0 in
  let h1 = e8_dr_sk == 1 ? ext8_fl - 549755813888 : ext8_fl in
  let e8_dr_ag = h1 >= 274877906944 ? 1 : 0 in
  let h2 = e8_dr_ag == 1 ? h1 - 274877906944 : h1 in
  let e8_dr_ex = h2 >= 137438953472 ? 1 : 0 in
  let h3 = e8_dr_ex == 1 ? h2 - 137438953472 : h2 in
  let e8_dr_dn = h3 >= 68719476736 ? 1 : 0 in
  e8_dr_dn == 1 ? 90491 :
  (e8_dr_ex == 1 ? 90492 :
  (gc126_v126_drawing_gate_age_err(e8_dr_ag, lt, rt, ns) == 1 ? 90493 :
  (gc126_v126_drawing_gate_skew_err(e8_dr_sk, lt, rt) == 1 ? 90494 :
    prev)));

fn gc126_prev_core_v126(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 549755813888 ? ext8_flags - 549755813888 : ext8_flags in
  let h2 = h1 >= 274877906944 ? h1 - 274877906944 : h1 in
  let h3 = h2 >= 137438953472 ? h2 - 137438953472 : h2 in
  let h4 = h3 >= 68719476736 ? h3 - 68719476736 : h3 in
  let prev = gc125_prev_core_v125(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 68719476736 || (prev >= 90001 && prev <= 90490) ? prev :
  gc126_v126_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V127 (ext8_flags bits 40..43, codes 90495..90498)
//   bit 40 (1099511627776): ext8_media_gate_denied (e8_md_dn) -> 90495
//   bit 41 (2199023255552): ext8_media_gate_expired (e8_md_ex) -> 90496
//   bit 42 (4398046511104): gc127_v127_media_gate_age_err (e8_md_ag) -> 90497 (ns - max(lt, rt) > 60000)
//   bit 43 (8796093022208): gc127_v127_media_gate_skew_err (e8_md_sk) -> 90498 (abs(lt - rt) > 3774873600)

fn gc127_v127_media_gate_age_err(e8_md_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_md_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc127_v127_media_gate_skew_err(e8_md_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_md_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc127_v127_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_md_sk = ext8_fl >= 8796093022208 ? 1 : 0 in
  let h1 = e8_md_sk == 1 ? ext8_fl - 8796093022208 : ext8_fl in
  let e8_md_ag = h1 >= 4398046511104 ? 1 : 0 in
  let h2 = e8_md_ag == 1 ? h1 - 4398046511104 : h1 in
  let e8_md_ex = h2 >= 2199023255552 ? 1 : 0 in
  let h3 = e8_md_ex == 1 ? h2 - 2199023255552 : h2 in
  let e8_md_dn = h3 >= 1099511627776 ? 1 : 0 in
  e8_md_dn == 1 ? 90495 :
  (e8_md_ex == 1 ? 90496 :
  (gc127_v127_media_gate_age_err(e8_md_ag, lt, rt, ns) == 1 ? 90497 :
  (gc127_v127_media_gate_skew_err(e8_md_sk, lt, rt) == 1 ? 90498 :
    prev)));

fn gc127_prev_core_v127(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 8796093022208 ? ext8_flags - 8796093022208 : ext8_flags in
  let h2 = h1 >= 4398046511104 ? h1 - 4398046511104 : h1 in
  let h3 = h2 >= 2199023255552 ? h2 - 2199023255552 : h2 in
  let h4 = h3 >= 1099511627776 ? h3 - 1099511627776 : h3 in
  let prev = gc126_prev_core_v126(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 1099511627776 || (prev >= 90001 && prev <= 90494) ? prev :
  gc127_v127_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V128 (ext8_flags bits 44..47, codes 90499..90502)
//   bit 44 (17592186044416): ext8_poll_gate_denied (e8_pl_dn) -> 90499
//   bit 45 (35184372088832): ext8_poll_gate_expired (e8_pl_ex) -> 90500
//   bit 46 (70368744177664): gc128_v128_poll_gate_age_err (e8_pl_ag) -> 90501 (ns - max(lt, rt) > 60000)
//   bit 47 (140737488355328): gc128_v128_poll_gate_skew_err (e8_pl_sk) -> 90502 (abs(lt - rt) > 3774873600)

fn gc128_v128_poll_gate_age_err(e8_pl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_pl_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc128_v128_poll_gate_skew_err(e8_pl_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_pl_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc128_v128_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_pl_sk = ext8_fl >= 140737488355328 ? 1 : 0 in
  let h1 = e8_pl_sk == 1 ? ext8_fl - 140737488355328 : ext8_fl in
  let e8_pl_ag = h1 >= 70368744177664 ? 1 : 0 in
  let h2 = e8_pl_ag == 1 ? h1 - 70368744177664 : h1 in
  let e8_pl_ex = h2 >= 35184372088832 ? 1 : 0 in
  let h3 = e8_pl_ex == 1 ? h2 - 35184372088832 : h2 in
  let e8_pl_dn = h3 >= 17592186044416 ? 1 : 0 in
  e8_pl_dn == 1 ? 90499 :
  (e8_pl_ex == 1 ? 90500 :
  (gc128_v128_poll_gate_age_err(e8_pl_ag, lt, rt, ns) == 1 ? 90501 :
  (gc128_v128_poll_gate_skew_err(e8_pl_sk, lt, rt) == 1 ? 90502 :
    prev)));

fn gc128_prev_core_v128(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 140737488355328 ? ext8_flags - 140737488355328 : ext8_flags in
  let h2 = h1 >= 70368744177664 ? h1 - 70368744177664 : h1 in
  let h3 = h2 >= 35184372088832 ? h2 - 35184372088832 : h2 in
  let h4 = h3 >= 17592186044416 ? h3 - 17592186044416 : h3 in
  let prev = gc127_prev_core_v127(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 17592186044416 || (prev >= 90001 && prev <= 90498) ? prev :
  gc128_v128_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V129 (ext8_flags bits 48..51, codes 90503..90506)
//   bit 48 (281474976710656): ext8_call_gate_denied (e8_cl_dn) -> 90503
//   bit 49 (562949953421312): ext8_call_gate_expired (e8_cl_ex) -> 90504
//   bit 50 (1125899906842624): gc129_v129_call_gate_age_err (e8_cl_ag) -> 90505 (ns - max(lt, rt) > 60000)
//   bit 51 (2251799813685248): gc129_v129_call_gate_skew_err (e8_cl_sk) -> 90506 (abs(lt - rt) > 3774873600)

fn gc129_v129_call_gate_age_err(e8_cl_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_cl_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc129_v129_call_gate_skew_err(e8_cl_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_cl_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc129_v129_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_cl_sk = ext8_fl >= 2251799813685248 ? 1 : 0 in
  let h1 = e8_cl_sk == 1 ? ext8_fl - 2251799813685248 : ext8_fl in
  let e8_cl_ag = h1 >= 1125899906842624 ? 1 : 0 in
  let h2 = e8_cl_ag == 1 ? h1 - 1125899906842624 : h1 in
  let e8_cl_ex = h2 >= 562949953421312 ? 1 : 0 in
  let h3 = e8_cl_ex == 1 ? h2 - 562949953421312 : h2 in
  let e8_cl_dn = h3 >= 281474976710656 ? 1 : 0 in
  e8_cl_dn == 1 ? 90503 :
  (e8_cl_ex == 1 ? 90504 :
  (gc129_v129_call_gate_age_err(e8_cl_ag, lt, rt, ns) == 1 ? 90505 :
  (gc129_v129_call_gate_skew_err(e8_cl_sk, lt, rt) == 1 ? 90506 :
    prev)));

fn gc129_prev_core_v129(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 2251799813685248 ? ext8_flags - 2251799813685248 : ext8_flags in
  let h2 = h1 >= 1125899906842624 ? h1 - 1125899906842624 : h1 in
  let h3 = h2 >= 562949953421312 ? h2 - 562949953421312 : h2 in
  let h4 = h3 >= 281474976710656 ? h3 - 281474976710656 : h3 in
  let prev = gc128_prev_core_v128(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 281474976710656 || (prev >= 90001 && prev <= 90502) ? prev :
  gc129_v129_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V130 (ext8_flags bits 52..55, codes 90507..90510)
//   bit 52 (4503599627370496): ext8_voip_gate_denied (e8_vp_dn) -> 90507
//   bit 53 (9007199254740992): ext8_voip_gate_expired (e8_vp_ex) -> 90508
//   bit 54 (18014398509481984): gc130_v130_voip_gate_age_err (e8_vp_ag) -> 90509 (ns - max(lt, rt) > 60000)
//   bit 55 (36028797018963968): gc130_v130_voip_gate_skew_err (e8_vp_sk) -> 90510 (abs(lt - rt) > 3774873600)

fn gc130_v130_voip_gate_age_err(e8_vp_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_vp_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc130_v130_voip_gate_skew_err(e8_vp_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_vp_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc130_v130_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_vp_sk = ext8_fl >= 36028797018963968 ? 1 : 0 in
  let h1 = e8_vp_sk == 1 ? ext8_fl - 36028797018963968 : ext8_fl in
  let e8_vp_ag = h1 >= 18014398509481984 ? 1 : 0 in
  let h2 = e8_vp_ag == 1 ? h1 - 18014398509481984 : h1 in
  let e8_vp_ex = h2 >= 9007199254740992 ? 1 : 0 in
  let h3 = e8_vp_ex == 1 ? h2 - 9007199254740992 : h2 in
  let e8_vp_dn = h3 >= 4503599627370496 ? 1 : 0 in
  e8_vp_dn == 1 ? 90507 :
  (e8_vp_ex == 1 ? 90508 :
  (gc130_v130_voip_gate_age_err(e8_vp_ag, lt, rt, ns) == 1 ? 90509 :
  (gc130_v130_voip_gate_skew_err(e8_vp_sk, lt, rt) == 1 ? 90510 :
    prev)));

fn gc130_prev_core_v130(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 36028797018963968 ? ext8_flags - 36028797018963968 : ext8_flags in
  let h2 = h1 >= 18014398509481984 ? h1 - 18014398509481984 : h1 in
  let h3 = h2 >= 9007199254740992 ? h2 - 9007199254740992 : h2 in
  let h4 = h3 >= 4503599627370496 ? h3 - 4503599627370496 : h3 in
  let prev = gc129_prev_core_v129(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 4503599627370496 || (prev >= 90001 && prev <= 90506) ? prev :
  gc130_v130_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V131 (ext8_flags bits 56..59, codes 90511..90514)
//   bit 56 (72057594037927936): ext8_call_ui_gate_denied (e8_cu_dn) -> 90511
//   bit 57 (144115188075855872): ext8_call_ui_gate_expired (e8_cu_ex) -> 90512
//   bit 58 (288230376151711744): gc131_v131_call_ui_gate_age_err (e8_cu_ag) -> 90513 (ns - max(lt, rt) > 60000)
//   bit 59 (576460752303423488): gc131_v131_call_ui_gate_skew_err (e8_cu_sk) -> 90514 (abs(lt - rt) > 3774873600)

fn gc131_v131_call_ui_gate_age_err(e8_cu_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_cu_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc131_v131_call_ui_gate_skew_err(e8_cu_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e8_cu_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc131_v131_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_cu_sk = ext8_fl >= 576460752303423488 ? 1 : 0 in
  let h1 = e8_cu_sk == 1 ? ext8_fl - 576460752303423488 : ext8_fl in
  let e8_cu_ag = h1 >= 288230376151711744 ? 1 : 0 in
  let h2 = e8_cu_ag == 1 ? h1 - 288230376151711744 : h1 in
  let e8_cu_ex = h2 >= 144115188075855872 ? 1 : 0 in
  let h3 = e8_cu_ex == 1 ? h2 - 144115188075855872 : h2 in
  let e8_cu_dn = h3 >= 72057594037927936 ? 1 : 0 in
  e8_cu_dn == 1 ? 90511 :
  (e8_cu_ex == 1 ? 90512 :
  (gc131_v131_call_ui_gate_age_err(e8_cu_ag, lt, rt, ns) == 1 ? 90513 :
  (gc131_v131_call_ui_gate_skew_err(e8_cu_sk, lt, rt) == 1 ? 90514 :
    prev)));

fn gc131_prev_core_v131(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 576460752303423488 ? ext8_flags - 576460752303423488 : ext8_flags in
  let h2 = h1 >= 288230376151711744 ? h1 - 288230376151711744 : h1 in
  let h3 = h2 >= 144115188075855872 ? h2 - 144115188075855872 : h2 in
  let h4 = h3 >= 72057594037927936 ? h3 - 72057594037927936 : h3 in
  let prev = gc130_prev_core_v130(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h4) in
  ext8_flags < 72057594037927936 || (prev >= 90001 && prev <= 90510) ? prev :
  gc131_v131_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V132 (ext8_flags FINAL safe bits 60..62, codes 90515..90517; sign bit 63 STRICTLY untouched)
//   bit 60 (1152921504606846976): ext8_final_gate_denied (e8_fn_dn) -> 90515
//   bit 61 (2305843009213693952): ext8_final_gate_expired (e8_fn_ex) -> 90516
//   bit 62 (4611686018427387904): gc132_v132_final_gate_age_err (e8_fn_ag) -> 90517 (ns - max(lt, rt) > 60000)

fn gc132_v132_final_gate_age_err(e8_fn_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e8_fn_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc132_v132_wrap(prev:int, lt:int, rt:int, ns:int, ext8_fl:int) -> int =
  let e8_fn_ag = ext8_fl >= 4611686018427387904 ? 1 : 0 in
  let h1 = e8_fn_ag == 1 ? ext8_fl - 4611686018427387904 : ext8_fl in
  let e8_fn_ex = h1 >= 2305843009213693952 ? 1 : 0 in
  let h2 = e8_fn_ex == 1 ? h1 - 2305843009213693952 : h1 in
  let e8_fn_dn = h2 >= 1152921504606846976 ? 1 : 0 in
  e8_fn_dn == 1 ? 90515 :
  (e8_fn_ex == 1 ? 90516 :
  (gc132_v132_final_gate_age_err(e8_fn_ag, lt, rt, ns) == 1 ? 90517 :
    prev));

fn gc132_prev_core_v132(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int) -> int =
  let h1 = ext8_flags >= 4611686018427387904 ? ext8_flags - 4611686018427387904 : ext8_flags in
  let h2 = h1 >= 2305843009213693952 ? h1 - 2305843009213693952 : h1 in
  let h3 = h2 >= 1152921504606846976 ? h2 - 1152921504606846976 : h2 in
  let prev = gc131_prev_core_v131(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, h3) in
  ext8_flags < 1152921504606846976 || (prev >= 90001 && prev <= 90514) ? prev :
  gc132_v132_wrap(prev, lt, rt, ns, ext8_flags);

// GC-RELEASE-V133 (15-scalar ABI expansion: ext9_flags bits 0..3, codes 90518..90521; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 0 (1): ext9_init_gate_denied (e9_in_dn) -> 90518
//   bit 1 (2): ext9_init_gate_expired (e9_in_ex) -> 90519
//   bit 2 (4): gc133_v133_init_gate_age_err (e9_in_ag) -> 90520 (ns - max(lt, rt) > 60000)
//   bit 3 (8): gc133_v133_init_gate_skew_err (e9_in_sk) -> 90521 (abs(lt - rt) > 3774873600)

fn gc133_v133_init_gate_age_err(e9_in_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e9_in_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc133_v133_init_gate_skew_err(e9_in_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e9_in_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc133_v133_wrap(prev:int, lt:int, rt:int, ns:int, ext9_fl:int) -> int =
  let e9_in_sk = ext9_fl >= 8 ? 1 : 0 in
  let h1 = e9_in_sk == 1 ? ext9_fl - 8 : ext9_fl in
  let e9_in_ag = h1 >= 4 ? 1 : 0 in
  let h2 = e9_in_ag == 1 ? h1 - 4 : h1 in
  let e9_in_ex = h2 >= 2 ? 1 : 0 in
  let h3 = e9_in_ex == 1 ? h2 - 2 : h2 in
  let e9_in_dn = h3 >= 1 ? 1 : 0 in
  e9_in_dn == 1 ? 90518 :
  (e9_in_ex == 1 ? 90519 :
  (gc133_v133_init_gate_age_err(e9_in_ag, lt, rt, ns) == 1 ? 90520 :
  (gc133_v133_init_gate_skew_err(e9_in_sk, lt, rt) == 1 ? 90521 :
    prev)));

fn gc133_prev_core_v133(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int, ext9_flags:int) -> int =
  let prev = gc132_prev_core_v132(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, ext8_flags) in
  ext9_flags < 1 || (prev >= 90001 && prev <= 90517) ? prev :
  gc133_v133_wrap(prev, lt, rt, ns, ext9_flags);

// GC-RELEASE-V134 (ext9_flags bits 4..7, codes 90522..90525; sign bit 63 in ext3..ext9 STRICTLY untouched)
//   bit 4 (16): ext9_dock_gate_denied (e9_dk_dn) -> 90522
//   bit 5 (32): ext9_dock_gate_expired (e9_dk_ex) -> 90523
//   bit 6 (64): gc134_v134_dock_gate_age_err (e9_dk_ag) -> 90524 (ns - max(lt, rt) > 60000)
//   bit 7 (128): gc134_v134_dock_gate_skew_err (e9_dk_sk) -> 90525 (abs(lt - rt) > 3774873600)

fn gc134_v134_dock_gate_age_err(e9_dk_ag:int, lt:int, rt:int, ns:int) -> int
  ensures result >= 0 && result <= 1
  = let wts = lt >= rt ? lt : rt in
    e9_dk_ag == 1 && (ns - wts) > 60000 ? 1 : 0;

fn gc134_v134_dock_gate_skew_err(e9_dk_sk:int, lt:int, rt:int) -> int
  ensures result >= 0 && result <= 1
  = let diff = lt >= rt ? lt - rt : rt - lt in
    e9_dk_sk == 1 && diff > 3774873600 ? 1 : 0;

fn gc134_v134_wrap(prev:int, lt:int, rt:int, ns:int, ext9_fl:int) -> int =
  let e9_dk_sk = ext9_fl >= 128 ? 1 : 0 in
  let h1 = e9_dk_sk == 1 ? ext9_fl - 128 : ext9_fl in
  let e9_dk_ag = h1 >= 64 ? 1 : 0 in
  let h2 = e9_dk_ag == 1 ? h1 - 64 : h1 in
  let e9_dk_ex = h2 >= 32 ? 1 : 0 in
  let h3 = e9_dk_ex == 1 ? h2 - 32 : h2 in
  let e9_dk_dn = h3 >= 16 ? 1 : 0 in
  e9_dk_dn == 1 ? 90522 :
  (e9_dk_ex == 1 ? 90523 :
  (gc134_v134_dock_gate_age_err(e9_dk_ag, lt, rt, ns) == 1 ? 90524 :
  (gc134_v134_dock_gate_skew_err(e9_dk_sk, lt, rt) == 1 ? 90525 :
    prev)));

fn gc26_unified_core_step(lt:int, rt:int, ns:int, ma:int, pc:int, flags:int, ext_flags:int, ext2_flags:int, ext3_flags:int, ext4_flags:int, ext5_flags:int, ext6_flags:int, ext7_flags:int, ext8_flags:int, ext9_flags:int) -> int =
  let h1 = ext9_flags >= 128 ? ext9_flags - 128 : ext9_flags in
  let h2 = h1 >= 64 ? h1 - 64 : h1 in
  let h3 = h2 >= 32 ? h2 - 32 : h2 in
  let h4 = h3 >= 16 ? h3 - 16 : h3 in
  let prev = gc133_prev_core_v133(lt, rt, ns, ma, pc, flags, ext_flags, ext2_flags, ext3_flags, ext4_flags, ext5_flags, ext6_flags, ext7_flags, ext8_flags, h4) in
  ext9_flags < 16 || (prev >= 90001 && prev <= 90521) ? prev :
  gc134_v134_wrap(prev, lt, rt, ns, ext9_flags);
