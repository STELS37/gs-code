// MyVPN GS v326: OPEN rb_disp [47:32] block2 [43:40] bit0 action=491 (rtt_b[40]=1099511627776 dc, block2>block1>block0, rb[47:32]>ra fc_q16 [31:16])
fn mvpn_v326_st(x:int, b:int) -> int = x >= b ? x - b : x;
fn mvpn_v326_st4(x:int, b:int) -> int =
let b2 = b + b in
let b4 = b2 + b2 in
let b8 = b4 + b4 in
mvpn_v326_st(mvpn_v326_st(mvpn_v326_st(mvpn_v326_st(x, b8), b4), b2), b);
fn mvpn_v326_st8(x:int, b:int) -> int =
let b2 = b + b in let b4 = b2 + b2 in let b8 = b4 + b4 in let b16 = b8 + b8 in
mvpn_v326_st4(mvpn_v326_st4(x, b16), b);
fn mvpn_v326_st16(x:int, b:int) -> int =
mvpn_v326_st8(mvpn_v326_st8(x, b * 256), b);
fn mvpn_v326_hi33(x:int) -> int = mvpn_v326_st(mvpn_v326_st(mvpn_v326_st4(mvpn_v326_st16(mvpn_v326_st8(x, 36028797018963968), 549755813888), 34359738368), 17179869184), 8589934592);
fn mvpn_v326_dpd_s(d:int) -> int =
d == 0 ? 0 : (d == 1 ? 5 : (d == 2 ? 15 : (d == 3 ? 30 : 60)));
fn mvpn_v326_dns_s(d:int) -> int =
d == 0 ? 0 : (d == 1 ? 2 : (d == 2 ? 6 : (d == 3 ? 15 : (d == 4 ? 30 : 60))));
fn mvpn_v326_cd_s(cd:int) -> int =
cd > 60 ? 60 : (cd > 0 ? cd : 30);
fn mvpn_v326_strip256(x:int) -> int =
let a = x >= 512 ? x - 512 : x in
a >= 256 ? a - 256 : a;
fn mvpn_v326_strip64(x:int) -> int =
let a = x >= 128 ? x - 128 : x in
a >= 64 ? a - 64 : a;
fn mvpn_v326_b256(x:int) -> int =
let a = x >= 512 ? x - 512 : x in
a >= 256 ? 1 : 0;
fn mvpn_v326_b64(x:int) -> int =
let a = x >= 128 ? x - 128 : x in
a >= 64 ? 1 : 0;
fn mvpn_v326_pick(
rtt_a:int,
load_a:int,
rtt_b:int,
load_b:int,
quota_a:int,
quota_b:int,
relay_mask:int,
drain_a:int,
drain_b:int,
cb_a_open:int,
cb_b_open:int,
flap_count:int
) -> int =
let a_ok = (relay_mask == 1 || relay_mask == 3) && quota_a < 100 && cb_a_open == 0 ? 1 : 0 in
let b_ok = relay_mask >= 2 && quota_b < 100 && cb_b_open == 0 ? 1 : 0 in
let sa = rtt_a + load_a + (quota_a >= 85 ? 25 : 0) in
let sb = rtt_b + load_b + (quota_b >= 85 ? 25 : 0) in
let hm = flap_count >= 2 ? 20 : 0 in
a_ok == 0 && b_ok == 0 ? 0 :
(a_ok == 1 && b_ok == 0 ? 1 :
(a_ok == 0 && b_ok == 1 ? 2 :
(drain_a == 1 && drain_b == 0 ? 2 :
(drain_b == 1 && drain_a == 0 ? 1 :
(sb + hm < sa ? 2 :
(sa < sb || load_a <= load_b ? 1 : 2))))));
fn mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
let rtt = pick == 2 ? rtt_b : rtt_a in
quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
(quic_ok == 0 || loss_pct >= 15 ? 3 : 1);
fn mvpn_v326_stage1(
sec_ok:int,
phys_if_valid:int,
egress_is_tun:int,
probe_alert:int,
net_change_ev:int,
origin_ok:int,
cache_valid_swr:int,
dns_fails:int,
dpd_missed:int,
dpd_s:int,
dns_s:int,
pick:int,
peer_reset_ev:int,
rot_any:int,
rekey_any:int
) -> int =
sec_ok == 0 || phys_if_valid == 0 ? (60000 + (dpd_missed > 0 ? dpd_s * 10 : 50)) :
(egress_is_tun == 1 ? (70000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 2) * 10 + 5) :
(probe_alert == 1 ? (180000 + pick * 1000 + 300) :
(net_change_ev == 1 ? (110000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 2) * 10 + 5) :
((origin_ok == 0 || dns_fails >= 3) && cache_valid_swr == 1 ? (120000 + pick * 1000 + (dns_s > 0 ? dns_s : 6) * 10 + 3) :
(origin_ok == 0 || dns_fails >= 3 ? (80000 + pick * 1000 + (dns_s > 0 ? dns_s : 15) * 10 + 3) :
(pick == 0 || dpd_missed >= 3 ? (50000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 30) * 10) :
(rot_any == 1 ? (100000 + pick * 1000 + (peer_reset_ev == 1 ? 20 : 100) + 1) :
(rekey_any == 1 ? (40000 + pick * 1000 + 101) : 0))))))));
fn mvpn_v326_stage2_hi(
mtu_blackhole:int,
sticky_lease_hold:int,
quorum_lost:int,
drain_any:int,
rebalance_ev:int,
dpd_s:int,
cd_s:int,
pick:int,
mode:int
) -> int =
quorum_lost == 1 ? (170000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10) :
(mtu_blackhole == 1 ? (190000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + 3) :
(drain_any == 1 ? (160000 + pick * 1000 + 50 + mode) :
(rebalance_ev == 1 ? (150000 + pick * 1000 + dpd_s * 10 + mode) :
(sticky_lease_hold == 1 ? (200000 + pick * 1000 + cd_s * 10 + 1) : 0))));
fn mvpn_v326_stage2_lo(
ecn_congested:int,
split_bypass_ok:int,
multihop_degraded:int,
telemetry_spike:int,
roam_ev:int,
flap_count:int,
cooldown_rem_s:int,
loss_pct:int,
quic_ok:int,
dpd_missed:int,
dpd_s:int,
cd_s:int,
pick:int,
mode:int
) -> int =
ecn_congested == 1 ? (210000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + 3) :
(split_bypass_ok == 1 ? (220000 + pick * 1000 + mode) :
(multihop_degraded == 1 ? (130000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + 3) :
(telemetry_spike == 1 ? (140000 + pick * 1000 + cd_s * 10 + 1) :
(roam_ev == 1 && (flap_count >= 3 || cooldown_rem_s > 0) ? (90000 + pick * 1000 + cd_s * 10 + 1) :
(roam_ev == 1 ? (10000 + pick * 1000 + (dpd_missed == 1 ? 4 : 1)) :
(loss_pct >= 15 || quic_ok == 0 ? (30000 + pick * 1000 + dpd_s * 10 + 3) :
(pick == 2 ? (22000 + dpd_s * 10 + mode) : (1000 + dpd_s * 10 + mode))))))));
fn mvpn_v326_tail(
cf_v10:int,
gf_v10:int,
multihop_degraded:int,
telemetry_spike:int,
roam_ev:int,
flap_count:int,
cooldown_rem_s:int,
loss_pct:int,
quic_ok:int,
dpd_missed:int,
dpd_s:int,
cd_s:int,
pick:int,
mode:int
) -> int =
let cf_v9 = mvpn_v326_st(cf_v10, 16384) in
let gf_v9 = mvpn_v326_st(gf_v10, 8192) in
let cf_v8 = mvpn_v326_st(cf_v9, 8192) in
let gf_v8 = mvpn_v326_st(gf_v9, 4096) in
gf_v10 >= 8192 ? (260000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode) :
(cf_v9 >= 8192 ? (230000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode) :
mvpn_v326_stage2_lo(cf_v8 >= 4096 ? 1 : 0, gf_v8 >= 2048 ? 1 : 0, multihop_degraded, telemetry_spike, roam_ev, flap_count, cooldown_rem_s, loss_pct, quic_ok, dpd_missed, dpd_s, cd_s, pick, mode));
fn mvpn_v326_mid(
cf_v15:int,
gf_v15:int,
s2:int,
multihop_degraded:int,
telemetry_spike:int,
roam_ev:int,
flap_count:int,
cooldown_rem_s:int,
loss_pct:int,
quic_ok:int,
dpd_missed:int,
dpd_s:int,
cd_s:int,
pick:int,
mode:int
) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let dm = pick * 1000 + cd_s * 10 + 1 in
let cf_v14 = mvpn_v326_st(cf_v15, 524288) in
let gf_v14 = mvpn_v326_st(gf_v15, 262144) in
let cf_v13 = mvpn_v326_st(cf_v14, 262144) in
let gf_v13 = mvpn_v326_st(gf_v14, 131072) in
let cf_v12 = mvpn_v326_st(cf_v13, 131072) in
let gf_v12 = mvpn_v326_st(gf_v13, 65536) in
let cf_v11 = mvpn_v326_st(cf_v12, 65536) in
let gf_v11 = mvpn_v326_st(gf_v12, 32768) in
let cf_v10 = mvpn_v326_st(cf_v11, 32768) in
let gf_v10 = mvpn_v326_st(gf_v11, 16384) in
cf_v15 >= 524288 ? (350000 + dc) :
(gf_v15 >= 262144 ? (360000 + dm) :
(cf_v14 >= 262144 ? (330000 + dc) :
(gf_v14 >= 131072 ? (340000 + dg) :
(cf_v13 >= 131072 ? (310000 + dc) :
(gf_v13 >= 65536 ? (320000 + dc) :
(cf_v12 >= 65536 ? (290000 + dc) :
(gf_v12 >= 32768 ? (300000 + dg) :
(cf_v10 >= 16384 ? (250000 + dc) :
(mvpn_v326_st(gf_v10, 8192) >= 4096 ? (240000 + dc) :
(s2 > 0 ? s2 :
(cf_v11 >= 32768 ? (270000 + dm) :
(gf_v11 >= 16384 ? (280000 + dg) :
mvpn_v326_tail(cf_v10, gf_v10, multihop_degraded, telemetry_spike, roam_ev, flap_count, cooldown_rem_s, loss_pct, quic_ok, dpd_missed, dpd_s, cd_s, pick, mode)))))))))))));
fn mvpn_v326_hi(cf_v21:int, gf_v21:int, pick:int, dpd_s:int, cd_s:int, mode:int) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let dm = pick * 1000 + cd_s * 10 + 1 in
let cf_v20 = mvpn_v326_st(cf_v21, 33554432) in
let gf_v20 = mvpn_v326_st(gf_v21, 16777216) in
let cf_v19 = mvpn_v326_st(cf_v20, 16777216) in
let gf_v19 = mvpn_v326_st(gf_v20, 8388608) in
let cf_v18 = mvpn_v326_st(cf_v19, 8388608) in
let gf_v18 = mvpn_v326_st(gf_v19, 4194304) in
let cf_v17 = mvpn_v326_st(cf_v18, 4194304) in
let gf_v17 = mvpn_v326_st(gf_v18, 2097152) in
let cf_v16 = mvpn_v326_st(cf_v17, 2097152) in
let gf_v16 = mvpn_v326_st(gf_v17, 1048576) in
cf_v21 >= 33554432 ? (470000 + dc) :
(gf_v21 >= 16777216 ? (480000 + dg) :
(cf_v20 >= 16777216 ? (450000 + dc) :
(gf_v20 >= 8388608 ? (460000 + dm) :
(cf_v19 >= 8388608 ? (430000 + dc) :
(gf_v19 >= 4194304 ? (440000 + dg) :
(cf_v18 >= 4194304 ? (410000 + dc) :
(gf_v18 >= 2097152 ? (420000 + dg) :
(cf_v17 >= 2097152 ? (390000 + dc) :
(gf_v17 >= 1048576 ? (400000 + dm) :
(cf_v16 >= 1048576 ? (370000 + dc) :
(gf_v16 >= 524288 ? (380000 + dg) : 0)))))))))));
fn mvpn_v326_hi2(ctrl_flags:int, guard_flags:int, pick:int, dpd_s:int, mode:int) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let cf_v27 = mvpn_v326_st(ctrl_flags, 4294967296) in
let cf_v26 = mvpn_v326_st(cf_v27, 2147483648) in
let cf_v25 = mvpn_v326_st(cf_v26, 1073741824) in
let cf_v24 = mvpn_v326_st(cf_v25, 536870912) in
let cf_v23 = mvpn_v326_st(cf_v24, 268435456) in
let cf_v22 = mvpn_v326_st(cf_v23, 134217728) in
let gf_v27 = mvpn_v326_st(guard_flags, 2147483648) in
let gf_v26 = mvpn_v326_st(gf_v27, 1073741824) in
let gf_v25 = mvpn_v326_st(gf_v26, 536870912) in
let gf_v24 = mvpn_v326_st(gf_v25, 268435456) in
let gf_v23 = mvpn_v326_st(gf_v24, 134217728) in
let gf_v22 = mvpn_v326_st(gf_v23, 67108864) in
ctrl_flags >= 4294967296 ? (610000 + dc) :
(guard_flags >= 2147483648 ? (620000 + dg) :
(cf_v27 >= 2147483648 ? (590000 + dc) :
(gf_v27 >= 1073741824 ? (600000 + dg) :
(cf_v26 >= 1073741824 ? (570000 + dc) :
(gf_v26 >= 536870912 ? (580000 + dg) :
(cf_v25 >= 536870912 ? (550000 + dc) :
(gf_v25 >= 268435456 ? (560000 + dg) :
(cf_v24 >= 268435456 ? (530000 + dc) :
(gf_v24 >= 134217728 ? (540000 + dg) :
(cf_v23 >= 134217728 ? (510000 + dc) :
(gf_v23 >= 67108864 ? (520000 + dg) :
(cf_v22 >= 67108864 ? (490000 + dc) :
(gf_v22 >= 33554432 ? (500000 + dg) : 0)))))))))))));
fn mvpn_v326_hi3(ctrl_flags:int, guard_flags:int, pick:int, dpd_s:int, mode:int) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let cf_v57 = mvpn_v326_st(ctrl_flags, 4611686018427387904) in
let gf_v57 = mvpn_v326_st(guard_flags, 2305843009213693952) in
let cf_v56 = mvpn_v326_st(cf_v57, 2305843009213693952) in
let gf_v56 = mvpn_v326_st(gf_v57, 1152921504606846976) in
let cf_v55 = mvpn_v326_st(cf_v56, 1152921504606846976) in
let gf_v55 = mvpn_v326_st(gf_v56, 576460752303423488) in
let cf_v54 = mvpn_v326_st(cf_v55, 576460752303423488) in
let gf_v54 = mvpn_v326_st(gf_v55, 288230376151711744) in
let cf_v53 = mvpn_v326_st(cf_v54, 288230376151711744) in
let gf_v53 = mvpn_v326_st(gf_v54, 144115188075855872) in
let cf_v52 = mvpn_v326_st(cf_v53, 144115188075855872) in
let gf_v52 = mvpn_v326_st(gf_v53, 72057594037927936) in
let cf_v51 = mvpn_v326_st(cf_v52, 72057594037927936) in
let gf_v51 = mvpn_v326_st(gf_v52, 36028797018963968) in
let cf_v50 = mvpn_v326_st(cf_v51, 36028797018963968) in
let gf_v50 = mvpn_v326_st(gf_v51, 18014398509481984) in
let cf_v49 = mvpn_v326_st(cf_v50, 18014398509481984) in
let gf_v49 = mvpn_v326_st(gf_v50, 9007199254740992) in
let cf_v48 = mvpn_v326_st(cf_v49, 9007199254740992) in
let gf_v48 = mvpn_v326_st(gf_v49, 4503599627370496) in
let cf_v47 = mvpn_v326_st(cf_v48, 4503599627370496) in
let gf_v47 = mvpn_v326_st(gf_v48, 2251799813685248) in
let cf_v46 = mvpn_v326_st(cf_v47, 2251799813685248) in
let gf_v46 = mvpn_v326_st(gf_v47, 1125899906842624) in
let cf_v45 = mvpn_v326_st(cf_v46, 1125899906842624) in
let gf_v45 = mvpn_v326_st(gf_v46, 562949953421312) in
let cf_v44 = mvpn_v326_st(cf_v45, 562949953421312) in
let gf_v44 = mvpn_v326_st(gf_v45, 281474976710656) in
let cf_v43 = mvpn_v326_st(cf_v44, 281474976710656) in
let gf_v43 = mvpn_v326_st(gf_v44, 140737488355328) in
let cf_v42 = mvpn_v326_st(cf_v43, 140737488355328) in
let gf_v42 = mvpn_v326_st(gf_v43, 70368744177664) in
let cf_v41 = mvpn_v326_st(cf_v42, 70368744177664) in
let gf_v41 = mvpn_v326_st(gf_v42, 35184372088832) in
let cf_v40 = mvpn_v326_st(cf_v41, 35184372088832) in
let gf_v40 = mvpn_v326_st(gf_v41, 17592186044416) in
let cf_v39 = mvpn_v326_st(cf_v40, 17592186044416) in
let gf_v39 = mvpn_v326_st(gf_v40, 8796093022208) in
let cf_v38 = mvpn_v326_st(cf_v39, 8796093022208) in
let gf_v38 = mvpn_v326_st(gf_v39, 4398046511104) in
let cf_v37 = mvpn_v326_st(cf_v38, 4398046511104) in
let gf_v37 = mvpn_v326_st(gf_v38, 2199023255552) in
let cf_v36 = mvpn_v326_st(cf_v37, 2199023255552) in
let gf_v36 = mvpn_v326_st(gf_v37, 1099511627776) in
let cf_v35 = mvpn_v326_st(cf_v36, 1099511627776) in
let gf_v35 = mvpn_v326_st(gf_v36, 549755813888) in
let cf_v34 = mvpn_v326_st(cf_v35, 549755813888) in
let gf_v34 = mvpn_v326_st(gf_v35, 274877906944) in
let cf_v33 = mvpn_v326_st(cf_v34, 274877906944) in
let gf_v33 = mvpn_v326_st(gf_v34, 137438953472) in
let cf_v32 = mvpn_v326_st(cf_v33, 137438953472) in
let gf_v32 = mvpn_v326_st(gf_v33, 68719476736) in
let cf_v31 = mvpn_v326_st(cf_v32, 68719476736) in
let gf_v31 = mvpn_v326_st(gf_v32, 34359738368) in
let cf_v30 = mvpn_v326_st(cf_v31, 34359738368) in
let gf_v30 = mvpn_v326_st(gf_v31, 17179869184) in
let cf_v29 = mvpn_v326_st(cf_v30, 17179869184) in
let gf_v29 = mvpn_v326_st(gf_v30, 8589934592) in
ctrl_flags >= 4611686018427387904 ? 1210000 + dc :
(guard_flags >= 2305843009213693952 ? 1220000 + dg :
(cf_v57 >= 2305843009213693952 ? 1190000 + dc :
(gf_v57 >= 1152921504606846976 ? 1200000 + dg :
(cf_v56 >= 1152921504606846976 ? 1170000 + dc :
(gf_v56 >= 576460752303423488 ? 1180000 + dg :
(cf_v55 >= 576460752303423488 ? 1150000 + dc :
(gf_v55 >= 288230376151711744 ? 1160000 + dg :
(cf_v54 >= 288230376151711744 ? 1130000 + dc :
(gf_v54 >= 144115188075855872 ? 1140000 + dg :
(cf_v53 >= 144115188075855872 ? 1110000 + dc :
(gf_v53 >= 72057594037927936 ? 1120000 + dg :
(cf_v52 >= 72057594037927936 ? 1090000 + dc :
(gf_v52 >= 36028797018963968 ? 1100000 + dg :
(cf_v51 >= 36028797018963968 ? 1070000 + dc :
(gf_v51 >= 18014398509481984 ? 1080000 + dg :
(cf_v50 >= 18014398509481984 ? 1050000 + dc :
(gf_v50 >= 9007199254740992 ? 1060000 + dg :
(cf_v49 >= 9007199254740992 ? 1030000 + dc :
(gf_v49 >= 4503599627370496 ? 1040000 + dg :
(cf_v48 >= 4503599627370496 ? 1010000 + dc :
(gf_v48 >= 2251799813685248 ? 1020000 + dg :
(cf_v47 >= 2251799813685248 ? 990000 + dc :
(gf_v47 >= 1125899906842624 ? 1000000 + dg :
(cf_v46 >= 1125899906842624 ? 970000 + dc :
(gf_v46 >= 562949953421312 ? 980000 + dg :
(cf_v45 >= 562949953421312 ? 950000 + dc :
(gf_v45 >= 281474976710656 ? 960000 + dg :
(cf_v44 >= 281474976710656 ? 930000 + dc :
(gf_v44 >= 140737488355328 ? 940000 + dg :
(cf_v43 >= 140737488355328 ? 910000 + dc :
(gf_v43 >= 70368744177664 ? 920000 + dg :
(cf_v42 >= 70368744177664 ? 890000 + dc :
(gf_v42 >= 35184372088832 ? 900000 + dg :
(cf_v41 >= 35184372088832 ? 870000 + dc :
(gf_v41 >= 17592186044416 ? 880000 + dg :
(cf_v40 >= 17592186044416 ? 850000 + dc :
(gf_v40 >= 8796093022208 ? 860000 + dg :
(cf_v39 >= 8796093022208 ? 830000 + dc :
(gf_v39 >= 4398046511104 ? 840000 + dg :
(cf_v38 >= 4398046511104 ? 810000 + dc :
(gf_v38 >= 2199023255552 ? 820000 + dg :
(cf_v37 >= 2199023255552 ? 790000 + dc :
(gf_v37 >= 1099511627776 ? 800000 + dg :
(cf_v36 >= 1099511627776 ? 770000 + dc :
(gf_v36 >= 549755813888 ? 780000 + dg :
(cf_v35 >= 549755813888 ? 750000 + dc :
(gf_v35 >= 274877906944 ? 760000 + dg :
(cf_v34 >= 274877906944 ? 730000 + dc :
(gf_v34 >= 137438953472 ? 740000 + dg :
(cf_v33 >= 137438953472 ? 710000 + dc :
(gf_v33 >= 68719476736 ? 720000 + dg :
(cf_v32 >= 68719476736 ? 690000 + dc :
(gf_v32 >= 34359738368 ? 700000 + dg :
(cf_v31 >= 34359738368 ? 670000 + dc :
(gf_v31 >= 17179869184 ? 680000 + dg :
(cf_v30 >= 17179869184 ? 650000 + dc :
(gf_v30 >= 8589934592 ? 660000 + dg :
(cf_v29 >= 8589934592 ? 630000 + dc :
(gf_v29 >= 4294967296 ? 640000 + dg : 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn mvpn_v326_rm_strip_hi(x:int) -> int =
mvpn_v326_st16(mvpn_v326_st16(mvpn_v326_st8(x, 36028797018963968), 549755813888), 8388608);
fn mvpn_v326_rm_strip_lo(x:int) -> int =
mvpn_v326_st(mvpn_v326_st4(mvpn_v326_st16(x, 128), 8), 4);
fn mvpn_v326_rm_hi(relay_mask:int, dc:int, dg:int) -> int =
let no4611686018427387904 = mvpn_v326_st(relay_mask, 4611686018427387904) in
let no2305843009213693952 = mvpn_v326_st(no4611686018427387904, 2305843009213693952) in
let no1152921504606846976 = mvpn_v326_st(no2305843009213693952, 1152921504606846976) in
let no576460752303423488 = mvpn_v326_st(no1152921504606846976, 576460752303423488) in
let no288230376151711744 = mvpn_v326_st(no576460752303423488, 288230376151711744) in
let no144115188075855872 = mvpn_v326_st(no288230376151711744, 144115188075855872) in
let no72057594037927936 = mvpn_v326_st(no144115188075855872, 72057594037927936) in
let no36028797018963968 = mvpn_v326_st(no72057594037927936, 36028797018963968) in
let no18014398509481984 = mvpn_v326_st(no36028797018963968, 18014398509481984) in
let no9007199254740992 = mvpn_v326_st(no18014398509481984, 9007199254740992) in
let no4503599627370496 = mvpn_v326_st(no9007199254740992, 4503599627370496) in
let no2251799813685248 = mvpn_v326_st(no4503599627370496, 2251799813685248) in
let no1125899906842624 = mvpn_v326_st(no2251799813685248, 1125899906842624) in
let no562949953421312 = mvpn_v326_st(no1125899906842624, 562949953421312) in
let no281474976710656 = mvpn_v326_st(no562949953421312, 281474976710656) in
let no140737488355328 = mvpn_v326_st(no281474976710656, 140737488355328) in
let no70368744177664 = mvpn_v326_st(no140737488355328, 70368744177664) in
let no35184372088832 = mvpn_v326_st(no70368744177664, 35184372088832) in
let no17592186044416 = mvpn_v326_st(no35184372088832, 17592186044416) in
let no8796093022208 = mvpn_v326_st(no17592186044416, 8796093022208) in
let no4398046511104 = mvpn_v326_st(no8796093022208, 4398046511104) in
let no2199023255552 = mvpn_v326_st(no4398046511104, 2199023255552) in
let no1099511627776 = mvpn_v326_st(no2199023255552, 1099511627776) in
let no549755813888 = mvpn_v326_st(no1099511627776, 549755813888) in
let no274877906944 = mvpn_v326_st(no549755813888, 274877906944) in
let no137438953472 = mvpn_v326_st(no274877906944, 137438953472) in
let no68719476736 = mvpn_v326_st(no137438953472, 68719476736) in
let no34359738368 = mvpn_v326_st(no68719476736, 34359738368) in
let no17179869184 = mvpn_v326_st(no34359738368, 17179869184) in
let no8589934592 = mvpn_v326_st(no17179869184, 8589934592) in
let no4294967296 = mvpn_v326_st(no8589934592, 4294967296) in
let no2147483648 = mvpn_v326_st(no4294967296, 2147483648) in
let no1073741824 = mvpn_v326_st(no2147483648, 1073741824) in
let no536870912 = mvpn_v326_st(no1073741824, 536870912) in
let no268435456 = mvpn_v326_st(no536870912, 268435456) in
let no134217728 = mvpn_v326_st(no268435456, 134217728) in
let no67108864 = mvpn_v326_st(no134217728, 67108864) in
let no33554432 = mvpn_v326_st(no67108864, 33554432) in
let no16777216 = mvpn_v326_st(no33554432, 16777216) in
no4611686018427387904 >= 2305843009213693952 ? 1830000 + dc :
(relay_mask >= 4611686018427387904 ? 1840000 + dg :
(no1152921504606846976 >= 576460752303423488 ? 1810000 + dc :
(no2305843009213693952 >= 1152921504606846976 ? 1820000 + dg :
(no288230376151711744 >= 144115188075855872 ? 1790000 + dc :
(no576460752303423488 >= 288230376151711744 ? 1800000 + dg :
(no72057594037927936 >= 36028797018963968 ? 1770000 + dc :
(no144115188075855872 >= 72057594037927936 ? 1780000 + dg :
(no18014398509481984 >= 9007199254740992 ? 1750000 + dc :
(no36028797018963968 >= 18014398509481984 ? 1760000 + dg :
(no4503599627370496 >= 2251799813685248 ? 1730000 + dc :
(no9007199254740992 >= 4503599627370496 ? 1740000 + dg :
(no1125899906842624 >= 562949953421312 ? 1710000 + dc :
(no2251799813685248 >= 1125899906842624 ? 1720000 + dg :
(no281474976710656 >= 140737488355328 ? 1690000 + dc :
(no562949953421312 >= 281474976710656 ? 1700000 + dg :
(no70368744177664 >= 35184372088832 ? 1670000 + dc :
(no140737488355328 >= 70368744177664 ? 1680000 + dg :
(no17592186044416 >= 8796093022208 ? 1650000 + dc :
(no35184372088832 >= 17592186044416 ? 1660000 + dg :
(no4398046511104 >= 2199023255552 ? 1630000 + dc :
(no8796093022208 >= 4398046511104 ? 1640000 + dg :
(no1099511627776 >= 549755813888 ? 1610000 + dc :
(no2199023255552 >= 1099511627776 ? 1620000 + dg :
(no274877906944 >= 137438953472 ? 1590000 + dc :
(no549755813888 >= 274877906944 ? 1600000 + dg :
(no68719476736 >= 34359738368 ? 1570000 + dc :
(no137438953472 >= 68719476736 ? 1580000 + dg :
(no17179869184 >= 8589934592 ? 1550000 + dc :
(no34359738368 >= 17179869184 ? 1560000 + dg :
(no4294967296 >= 2147483648 ? 1530000 + dc :
(no8589934592 >= 4294967296 ? 1540000 + dg :
(no1073741824 >= 536870912 ? 1510000 + dc :
(no2147483648 >= 1073741824 ? 1520000 + dg :
(no268435456 >= 134217728 ? 1490000 + dc :
(no536870912 >= 268435456 ? 1500000 + dg :
(no67108864 >= 33554432 ? 1470000 + dc :
(no134217728 >= 67108864 ? 1480000 + dg :
(no16777216 >= 8388608 ? 1450000 + dc :
(no33554432 >= 16777216 ? 1460000 + dg : 0)))))))))))))))))))))))))))))))))))))));
fn mvpn_v326_rm_lo(relay_mask:int, guard_flags:int, dc:int, dg:int) -> int =
let no4194304 = mvpn_v326_st(relay_mask, 4194304) in
let no2097152 = mvpn_v326_st(no4194304, 2097152) in
let no1048576 = mvpn_v326_st(no2097152, 1048576) in
let no524288 = mvpn_v326_st(no1048576, 524288) in
let no262144 = mvpn_v326_st(no524288, 262144) in
let no131072 = mvpn_v326_st(no262144, 131072) in
let no65536 = mvpn_v326_st(no131072, 65536) in
let no32768 = mvpn_v326_st(no65536, 32768) in
let no16384 = mvpn_v326_st(no32768, 16384) in
let no8192 = mvpn_v326_st(no16384, 8192) in
let no4096 = mvpn_v326_st(no8192, 4096) in
let no2048 = mvpn_v326_st(no4096, 2048) in
let no1024 = mvpn_v326_st(no2048, 1024) in
let no512 = mvpn_v326_st(no1024, 512) in
let no256 = mvpn_v326_st(no512, 256) in
let no128 = mvpn_v326_st(no256, 128) in
let no64 = mvpn_v326_st(no128, 64) in
let no32 = mvpn_v326_st(no64, 32) in
let no16 = mvpn_v326_st(no32, 16) in
let no8 = mvpn_v326_st(no16, 8) in
no4194304 >= 2097152 ? 1430000 + dc :
(relay_mask >= 4194304 ? 1440000 + dg :
(no1048576 >= 524288 ? 1410000 + dc :
(no2097152 >= 1048576 ? 1420000 + dg :
(no262144 >= 131072 ? 1390000 + dc :
(no524288 >= 262144 ? 1400000 + dg :
(no65536 >= 32768 ? 1370000 + dc :
(no131072 >= 65536 ? 1380000 + dg :
(no16384 >= 8192 ? 1350000 + dc :
(no32768 >= 16384 ? 1360000 + dg :
(no4096 >= 2048 ? 1330000 + dc :
(no8192 >= 4096 ? 1340000 + dg :
(no1024 >= 512 ? 1310000 + dc :
(no2048 >= 1024 ? 1320000 + dg :
(no256 >= 128 ? 1290000 + dc :
(no512 >= 256 ? 1300000 + dg :
(no64 >= 32 ? 1270000 + dc :
(no128 >= 64 ? 1280000 + dg :
(no16 >= 8 ? 1250000 + dc :
(no32 >= 16 ? 1260000 + dg :
(guard_flags >= 4611686018427387904 ? 1230000 + dc :
(no8 >= 4 ? 1240000 + dg : 0)))))))))))))))))))));
fn mvpn_v326_ed4(x:int, b0:int, a0:int, dc:int, dg:int) -> int =
let b1 = b0 + b0 in let b2 = b1 + b1 in let b3 = b2 + b2 in
let n3 = mvpn_v326_st(x, b3) in let n2 = mvpn_v326_st(n3, b2) in let n1 = mvpn_v326_st(n2, b1) in
n3 >= b2 ? (a0 + 2) * 10000 + dc : (x >= b3 ? (a0 + 3) * 10000 + dg : (n1 >= b0 ? a0 * 10000 + dc : (n2 >= b1 ? (a0 + 1) * 10000 + dg : 0)));
fn mvpn_v326_ext_lo(x:int, dc:int, dg:int) -> int =
let r10 = mvpn_v326_fc_q(x, 72057594037927936, 2250000, dc, dg) in
let x8 = mvpn_v326_st4(x, 72057594037927936) in
let r8 = mvpn_v326_fc_q8(x8, 281474976710656, 2170000, dc, dg) in
let x4 = mvpn_v326_st8(x8, 281474976710656) in
let r4 = mvpn_v326_fc_q16(x4, 4294967296, 2010000, dc, dg) in
let x0 = mvpn_v326_st16(x4, 4294967296) in
let r0 = mvpn_v326_fc_q16(x0, 65536, 1850000, dc, dg) in
(r10 > 0 ? r10 : (r8 > 0 ? r8 : (r4 > 0 ? r4 : r0)));
fn mvpn_v326_ext_disp(cd_raw:int, dc:int, dg:int) -> int =
let n61 = mvpn_v326_st(cd_raw, 2305843009213693952) in
let n60 = mvpn_v326_st(n61, 1152921504606846976) in
cd_raw >= 4611686018427387904 ? 2310000 + dc : (n61 >= 1152921504606846976 ? 2290000 + dc : (cd_raw >= 2305843009213693952 ? 2300000 + dg : mvpn_v326_ext_lo(n60, dc, dg)));
fn mvpn_v326_fc_q(x:int, b:int, ao:int, dc:int, dg:int) -> int =
let b2 = b + b in let b4 = b2 + b2 in let b8 = b4 + b4 in
let n8 = mvpn_v326_st(x, b8) in let n4 = mvpn_v326_st(n8, b4) in let n2 = mvpn_v326_st(n4, b2) in
n8 >= b4 ? ao + 20000 + dc : (x >= b8 ? ao + 30000 + dg : (n2 >= b ? ao + dc : (n4 >= b2 ? ao + 10000 + dg : 0)));
fn mvpn_v326_fc_q8(x:int, b:int, ao:int, dc:int, dg:int) -> int =
let b2 = b + b in let b4 = b2 + b2 in let b8 = b4 + b4 in let b16 = b8 + b8 in
let xlo = mvpn_v326_st4(x, b16) in
let rhi = mvpn_v326_fc_q(x, b16, ao + 40000, dc, dg) in
rhi > 0 ? rhi : mvpn_v326_fc_q(xlo, b, ao, dc, dg);
fn mvpn_v326_fc_q16(x:int, b:int, ao:int, dc:int, dg:int) -> int =
let b8 = b * 256 in let xlo = mvpn_v326_st8(x, b8) in
let rhi = mvpn_v326_fc_q8(x, b8, ao + 80000, dc, dg) in
rhi > 0 ? rhi : mvpn_v326_fc_q8(xlo, b, ao, dc, dg);
fn mvpn_v326_fc_disp(fc:int, dc:int, dg:int) -> int =
fc < 65536 ? 0 :
let n62 = mvpn_v326_st(fc, 4611686018427387904) in let x61 = mvpn_v326_st(n62, 2305843009213693952) in
let x53 = mvpn_v326_st8(x61, 36028797018963968) in let r53 = mvpn_v326_fc_q8(x61, 36028797018963968, 2690000, dc, dg) in
let x37 = mvpn_v326_st16(x53, 137438953472) in let r37 = mvpn_v326_fc_q16(x53, 137438953472, 2530000, dc, dg) in
let x21 = mvpn_v326_st16(x37, 2097152) in let r21 = mvpn_v326_fc_q16(x37, 2097152, 2370000, dc, dg) in
let x17 = mvpn_v326_st4(x21, 131072) in let r17 = mvpn_v326_fc_q(x21, 131072, 2330000, dc, dg) in
n62 >= 2305843009213693952 ? 2910000 + dc : (fc >= 4611686018427387904 ? 2920000 + dg : (r53 > 0 ? r53 : (r37 > 0 ? r37 : (r21 > 0 ? r21 : (r17 > 0 ? r17 : (x17 >= 65536 ? 2320000 + dg : 0))))));
fn mvpn_v326_lp_disp(lp:int, dc:int, dg:int) -> int =
lp < 65536 ? 0 :
let x62 = mvpn_v326_st(lp, 4611686018427387904) in
let n61 = mvpn_v326_st(x62, 2305843009213693952) in let x60 = mvpn_v326_st(n61, 1152921504606846976) in
let x56 = mvpn_v326_st4(x60, 72057594037927936) in let r56 = mvpn_v326_fc_q(x60, 72057594037927936, 3190000, dc, dg) in
let x48 = mvpn_v326_st8(x56, 281474976710656) in let r48 = mvpn_v326_fc_q8(x56, 281474976710656, 3110000, dc, dg) in
let x32 = mvpn_v326_st16(x48, 4294967296) in let r32 = mvpn_v326_fc_q16(x48, 4294967296, 2950000, dc, dg) in
let r16 = mvpn_v326_fc_q16(x32, 65536, 2790000, dc, dg) in
lp >= 4611686018427387904 ? 3250000 + dc : (n61 >= 1152921504606846976 ? 3230000 + dc : (x62 >= 2305843009213693952 ? 3240000 + dg : (r56 > 0 ? r56 : (r48 > 0 ? r48 : (r32 > 0 ? r32 : r16)))));
fn mvpn_v326_wg_disp(wg:int, dc:int, dg:int) -> int =
wg < 65536 ? 0 : (wg >= 4611686018427387904 ? 3720000 + dc : (wg >= 2305843009213693952 ? 3710000 + dg : (wg >= 1152921504606846976 ? 3700000 + dc : (wg >= 72057594037927936 ? mvpn_v326_fc_q(wg, 72057594037927936, 3660000, dc, dg) : (wg >= 281474976710656 ? mvpn_v326_fc_q8(wg, 281474976710656, 3580000, dc, dg) : (wg >= 4294967296 ? mvpn_v326_fc_q16(wg, 4294967296, 3420000, dc, dg) : mvpn_v326_fc_q16(wg, 65536, 3260000, dc, dg)))))));
fn mvpn_v326_lo16(x:int) -> int =
mvpn_v326_st16(mvpn_v326_st16(mvpn_v326_st8(mvpn_v326_st4(mvpn_v326_st(mvpn_v326_st(mvpn_v326_st(x, 4611686018427387904), 2305843009213693952), 1152921504606846976), 72057594037927936), 281474976710656), 4294967296), 65536);
fn mvpn_v326_df_disp(df:int, dm:int, dc:int, dg:int) -> int =
df >= 65536 ? (df >= 4611686018427387904 ? 4190000 + dg : (df >= 2305843009213693952 ? 4180000 + dc : (df >= 1152921504606846976 ? 4170000 + dg : (df >= 72057594037927936 ? mvpn_v326_fc_q(df, 72057594037927936, 4130000, dg, dc) : (df >= 281474976710656 ? mvpn_v326_fc_q8(df, 281474976710656, 4050000, dg, dc) : (df >= 4294967296 ? mvpn_v326_fc_q16(df, 4294967296, 3890000, dg, dc) : mvpn_v326_fc_q16(df, 65536, 3730000, dg, dc))))))) : (dm < 65536 ? 0 : (dm >= 4611686018427387904 ? 4660000 + dc : (dm >= 2305843009213693952 ? 4650000 + dg : (dm >= 1152921504606846976 ? 4640000 + dc : (dm >= 72057594037927936 ? mvpn_v326_fc_q(dm, 72057594037927936, 4600000, dc, dg) : (dm >= 281474976710656 ? mvpn_v326_fc_q8(dm, 281474976710656, 4520000, dc, dg) : (dm >= 4294967296 ? mvpn_v326_fc_q16(dm, 4294967296, 4360000, dc, dg) : mvpn_v326_fc_q16(dm, 65536, 4200000, dc, dg))))))));
fn mvpn_v326_rm_disp(relay_mask:int, guard_flags:int, rtt_a:int, rtt_b:int, dc:int, dg:int) -> int =
let ra = rtt_b >= 4294967296 ? mvpn_v326_fc_q16(rtt_b, 4294967296, 4830000, dc, dg) : (rtt_a < 65536 ? 0 : mvpn_v326_fc_q16(rtt_a, 65536, 4670000, dc, dg)) in
let hi = mvpn_v326_rm_hi(relay_mask, dc, dg) in
ra > 0 ? ra : (hi > 0 ? hi : mvpn_v326_rm_lo(relay_mask, guard_flags, dc, dg));
fn mvpn_unified_migration_v326_decide(
rtt_a:int,
load_a:int,
rtt_b:int,
load_b:int,
quota_a:int,
quota_b:int,
wg_idle_s:int,
loss_pct:int,
dpd_missed:int,
dns_fails:int,
flap_count:int,
cooldown_rem_s:int,
relay_mask:int,
ctrl_flags:int,
guard_flags:int
) -> int =
let cf_v28 = mvpn_v326_hi33(ctrl_flags) in
let gf_v28 = mvpn_v326_st(mvpn_v326_hi33(guard_flags), 4294967296) in
let cf_v21 = mvpn_v326_st(mvpn_v326_st(mvpn_v326_st(mvpn_v326_st4(cf_v28, 536870912), 268435456), 134217728), 67108864) in
let cf_v15 = mvpn_v326_st(mvpn_v326_st(mvpn_v326_st4(cf_v21, 4194304), 2097152), 1048576) in
let cf_v7 = mvpn_v326_st8(cf_v15, 4096) in
let mtu_blackhole = cf_v7 >= 2048 ? 1 : 0 in
let cf_v6 = mvpn_v326_st(cf_v7, 2048) in
let quorum_lost = cf_v6 >= 1024 ? 1 : 0 in
let cf_v5 = mvpn_v326_st(cf_v6, 1024) in
let drain_b = cf_v5 >= 512 ? 1 : 0 in
let drain_a = mvpn_v326_b256(cf_v5) in
let cf_v4 = mvpn_v326_strip256(cf_v5) in
let cb_b_open = cf_v4 >= 128 ? 1 : 0 in
let cb_a_open = mvpn_v326_b64(cf_v4) in
let cf_lo = mvpn_v326_strip64(cf_v4) in
let peer_reset_ev = cf_lo >= 32 ? 1 : 0 in
let cf1 = peer_reset_ev == 1 ? cf_lo - 32 : cf_lo in
let rot_any = cf1 >= 8 ? 1 : 0 in
let cf2 = cf1 >= 16 ? cf1 - 16 : cf1 in
let cf3 = cf2 >= 8 ? cf2 - 8 : cf2 in
let quic_ok = cf3 >= 4 ? 1 : 0 in
let cf4 = quic_ok == 1 ? cf3 - 4 : cf3 in
let rekey_due = cf4 >= 2 ? 1 : 0 in
let roam_ev = rekey_due == 1 ? cf4 - 2 : cf4 in
let gf_v21 = mvpn_v326_st(mvpn_v326_st(mvpn_v326_st(mvpn_v326_st4(gf_v28, 268435456), 134217728), 67108864), 33554432) in
let gf_v15 = mvpn_v326_st(mvpn_v326_st(mvpn_v326_st4(gf_v21, 2097152), 1048576), 524288) in
let gf_v7 = mvpn_v326_st8(gf_v15, 2048) in
let sticky_lease_hold = gf_v7 >= 1024 ? 1 : 0 in
let gf_v6 = mvpn_v326_st(gf_v7, 1024) in
let probe_alert = gf_v6 >= 512 ? 1 : 0 in
let gf_v5 = mvpn_v326_st(gf_v6, 512) in
let rebalance_ev = gf_v5 >= 256 ? 1 : 0 in
let gf_v4 = rebalance_ev == 1 ? gf_v5 - 256 : gf_v5 in
let telemetry_spike = gf_v4 >= 128 ? 1 : 0 in
let multihop_degraded = mvpn_v326_b64(gf_v4) in
let gf_lo = mvpn_v326_strip64(gf_v4) in
let net_change_ev = gf_lo >= 32 ? 1 : 0 in
let gf1 = net_change_ev == 1 ? gf_lo - 32 : gf_lo in
let cache_valid_swr = gf1 >= 16 ? 1 : 0 in
let gf2 = cache_valid_swr == 1 ? gf1 - 16 : gf1 in
let sec_ok = gf2 >= 8 ? 1 : 0 in
let gf3 = sec_ok == 1 ? gf2 - 8 : gf2 in
let phys_if_valid = gf3 >= 4 ? 1 : 0 in
let gf4 = phys_if_valid == 1 ? gf3 - 4 : gf3 in
let egress_is_tun = gf4 >= 2 ? 1 : 0 in
let origin_ok = egress_is_tun == 1 ? gf4 - 2 : gf4 in
let rm_base = mvpn_v326_rm_strip_lo(mvpn_v326_rm_strip_hi(relay_mask)) in
let pick = mvpn_v326_pick(mvpn_v326_lo16(rtt_a), load_a, mvpn_v326_lo16(rtt_b), load_b, quota_a, quota_b, rm_base, drain_a, drain_b, cb_a_open, cb_b_open, flap_count) in
let dpd_s = mvpn_v326_dpd_s(mvpn_v326_lo16(dpd_missed)) in
let dns_s = mvpn_v326_dns_s(mvpn_v326_lo16(dns_fails)) in
let cd_lo = mvpn_v326_st4(mvpn_v326_st16(mvpn_v326_st16(mvpn_v326_st8(mvpn_v326_st(mvpn_v326_st(mvpn_v326_st(cooldown_rem_s, 4611686018427387904), 2305843009213693952), 1152921504606846976), 4503599627370496), 68719476736), 1048576), 65536) in
let cd_s = mvpn_v326_cd_s(cd_lo) in
let mode = mvpn_v326_transport(pick, mvpn_v326_lo16(rtt_a), mvpn_v326_lo16(rtt_b), quic_ok, loss_pct) in
let s1 = mvpn_v326_stage1(sec_ok, phys_if_valid, egress_is_tun, probe_alert, net_change_ev, origin_ok, cache_valid_swr, mvpn_v326_lo16(dns_fails), mvpn_v326_lo16(dpd_missed), dpd_s, dns_s, pick, peer_reset_ev, rot_any, rekey_due == 1 || mvpn_v326_lo16(wg_idle_s) >= 180 ? 1 : 0) in
let s2 = mvpn_v326_stage2_hi(mtu_blackhole, sticky_lease_hold, quorum_lost, drain_a == 1 || drain_b == 1 ? 1 : 0, rebalance_ev, dpd_s, cd_s, pick, mode) in
let hi = mvpn_v326_hi(cf_v21, gf_v21, pick, dpd_s, cd_s, mode) in
let hi2 = mvpn_v326_hi2(cf_v28, gf_v28, pick, dpd_s, mode) in
let gf_v58_hi = mvpn_v326_st(guard_flags, 4611686018427387904) in
let hi3 = mvpn_v326_hi3(ctrl_flags, gf_v58_hi, pick, dpd_s, mode) in
let v326_dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let v326_dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let v326_e = mvpn_v326_ext_disp(cooldown_rem_s, v326_dc, v326_dg) in
let v326_d = mvpn_v326_rm_disp(relay_mask, guard_flags, rtt_a, rtt_b, v326_dc, v326_dg) in
s1 > 0 ? s1 :
(v326_e > 0 ? v326_e :
(let v326_fc = mvpn_v326_fc_disp(flap_count, v326_dc, v326_dg) in let v326_lp = mvpn_v326_lp_disp(loss_pct, v326_dc, v326_dg) in let v326_wg = mvpn_v326_wg_disp(wg_idle_s, v326_dc, v326_dg) in let v326_df = mvpn_v326_df_disp(dns_fails, dpd_missed, v326_dc, v326_dg) in v326_fc > 0 ? v326_fc : (v326_lp > 0 ? v326_lp : (v326_wg > 0 ? v326_wg : (v326_df > 0 ? v326_df :
(v326_d > 0 ? v326_d :
(hi3 > 0 ? hi3 :
(hi2 > 0 ? hi2 :
(hi > 0 ? hi :
mvpn_v326_mid(cf_v15, gf_v15, s2, multihop_degraded, telemetry_spike, roam_ev, flap_count, cd_lo, loss_pct, quic_ok, mvpn_v326_lo16(dpd_missed), dpd_s, cd_s, pick, mode))))))))));
