import "std/bits.gs"
// MyVPN GS v326: OPEN rb_disp [47:32] block2 [43:40] bit0 action=491 (rtt_b[40]=1099511627776 dc, block2>block1>block0, rb[47:32]>ra fc_q16 [31:16])
// Phase 3 native bitwise migration: zero mvpn_v326_st cascades, direct x86-64 & / >> bit extraction.
// Pillar 5 Zero-MD Self-Describing Semantic Layer (+0 B ELF64 parity):

enum RelayPick {
  None = 0,
  PrimaryA = 1,
  SecondaryB = 2
}

enum TransportMode {
  TcpFallback = 1,
  Quic = 2,
  DpiObfuscated = 3
}

machine MyVpnSessionFsm {
  state Disconnected, Probing, Active, Degraded, GuardKillswitch, Shutdown;
  initial Disconnected;
  terminal Shutdown;
  transition Disconnected -> Probing on Connect;
  transition Disconnected -> Shutdown on Stop;
  transition Probing -> Active on HandshakeOk;
  transition Probing -> Degraded on LossOrRtt;
  transition Probing -> GuardKillswitch on GuardTrip;
  transition Active -> Degraded on DpiOrLoss;
  transition Active -> GuardKillswitch on GuardTrip;
  transition Active -> Shutdown on Stop;
  transition Degraded -> Probing on Reprobe;
  transition Degraded -> Active on Recover;
  transition Degraded -> GuardKillswitch on GuardTrip;
  transition Degraded -> Shutdown on Stop;
  transition GuardKillswitch -> Probing on GuardClear;
  transition GuardKillswitch -> Shutdown on Stop;
}

topology MyVpnCore {
  node Ingress;
  node RelaySelect;
  node Transport;
  node Dispatch;
  edge Ingress -> RelaySelect;
  edge Ingress -> Transport;
  edge Ingress -> Dispatch;
  edge Dispatch -> Dispatch;
  forbid RelaySelect -> Dispatch;
  forbid Transport -> Dispatch;
  forbid RelaySelect -> Transport;
  forbid Transport -> RelaySelect;
  forbid Dispatch -> RelaySelect;
  forbid Dispatch -> Transport;
}

node(RelaySelect)
/// Relay selector for MyVPN v326 (pure -> 0=None, 1=PrimaryA, 2=SecondaryB). Respects relay_mask, quota<100, circuit breakers cb_a_open/cb_b_open, drain flags, and RTT+load score with +25 quota>=85 penalty and +20 flap>=2 hysteresis.
fn mvpn_v326_pick(rtt_ab:int, load_ab:int, quota_ab:int, flags:int, flap_count:int) -> int =
  let rtt_a = (rtt_ab >> 32) in
  let rtt_b = (rtt_ab << 32) >> 32 in
  let load_a = (load_ab >> 32) in
  let load_b = (load_ab << 32) >> 32 in
  let quota_a = (quota_ab >> 32) in
  let quota_b = (quota_ab << 32) >> 32 in
  let relay_mask = flags & 3 in
  let drain_a = (flags >> 2) & 1 in
  let drain_b = (flags >> 3) & 1 in
  let cb_a_open = (flags >> 4) & 1 in
  let cb_b_open = (flags >> 5) & 1 in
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
node(Transport)
/// Transport mode selector (pure -> 1=TcpFallback, 2=Quic, 3=DpiObfuscated). Chooses Quic when quic_ok==1, loss_pct<=5, and selected relay RTT<=200; DpiObfuscated when quic_ok==0 or loss_pct>=15; else TcpFallback.
fn mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
let rtt = pick == 2 ? rtt_b : rtt_a in
quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
(quic_ok == 0 || loss_pct >= 15 ? 3 : 1);
node(Dispatch)
/// Mid-priority flag/telemetry action dispatcher (pure -> encoded action+delay code). Checks cf/gf high flag bits, s2, multihop degradation, telemetry spikes, roaming/cooldown flaps, loss/QUIC fallback, and baseline relay code.
fn mvpn_v326_mid(cf:int, gf:int, s2:int, flags_m:int, flap_cd_loss:int, dpd_sc_pm:int) -> int =
  let multihop_degraded = flags_m & 1 in
  let telemetry_spike = (flags_m >> 1) & 1 in
  let roam_ev = (flags_m >> 2) & 1 in
  let quic_ok = (flags_m >> 3) & 1 in
  let flap_count = flap_cd_loss >> 32 in
  let cooldown_rem_s = (flap_cd_loss >> 16) & 65535 in
  let loss_pct = flap_cd_loss & 65535 in
  let dpd_missed = (dpd_sc_pm >> 32) & 65535 in
  let dpd_s = (dpd_sc_pm >> 16) & 255 in
  let cd_s = (dpd_sc_pm >> 8) & 255 in
  let pick = (dpd_sc_pm >> 4) & 15 in
  let mode = dpd_sc_pm & 15 in
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let dm = pick * 1000 + cd_s * 10 + 1 in
(cf & 524288) != 0 ? (350000 + dc) :
((gf & 262144) != 0 ? (360000 + dm) :
((cf & 262144) != 0 ? (330000 + dc) :
((gf & 131072) != 0 ? (340000 + dg) :
((cf & 131072) != 0 ? (310000 + dc) :
((gf & 65536) != 0 ? (320000 + dc) :
((cf & 65536) != 0 ? (290000 + dc) :
((gf & 32768) != 0 ? (300000 + dg) :
((cf & 16384) != 0 ? (250000 + dc) :
((gf & 4096) != 0 ? (240000 + dc) :
(s2 > 0 ? s2 :
((cf & 32768) != 0 ? (270000 + dm) :
((gf & 16384) != 0 ? (280000 + dg) :
((gf & 8192) != 0 ? (260000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode) :
((cf & 8192) != 0 ? (230000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode) :
(((cf & 4096) != 0 ? 1 : 0) == 1 ? (210000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + 3) :
(((gf & 2048) != 0 ? 1 : 0) == 1 ? (220000 + pick * 1000 + mode) :
(multihop_degraded == 1 ? (130000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + 3) :
(telemetry_spike == 1 ? (140000 + pick * 1000 + cd_s * 10 + 1) :
(roam_ev == 1 && (flap_count >= 3 || cooldown_rem_s > 0) ? (90000 + pick * 1000 + cd_s * 10 + 1) :
(roam_ev == 1 ? (10000 + pick * 1000 + (dpd_missed == 1 ? 4 : 1)) :
(loss_pct >= 15 || quic_ok == 0 ? (30000 + pick * 1000 + dpd_s * 10 + 3) :
(pick == 2 ? (22000 + dpd_s * 10 + mode) : (1000 + dpd_s * 10 + mode)))))))))))))))))))))));
node(Dispatch)
/// High-priority ctrl/guard bitmask dispatcher for bits 19..25 (pure -> 370000..480000+dc/dg/dm action code, or 0 if unset).
fn mvpn_v326_hi(cf:int, gf:int, pick:int, dpd_s:int, cd_s:int, mode:int) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
let dm = pick * 1000 + cd_s * 10 + 1 in
(cf & 33554432) != 0 ? (470000 + dc) :
((gf & 16777216) != 0 ? (480000 + dg) :
((cf & 16777216) != 0 ? (450000 + dc) :
((gf & 8388608) != 0 ? (460000 + dm) :
((cf & 8388608) != 0 ? (430000 + dc) :
((gf & 4194304) != 0 ? (440000 + dg) :
((cf & 4194304) != 0 ? (410000 + dc) :
((gf & 2097152) != 0 ? (420000 + dg) :
((cf & 2097152) != 0 ? (390000 + dc) :
((gf & 1048576) != 0 ? (400000 + dm) :
((cf & 1048576) != 0 ? (370000 + dc) :
((gf & 524288) != 0 ? (380000 + dg) : 0)))))))))));
node(Dispatch)
/// Extended high-priority ctrl/guard bitmask dispatcher for bits 25..32 (pure -> 490000..620000+dc/dg action code, or 0 if unset).
fn mvpn_v326_hi2(cf:int, gf:int, pick:int, dpd_s:int, mode:int) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
(cf & 4294967296) != 0 ? (610000 + dc) :
((gf & 2147483648) != 0 ? (620000 + dg) :
((cf & 2147483648) != 0 ? (590000 + dc) :
((gf & 1073741824) != 0 ? (600000 + dg) :
((cf & 1073741824) != 0 ? (570000 + dc) :
((gf & 536870912) != 0 ? (580000 + dg) :
((cf & 536870912) != 0 ? (550000 + dc) :
((gf & 268435456) != 0 ? (560000 + dg) :
((cf & 268435456) != 0 ? (530000 + dc) :
((gf & 134217728) != 0 ? (540000 + dg) :
((cf & 134217728) != 0 ? (510000 + dc) :
((gf & 67108864) != 0 ? (520000 + dg) :
((cf & 67108864) != 0 ? (490000 + dc) :
((gf & 33554432) != 0 ? (500000 + dg) : 0)))))))))))));
node(Dispatch)
/// Upper 64-bit ctrl/guard bitmask dispatcher for bits 47..62 (pure -> 630000..1220000+dc/dg action code, or 0 if unset).
fn mvpn_v326_hi3(cf:int, gf:int, pick:int, dpd_s:int, mode:int) -> int =
let dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
let dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
(cf & 4611686018427387904) != 0 ? 1210000 + dc :
((gf & 2305843009213693952) != 0 ? 1220000 + dg :
((cf & 2305843009213693952) != 0 ? 1190000 + dc :
((gf & 1152921504606846976) != 0 ? 1200000 + dg :
((cf & 1152921504606846976) != 0 ? 1170000 + dc :
((gf & 576460752303423488) != 0 ? 1180000 + dg :
((cf & 576460752303423488) != 0 ? 1150000 + dc :
((gf & 288230376151711744) != 0 ? 1160000 + dg :
((cf & 288230376151711744) != 0 ? 1130000 + dc :
((gf & 144115188075855872) != 0 ? 1140000 + dg :
((cf & 144115188075855872) != 0 ? 1110000 + dc :
((gf & 72057594037927936) != 0 ? 1120000 + dg :
((cf & 72057594037927936) != 0 ? 1090000 + dc :
((gf & 36028797018963968) != 0 ? 1100000 + dg :
((cf & 36028797018963968) != 0 ? 1070000 + dc :
((gf & 18014398509481984) != 0 ? 1080000 + dg :
((cf & 18014398509481984) != 0 ? 1050000 + dc :
((gf & 9007199254740992) != 0 ? 1060000 + dg :
((cf & 9007199254740992) != 0 ? 1030000 + dc :
((gf & 4503599627370496) != 0 ? 1040000 + dg :
((cf & 4503599627370496) != 0 ? 1010000 + dc :
((gf & 2251799813685248) != 0 ? 1020000 + dg :
((cf & 2251799813685248) != 0 ? 990000 + dc :
((gf & 1125899906842624) != 0 ? 1000000 + dg :
((cf & 1125899906842624) != 0 ? 970000 + dc :
((gf & 562949953421312) != 0 ? 980000 + dg :
((cf & 562949953421312) != 0 ? 950000 + dc :
((gf & 281474976710656) != 0 ? 960000 + dg :
((cf & 281474976710656) != 0 ? 930000 + dc :
((gf & 140737488355328) != 0 ? 940000 + dg :
((cf & 140737488355328) != 0 ? 910000 + dc :
((gf & 70368744177664) != 0 ? 920000 + dg :
((cf & 70368744177664) != 0 ? 890000 + dc :
((gf & 35184372088832) != 0 ? 900000 + dg :
((cf & 35184372088832) != 0 ? 870000 + dc :
((gf & 17592186044416) != 0 ? 880000 + dg :
((cf & 17592186044416) != 0 ? 850000 + dc :
((gf & 8796093022208) != 0 ? 860000 + dg :
((cf & 8796093022208) != 0 ? 830000 + dc :
((gf & 4398046511104) != 0 ? 840000 + dg :
((cf & 4398046511104) != 0 ? 810000 + dc :
((gf & 2199023255552) != 0 ? 820000 + dg :
((cf & 2199023255552) != 0 ? 790000 + dc :
((gf & 1099511627776) != 0 ? 800000 + dg :
((cf & 1099511627776) != 0 ? 770000 + dc :
((gf & 549755813888) != 0 ? 780000 + dg :
((cf & 549755813888) != 0 ? 750000 + dc :
((gf & 274877906944) != 0 ? 760000 + dg :
((cf & 274877906944) != 0 ? 730000 + dc :
((gf & 137438953472) != 0 ? 740000 + dg :
((cf & 137438953472) != 0 ? 710000 + dc :
((gf & 68719476736) != 0 ? 720000 + dg :
((cf & 68719476736) != 0 ? 690000 + dc :
((gf & 34359738368) != 0 ? 700000 + dg :
((cf & 34359738368) != 0 ? 670000 + dc :
((gf & 17179869184) != 0 ? 680000 + dg :
((cf & 17179869184) != 0 ? 650000 + dc :
((gf & 8589934592) != 0 ? 660000 + dg :
((cf & 8589934592) != 0 ? 630000 + dc :
((gf & 4294967296) != 0 ? 640000 + dg : 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
node(Dispatch)
/// Upper relay_mask bitmask dispatcher for bits 23..62 (pure -> 1450000..1840000+dc/dg action code, or 0 if unset).
fn mvpn_v326_rm_hi(rm:int, dc:int, dg:int) -> int =
(rm & 2305843009213693952) != 0 ? 1830000 + dc :
((rm & 4611686018427387904) != 0 ? 1840000 + dg :
((rm & 576460752303423488) != 0 ? 1810000 + dc :
((rm & 1152921504606846976) != 0 ? 1820000 + dg :
((rm & 144115188075855872) != 0 ? 1790000 + dc :
((rm & 288230376151711744) != 0 ? 1800000 + dg :
((rm & 36028797018963968) != 0 ? 1770000 + dc :
((rm & 72057594037927936) != 0 ? 1780000 + dg :
((rm & 9007199254740992) != 0 ? 1750000 + dc :
((rm & 18014398509481984) != 0 ? 1760000 + dg :
((rm & 2251799813685248) != 0 ? 1730000 + dc :
((rm & 4503599627370496) != 0 ? 1740000 + dg :
((rm & 562949953421312) != 0 ? 1710000 + dc :
((rm & 1125899906842624) != 0 ? 1720000 + dg :
((rm & 140737488355328) != 0 ? 1690000 + dc :
((rm & 281474976710656) != 0 ? 1700000 + dg :
((rm & 35184372088832) != 0 ? 1670000 + dc :
((rm & 70368744177664) != 0 ? 1680000 + dg :
((rm & 8796093022208) != 0 ? 1650000 + dc :
((rm & 17592186044416) != 0 ? 1660000 + dg :
((rm & 2199023255552) != 0 ? 1630000 + dc :
((rm & 4398046511104) != 0 ? 1640000 + dg :
((rm & 549755813888) != 0 ? 1610000 + dc :
((rm & 1099511627776) != 0 ? 1620000 + dg :
((rm & 137438953472) != 0 ? 1590000 + dc :
((rm & 274877906944) != 0 ? 1600000 + dg :
((rm & 34359738368) != 0 ? 1570000 + dc :
((rm & 68719476736) != 0 ? 1580000 + dg :
((rm & 8589934592) != 0 ? 1550000 + dc :
((rm & 17179869184) != 0 ? 1560000 + dg :
((rm & 2147483648) != 0 ? 1530000 + dc :
((rm & 4294967296) != 0 ? 1540000 + dg :
((rm & 536870912) != 0 ? 1510000 + dc :
((rm & 1073741824) != 0 ? 1520000 + dg :
((rm & 134217728) != 0 ? 1490000 + dc :
((rm & 268435456) != 0 ? 1500000 + dg :
((rm & 33554432) != 0 ? 1470000 + dc :
((rm & 67108864) != 0 ? 1480000 + dg :
((rm & 8388608) != 0 ? 1450000 + dc :
((rm & 16777216) != 0 ? 1460000 + dg : 0)))))))))))))))))))))))))))))))))))))));
node(Dispatch)
/// 4-bit nibble priority encoder helper for v326 flag dispatch (pure -> base ao + 0/10000/20000/30000 + dc/dg, or 0).
fn mvpn_v326_fc_q(x:int, b:int, ao:int, dc:int, dg:int) -> int =
let n8 = x >= (b << 3) ? x - (b << 3) : x in
n8 >= (b << 2) ? ao + 20000 + dc :
(x >= (b << 3) ? ao + 30000 + dg :
((n8 & (b << 1)) != 0 ? (n8 >= (b << 1) + b ? ao + dc : ao + 10000 + dg) :
(n8 >= b ? ao + dc : 0)));
node(Dispatch)
/// 8-bit byte priority encoder built on two mvpn_v326_fc_q halves (pure -> encoded action code or 0).
fn mvpn_v326_fc_q8(x:int, b:int, ao:int, dc:int, dg:int) -> int =
let b16 = b << 4 in
let rhi = mvpn_v326_fc_q(x, b16, ao + 40000, dc, dg) in
rhi > 0 ? rhi : mvpn_v326_fc_q(x & (b16 - 1), b, ao, dc, dg);
node(Dispatch)
/// 16-bit word priority encoder built on two mvpn_v326_fc_q8 halves (pure -> encoded action code or 0).
fn mvpn_v326_fc_q16(x:int, b:int, ao:int, dc:int, dg:int) -> int =
let b8 = b << 8 in
let rhi = mvpn_v326_fc_q8(x, b8, ao + 80000, dc, dg) in
rhi > 0 ? rhi : mvpn_v326_fc_q8(x & (b8 - 1), b, ao, dc, dg);
node(Dispatch)
/// Low extended cooldown bitfield dispatcher across bits 16..59 via fc_q/q8/q16 (pure -> 1850000..2280000+dc/dg or 0).
fn mvpn_v326_ext_lo(x:int, dc:int, dg:int) -> int =
let r10 = mvpn_v326_fc_q(x, 72057594037927936, 2250000, dc, dg) in
let r8 = mvpn_v326_fc_q8(x, 281474976710656, 2170000, dc, dg) in
let r4 = mvpn_v326_fc_q16(x, 4294967296, 2010000, dc, dg) in
let r0 = mvpn_v326_fc_q16(x, 65536, 1850000, dc, dg) in
r10 > 0 ? r10 : (r8 > 0 ? r8 : (r4 > 0 ? r4 : r0));
node(Dispatch)
/// Flap-count high-bit dispatcher for fc>=65536 (pure -> 2320000..2920000+dc/dg or 0).
fn mvpn_v326_fc_disp(fc:int, dc:int, dg:int) -> int =
fc < 65536 ? 0 :
((fc & 2305843009213693952) != 0 ? 2910000 + dc :
((fc & 4611686018427387904) != 0 ? 2920000 + dg :
let r53 = mvpn_v326_fc_q8(fc, 36028797018963968, 2690000, dc, dg) in
let r37 = mvpn_v326_fc_q16(fc, 137438953472, 2530000, dc, dg) in
let r21 = mvpn_v326_fc_q16(fc, 2097152, 2370000, dc, dg) in
let r17 = mvpn_v326_fc_q(fc, 131072, 2330000, dc, dg) in
r53 > 0 ? r53 : (r37 > 0 ? r37 : (r21 > 0 ? r21 : (r17 > 0 ? r17 : ((fc & 65536) != 0 ? 2320000 + dg : 0))))));
node(Dispatch)
/// Loss-percent high-bit dispatcher for lp>=65536 (pure -> 2790000..3250000+dc/dg or 0).
fn mvpn_v326_lp_disp(lp:int, dc:int, dg:int) -> int =
lp < 65536 ? 0 :
((lp & 4611686018427387904) != 0 ? 3250000 + dc :
((lp & 1152921504606846976) != 0 ? 3230000 + dc :
((lp & 2305843009213693952) != 0 ? 3240000 + dg :
let r56 = mvpn_v326_fc_q(lp, 72057594037927936, 3190000, dc, dg) in
let r48 = mvpn_v326_fc_q8(lp, 281474976710656, 3110000, dc, dg) in
let r32 = mvpn_v326_fc_q16(lp, 4294967296, 2950000, dc, dg) in
let r16 = mvpn_v326_fc_q16(lp, 65536, 2790000, dc, dg) in
r56 > 0 ? r56 : (r48 > 0 ? r48 : (r32 > 0 ? r32 : r16)))));
node(Dispatch)
/// Relay-mask and RTT high-bit dispatcher (pure -> 1230000..4980000+dc/dg or 0). Checks rtt_b/rtt_a first, then mvpn_v326_rm_hi and low relay_mask/guard_flags bits.
fn mvpn_v326_rm_disp(relay_mask:int, guard_flags:int, rtt_a:int, rtt_b:int, dc:int, dg:int) -> int =
let ra = rtt_b >= 4294967296 ? mvpn_v326_fc_q16(rtt_b, 4294967296, 4830000, dc, dg) : (rtt_a < 65536 ? 0 : mvpn_v326_fc_q16(rtt_a, 65536, 4670000, dc, dg)) in
let hi = mvpn_v326_rm_hi(relay_mask, dc, dg) in
ra > 0 ? ra : (hi > 0 ? hi : ((relay_mask & 2097152) != 0 ? 1430000 + dc :
((relay_mask & 4194304) != 0 ? 1440000 + dg :
((relay_mask & 524288) != 0 ? 1410000 + dc :
((relay_mask & 1048576) != 0 ? 1420000 + dg :
((relay_mask & 131072) != 0 ? 1390000 + dc :
((relay_mask & 262144) != 0 ? 1400000 + dg :
((relay_mask & 32768) != 0 ? 1370000 + dc :
((relay_mask & 65536) != 0 ? 1380000 + dg :
((relay_mask & 8192) != 0 ? 1350000 + dc :
((relay_mask & 16384) != 0 ? 1360000 + dg :
((relay_mask & 2048) != 0 ? 1330000 + dc :
((relay_mask & 4096) != 0 ? 1340000 + dg :
((relay_mask & 512) != 0 ? 1310000 + dc :
((relay_mask & 1024) != 0 ? 1320000 + dg :
((relay_mask & 128) != 0 ? 1290000 + dc :
((relay_mask & 256) != 0 ? 1300000 + dg :
((relay_mask & 32) != 0 ? 1270000 + dc :
((relay_mask & 64) != 0 ? 1280000 + dg :
((relay_mask & 8) != 0 ? 1250000 + dc :
((relay_mask & 16) != 0 ? 1260000 + dg :
((guard_flags & 4611686018427387904) != 0 ? 1230000 + dc :
((relay_mask & 4) != 0 ? 1240000 + dg : 0)))))))))))))))))))))));
node(Ingress)
/// Stage-1 critical guard evaluator (pure -> 40000..180000+action code or 0). Prioritizes killswitch (bits 2/3 unset -> 60000+), guard bit 1/9/5, DNS failure backoff, DPD/no-relay (50000+), and WireGuard idle rekey (40000+).
fn mvpn_v326_s1(guard_flags:int, ctrl_flags:int, pick_dpd_dns:int, dpd_missed:int, dns_fails:int, wg_idle_s:int) -> int =
  let pick = (pick_dpd_dns >> 16) & 255 in
  let dpd_s = (pick_dpd_dns >> 8) & 255 in
  let dns_s = pick_dpd_dns & 255 in
  ((std_bit_get(guard_flags, 3)) == 0 || (std_bit_get(guard_flags, 2)) == 0 ? (60000 + ((dpd_missed & 65535) > 0 ? dpd_s * 10 : 50)) :
  ((std_bit_get(guard_flags, 1)) == 1 ? (70000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 2) * 10 + 5) :
  ((std_bit_get(guard_flags, 9)) == 1 ? (180000 + pick * 1000 + 300) :
  ((std_bit_get(guard_flags, 5)) == 1 ? (110000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 2) * 10 + 5) :
  (((guard_flags & 1) == 0 || (dns_fails & 65535) >= 3) && (std_bit_get(guard_flags, 4)) == 1 ? (120000 + pick * 1000 + (dns_s > 0 ? dns_s : 6) * 10 + 3) :
  ((guard_flags & 1) == 0 || (dns_fails & 65535) >= 3 ? (80000 + pick * 1000 + (dns_s > 0 ? dns_s : 15) * 10 + 3) :
  (pick == 0 || (dpd_missed & 65535) >= 3 ? (50000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 30) * 10) :
  (((ctrl_flags & 24) != 0 ? 1 : 0) == 1 ? (100000 + pick * 1000 + ((std_bit_get(ctrl_flags, 5)) == 1 ? 20 : 100) + 1) :
  (((std_bit_get(ctrl_flags, 1)) == 1 || (wg_idle_s & 65535) >= 180 ? 1 : 0) == 1 ? (40000 + pick * 1000 + 101) : 0)))))))));

/// WireGuard idle-seconds high-bit dispatcher for wg_idle_s>=65536 (pure -> 3260000..3720000+dc/dg or 0).
fn mvpn_v326_wg_disp(wg_idle_s:int, v326_dc:int, v326_dg:int) -> int =
  wg_idle_s < 65536 ? 0 :
  (wg_idle_s >= 4611686018427387904 ? 3720000 + v326_dc :
  (wg_idle_s >= 2305843009213693952 ? 3710000 + v326_dg :
  (wg_idle_s >= 1152921504606846976 ? 3700000 + v326_dc :
  (wg_idle_s >= 72057594037927936 ? mvpn_v326_fc_q(wg_idle_s, 72057594037927936, 3660000, v326_dc, v326_dg) :
  (wg_idle_s >= 281474976710656 ? mvpn_v326_fc_q8(wg_idle_s, 281474976710656, 3580000, v326_dc, v326_dg) :
  (wg_idle_s >= 4294967296 ? mvpn_v326_fc_q16(wg_idle_s, 4294967296, 3420000, v326_dc, v326_dg) :
  mvpn_v326_fc_q16(wg_idle_s, 65536, 3260000, v326_dc, v326_dg)))))));

/// DNS-fails and DPD-missed high-bit dispatcher for values>=65536 (pure -> 4170000..4660000+dc/dg or 0).
fn mvpn_v326_df_disp(dns_fails:int, dpd_missed:int, v326_dc:int, v326_dg:int) -> int =
  dns_fails >= 65536 ?
    (dns_fails >= 4611686018427387904 ? 4190000 + v326_dg :
    (dns_fails >= 2305843009213693952 ? 4180000 + v326_dc :
    (dns_fails >= 1152921504606846976 ? 4170000 + v326_dg :
    (dns_fails >= 72057594037927936 ? mvpn_v326_fc_q(dns_fails, 72057594037927936, 4130000, v326_dg, v326_dc) :
    (dns_fails >= 281474976710656 ? mvpn_v326_fc_q8(dns_fails, 281474976710656, 4050000, v326_dg, v326_dc) :
    (dns_fails >= 4294967296 ? mvpn_v326_fc_q16(dns_fails, 4294967296, 3890000, v326_dg, v326_dc) :
    mvpn_v326_fc_q16(dns_fails, 65536, 3730000, v326_dg, v326_dc))))))) :
    (dpd_missed < 65536 ? 0 :
    (dpd_missed >= 4611686018427387904 ? 4660000 + v326_dc :
    (dpd_missed >= 2305843009213693952 ? 4650000 + v326_dg :
    (dpd_missed >= 1152921504606846976 ? 4640000 + v326_dc :
    (dpd_missed >= 72057594037927936 ? mvpn_v326_fc_q(dpd_missed, 72057594037927936, 4600000, v326_dc, v326_dg) :
    (dpd_missed >= 281474976710656 ? mvpn_v326_fc_q8(dpd_missed, 281474976710656, 4520000, v326_dc, v326_dg) :
    (dpd_missed >= 4294967296 ? mvpn_v326_fc_q16(dpd_missed, 4294967296, 4360000, v326_dc, v326_dg) :
    mvpn_v326_fc_q16(dpd_missed, 65536, 4200000, v326_dc, v326_dg))))))));

/// Composite stage-4 dispatcher checking flap_count, loss_pct, wg_idle_s, then dns_fails/dpd_missed (pure -> first nonzero action code or 0).
fn mvpn_v326_disp4(flap_count:int, loss_pct:int, wg_idle_s:int, dns_fails:int, dpd_missed:int, v326_dc_dg:int) -> int =
  let v326_dc = v326_dc_dg >> 32 in
  let v326_dg = (v326_dc_dg << 32) >> 32 in
  let v326_fc = mvpn_v326_fc_disp(flap_count, v326_dc, v326_dg) in
  let v326_lp = mvpn_v326_lp_disp(loss_pct, v326_dc, v326_dg) in
  let v326_wg = mvpn_v326_wg_disp(wg_idle_s, v326_dc, v326_dg) in
  let v326_df = mvpn_v326_df_disp(dns_fails, dpd_missed, v326_dc, v326_dg) in
  v326_fc > 0 ? v326_fc : (v326_lp > 0 ? v326_lp : (v326_wg > 0 ? v326_wg : v326_df));

/// Top-level MyVPN v326 decision entrypoint (pure, 15 int inputs -> action+backoff+mode code). Selects relay (mvpn_v326_pick), transport (mvpn_v326_transport), and returns highest-priority nonzero stage among s1, cooldown, disp4, rm_disp, hi3, hi2, hi, or mid.
fn mvpn_unified_migration_v326_decide(rlq_ab:int, ctrl_guard:int, net_state:int, dpd_dns:int, flap_count:int, cooldown_rem_s:int) -> int =
  let rtt_a = (rlq_ab >> 48) & 65535 in
  let rtt_b = (rlq_ab >> 32) & 65535 in
  let load_a = (rlq_ab >> 24) & 255 in
  let load_b = (rlq_ab >> 16) & 255 in
  let quota_a = (rlq_ab >> 8) & 255 in
  let quota_b = rlq_ab & 255 in
  let relay_mask = (ctrl_guard >> 56) & 255 in
  let ctrl_flags = (ctrl_guard >> 28) & 268435455 in
  let guard_flags = ctrl_guard & 268435455 in
  let wg_idle_s = net_state >> 16 in
  let loss_pct = net_state & 65535 in
  let dpd_missed = dpd_dns >> 32 in
  let dns_fails = (dpd_dns << 32) >> 32 in
  let cd_lo = cooldown_rem_s & 65535 in
  let pick = mvpn_v326_pick(((rtt_a & 65535) << 32) | (rtt_b & 65535), (load_a << 32) | (load_b & 4294967295), (quota_a << 32) | (quota_b & 4294967295), (relay_mask & 3) | (std_bit_get(ctrl_flags, 8) << 2) | (std_bit_get(ctrl_flags, 9) << 3) | (std_bit_get(ctrl_flags, 6) << 4) | (std_bit_get(ctrl_flags, 7) << 5), flap_count) in
  let dpd_s = ((dpd_missed & 65535) == 0 ? 0 : ((dpd_missed & 65535) == 1 ? 5 : ((dpd_missed & 65535) == 2 ? 15 : ((dpd_missed & 65535) == 3 ? 30 : 60)))) in
  let dns_s = ((dns_fails & 65535) == 0 ? 0 : ((dns_fails & 65535) == 1 ? 2 : ((dns_fails & 65535) == 2 ? 6 : ((dns_fails & 65535) == 3 ? 15 : ((dns_fails & 65535) == 4 ? 30 : 60))))) in
  let cd_s = (cd_lo > 60 ? 60 : (cd_lo > 0 ? cd_lo : 30)) in
  let mode = mvpn_v326_transport(pick, rtt_a & 65535, rtt_b & 65535, std_bit_get(ctrl_flags, 2), loss_pct) in
  let s1 = mvpn_v326_s1(guard_flags, ctrl_flags, (pick << 16) | (dpd_s << 8) | (dns_s & 255), dpd_missed, dns_fails, wg_idle_s) in
  let s2 = ((std_bit_get(ctrl_flags, 10)) == 1 ? (170000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10) :
  ((std_bit_get(ctrl_flags, 11)) == 1 ? (190000 + pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + 3) :
  (((ctrl_flags & 768) != 0 ? 1 : 0) == 1 ? (160000 + pick * 1000 + 50 + mode) :
  ((std_bit_get(guard_flags, 8)) == 1 ? (150000 + pick * 1000 + dpd_s * 10 + mode) :
  ((std_bit_get(guard_flags, 10)) == 1 ? (200000 + pick * 1000 + cd_s * 10 + 1) : 0))))) in
  let hi = mvpn_v326_hi(ctrl_flags, guard_flags, pick, dpd_s, cd_s, mode) in
  let hi2 = mvpn_v326_hi2(ctrl_flags, guard_flags, pick, dpd_s, mode) in
  let hi3 = mvpn_v326_hi3(ctrl_flags, guard_flags, pick, dpd_s, mode) in
  let v326_dc = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10 in
  let v326_dg = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode in
  let v326_e = ((cooldown_rem_s & 4611686018427387904) != 0 ? 2310000 + v326_dc :
  ((cooldown_rem_s & 1152921504606846976) != 0 ? 2290000 + v326_dc :
  ((cooldown_rem_s & 2305843009213693952) != 0 ? 2300000 + v326_dg :
  mvpn_v326_ext_lo(cooldown_rem_s, v326_dc, v326_dg)))) in
  let v326_d = mvpn_v326_rm_disp(relay_mask, guard_flags, rtt_a, rtt_b, v326_dc, v326_dg) in
  let v326_4 = mvpn_v326_disp4(flap_count, loss_pct, wg_idle_s, dns_fails, dpd_missed, (v326_dc << 32) | (v326_dg & 4294967295)) in
  s1 > 0 ? s1 : (v326_e > 0 ? v326_e : (v326_4 > 0 ? v326_4 : (v326_d > 0 ? v326_d : (hi3 > 0 ? hi3 : (hi2 > 0 ? hi2 : (hi > 0 ? hi :
  mvpn_v326_mid(ctrl_flags, guard_flags, s2, std_bit_get(guard_flags, 6) | (std_bit_get(guard_flags, 7) << 1) | ((ctrl_flags & 1) << 2) | (std_bit_get(ctrl_flags, 2) << 3), (flap_count << 32) | ((cd_lo & 65535) << 16) | (loss_pct & 65535), ((dpd_missed & 65535) << 32) | ((dpd_s & 255) << 16) | ((cd_s & 255) << 8) | ((pick & 15) << 4) | (mode & 15))))))));

law transport_dpi_fallback_on_quic_block {
  binds: mvpn_v326_transport;
  when: quic_ok == 0 || loss_pct >= 15;
  must: result == TransportMode::DpiObfuscated;
  forbid: result == TransportMode::Quic;
  witness: (RelayPick::PrimaryA, 40, 60, 0, 0) => TransportMode::DpiObfuscated;
  witness: (RelayPick::PrimaryA, 40, 60, 1, 15) => TransportMode::DpiObfuscated;
  witness: (RelayPick::SecondaryB, 40, 50, 1, 40) => TransportMode::DpiObfuscated;
}

law transport_quic_when_healthy {
  binds: mvpn_v326_transport;
  when: quic_ok == 1 && loss_pct <= 5 && rtt_a <= 200 && pick == RelayPick::PrimaryA;
  must: result == TransportMode::Quic;
  forbid: result == TransportMode::DpiObfuscated;
  witness: (RelayPick::PrimaryA, 35, 90, 1, 0) => TransportMode::Quic;
  witness: (RelayPick::PrimaryA, 200, 90, 1, 5) => TransportMode::Quic;
}

law pick_respects_circuit_breaker {
  binds: mvpn_v326_pick;
  when: cb_a_open == 1 && cb_b_open == 1;
  must: result == RelayPick::None;
  forbid: result == RelayPick::PrimaryA || result == RelayPick::SecondaryB;
  witness: (20, 10, 25, 10, 10, 10, 3, 0, 0, 1, 1, 0) => RelayPick::None;
  witness: (20, 10, 25, 10, 10, 10, 0, 0, 0, 1, 1, 0) => RelayPick::None;
}

law pick_respects_drain_failover {
  binds: mvpn_v326_pick;
  when: relay_mask == 3 && drain_a == 1 && drain_b == 0 && cb_b_open == 0 && quota_b < 100;
  must: result == RelayPick::SecondaryB;
  forbid: result == RelayPick::PrimaryA;
  witness: (10, 5, 80, 20, 10, 10, 3, 1, 0, 0, 0, 0) => RelayPick::SecondaryB;
  witness: (50, 30, 60, 40, 20, 50, 3, 1, 0, 0, 0, 3) => RelayPick::SecondaryB;
}

law decide_guard_killswitch_hard_stop {
  binds: mvpn_unified_migration_v326_decide;
  when: guard_flags == 0 && dpd_missed == 0;
  must: result == 60050;
  forbid: result == 0;
  witness: (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) => 60050;
  witness: (40, 10, 50, 15, 20, 20, 10, 0, 0, 0, 0, 30, 3, 4, 0) => 60050;
}
