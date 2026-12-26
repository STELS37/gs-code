// systemd_netdev_ini_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 systemd.netdev(5) virtual network device INI validator.
// Magic: 0x4e445631 (1313101361 "NDV1"), ABI v1, 44 deterministic self-tests.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_name_ch(c:int) -> int =
  (is_alpha(c) == 1 || is_dig(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;
fn is_key_ch(c:int) -> int = (is_alpha(c) == 1 || is_dig(c) == 1) ? 1 : 0;
fn is_ctrl(c:int) -> int =
  ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn hstep(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn sec_id(h:int) -> int =
  h == 182390104 ? 1 :
  h == 2637155 ? 2 :
  h == 2076387 ? 3 :
  h == 387420073 ? 4 : 0;

fn key_id(sec:int, h:int) -> int =
  sec == 1 ? (
    h == 2420395 ? 1 :
    h == 2338740 ? 2 :
    h == 254586237 ? 3 :
    h == 238430149 ? 4 :
    h == 480193500 ? 5 : 0
  ) : sec == 2 ? (
    h == 2363 ? 6 : 0
  ) : 0;

fn kind_ok(h:int) -> int =
  (h == 229811081 || h == 3029699 || h == 3622243 || h == 3616099 ||
   h == 288860978 || h == 428762890 || h == 95945896 || h == 115213 ||
   h == 114595 || h == 112657303 || h == 132970816) ? 1 : 0;

fn reset_val_a(s:ints, k:int) -> ints =
  w(w(w(w(s, 1034, k), 1032, 0), 1033, 0), 1035, 0);
fn reset_val_b(s:ints) -> ints =
  w(w(w(w(w(s, 1036, 1), 1037, 0), 1038, 0), 1039, 0), 1040, 0);

fn fin_sec(s:ints) -> ints =
  let sid = sec_id(r(s, 1032)) in
  sid == 0 ? w(s, 1025, 0) :
  sid == 1 ? w(w(w(s, 1027, 1), 1028, 1), 1026, 7) :
  w(w(s, 1027, sid), 1026, 7);

fn fin_val(s:ints, k:int) -> ints =
  let vok = r(s, 1036) in
  let vl = r(s, 1037) in
  let vn = r(s, 1035) in
  let th = r(s, 1032) in
  let mg = r(s, 1038) in
  let mh = r(s, 1039) in
  k == 1 ? (
    (vok == 1 && vl >= 1 && vl <= 15) ? w(s, 1029, 1) : w(s, 1025, 0)
  ) : k == 2 ? (
    (vok == 1 && kind_ok(th) == 1) ? w(s, 1030, 1) : w(s, 1025, 0)
  ) : k == 3 ? (
    (vok == 1 && vl >= 1 && vn >= 68 && vn <= 65535) ? s : w(s, 1025, 0)
  ) : k == 4 ? (
    (vok == 1 && vl == 17 && mg == 5 && mh == 2) ? s : w(s, 1025, 0)
  ) : k == 5 ? (
    (vok == 1 && vl >= 1) ? s : w(s, 1025, 0)
  ) : k == 6 ? (
    (vok == 1 && vl >= 1 && vn >= 0 && vn <= 4094) ? s : w(s, 1025, 0)
  ) : w(s, 1025, 0);

fn fin_line(s:ints, next_m:int) -> ints =
  let m = r(s, 1026) in
  let k = r(s, 1034) in
  (m == 0 || m == 1 || m == 7 || m == 6) ? w(s, 1026, next_m) :
  (m == 4 || m == 8) ? w(fin_val(s, k), 1026, next_m) :
  w(w(s, 1025, 0), 1026, next_m);

fn val_mac_ch(s:ints, c:int) -> ints =
  let mh = r(s, 1039) in
  let mg = r(s, 1038) in
  let ms = r(s, 1040) in
  let vl = r(s, 1037) in
  mh < 2 ? (
    is_hex(c) == 1 ? w(w(s, 1039, mh + 1), 1037, vl + 1) : w(s, 1036, 0)
  ) : (
    (c == 58 || c == 45) ? (
      (mg < 5 && (ms == 0 || ms == c)) ?
        w(w(w(w(s, 1040, c), 1038, mg + 1), 1039, 0), 1037, vl + 1) :
      w(s, 1036, 0)
    ) : w(s, 1036, 0)
  );

fn val_num_ch(s:ints, c:int) -> ints =
  let vl = r(s, 1037) in
  let vn = r(s, 1035) in
  (is_dig(c) == 1 && vl < 6) ?
    w(w(s, 1035, vn * 10 + (c - 48)), 1037, vl + 1) :
  w(s, 1036, 0);

fn val_char(s:ints, k:int, c:int) -> ints =
  let vl = r(s, 1037) in
  let th = r(s, 1032) in
  k == 1 ? (
    is_name_ch(c) == 1 ? w(s, 1037, vl + 1) : w(s, 1036, 0)
  ) : k == 2 ? (
    is_alpha(c) == 1 ? w(w(s, 1032, hstep(th, c)), 1037, vl + 1) : w(s, 1036, 0)
  ) : (k == 3 || k == 6) ? (
    val_num_ch(s, c)
  ) : k == 4 ? (
    val_mac_ch(s, c)
  ) : k == 5 ? (
    (c >= 32 && c <= 126) ? w(s, 1037, vl + 1) : w(s, 1036, 0)
  ) : w(s, 1036, 0);

fn on_key_eq(s:ints) -> ints =
  let sec = r(s, 1027) in
  let kid = key_id(sec, r(s, 1032)) in
  (sec == 0 || kid == 0) ? w(s, 1025, 0) :
  w(reset_val_b(reset_val_a(s, kid)), 1026, 4);

fn step_start(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 35 || c == 59) ? w(s, 1026, 1) :
  c == 91 ? w(w(w(s, 1026, 2), 1032, 0), 1033, 0) :
  is_key_ch(c) == 1 ? w(w(w(s, 1026, 3), 1032, hstep(0, c)), 1033, 1) :
  w(s, 1025, 0);

fn step_in_val(s:ints, c:int) -> ints =
  let vl = r(s, 1037) in
  let k = r(s, 1034) in
  (vl == 0 && is_ws(c) == 1) ? s :
  k == 5 ? val_char(s, 5, c) :
  is_ws(c) == 1 ? w(s, 1026, 8) :
  val_char(s, k, c);

fn step_sec(s:ints, c:int) -> ints =
  let th = r(s, 1032) in
  let tl = r(s, 1033) in
  c == 93 ? fin_sec(s) :
  is_alpha(c) == 1 ? w(w(s, 1032, hstep(th, c)), 1033, tl + 1) :
  w(s, 1025, 0);

fn step_key(s:ints, c:int) -> ints =
  let th = r(s, 1032) in
  let tl = r(s, 1033) in
  c == 61 ? on_key_eq(s) :
  is_ws(c) == 1 ? w(s, 1026, 5) :
  is_key_ch(c) == 1 ? w(w(s, 1032, hstep(th, c)), 1033, tl + 1) :
  w(s, 1025, 0);

fn step_active(s:ints, c:int) -> ints =
  let m = r(s, 1026) in
  c == 10 ? fin_line(s, 0) :
  c == 13 ? fin_line(s, 6) :
  m == 0 ? step_start(s, c) :
  m == 1 ? s :
  m == 2 ? step_sec(s, c) :
  m == 7 ? (is_ws(c) == 1 ? s : w(s, 1025, 0)) :
  m == 3 ? step_key(s, c) :
  m == 5 ? (c == 61 ? on_key_eq(s) : (is_ws(c) == 1 ? s : w(s, 1025, 0))) :
  m == 4 ? step_in_val(s, c) :
  m == 8 ? (is_ws(c) == 1 ? s : w(s, 1025, 0)) :
  w(s, 1025, 0);

fn step_byte(s:ints, i:int, dummy:int) -> ints =
  let c = r(s, i) in
  let m = r(s, 1026) in
  is_ctrl(c) == 1 ? w(s, 1025, 0) :
  m == 6 ? (
    c == 10 ? w(s, 1026, 0) : step_active(w(s, 1026, 0), c)
  ) :
  step_active(s, c);

fn init_parse_a(s:ints) -> ints =
  w(w(w(w(w(s, 1025, 1), 1026, 0), 1027, 0), 1028, 0), 1029, 0);
fn init_parse_b(s:ints) -> ints =
  w(w(w(w(s, 1030, 0), 1032, 0), 1033, 0), 1034, 0);
fn init_parse(s:ints) -> ints = init_parse_b(init_parse_a(s));

fn rec_flag(s:ints, idx:int, ok:int) -> ints =
  let slot = 7944 + idx - 1 in
  ok == 1 ? inc(w(s, slot, 1), 7937) :
  w(w(s, slot, 0), 7939, idx);

fn rec_eof(s:ints, idx:int, want:int) -> ints =
  let s1 = fin_line(s, 0) in
  let ok = (r(s1, 1025) == 1 && r(s1, 1028) == 1 && r(s1, 1029) == 1 && r(s1, 1030) == 1) ? 1 : 0 in
  rec_flag(s1, idx, ok == want ? 1 : 0);

fn chk(s:ints, idx:int, want:int) -> ints =
  let n = r(s, 1024) in
  (n == 0 || n > 256) ?
    rec_flag(s, idx, want == 0 ? 1 : 0) :
    rec_eof(iterate(step_byte, n, init_parse(s), 0), idx, want);

fn clr(s:ints) -> ints = w(s, 1024, 0);
fn pb(s:ints, c:int) -> ints =
  let p = r(s, 1024) in
  w(w(s, p, c), 1024, p + 1);
fn ap4(s:ints, a:int, b:int, c:int, d:int) -> ints = pb(pb(pb(pb(s, a), b), c), d);
fn ap8(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  ap4(ap4(s, a, b, c, d), e, f, g, h);
fn pnl(s:ints) -> ints = pb(s, 10);
fn pcrlf(s:ints) -> ints = pb(pb(s, 13), 10);

fn p_netdev(s:ints) -> ints = ap8(s, 91, 78, 101, 116, 68, 101, 118, 93);
fn p_vlan(s:ints) -> ints = pb(pb(ap4(s, 91, 86, 76, 65), 78), 93);
fn p_bond(s:ints) -> ints = pb(pb(ap4(s, 91, 66, 111, 110), 100), 93);
fn p_bridge(s:ints) -> ints = ap8(s, 91, 66, 114, 105, 100, 103, 101, 93);
fn p_name_eq(s:ints) -> ints = pb(ap4(s, 78, 97, 109, 101), 61);
fn p_kind_eq(s:ints) -> ints = pb(ap4(s, 75, 105, 110, 100), 61);
fn p_id_eq(s:ints) -> ints = pb(pb(pb(s, 73), 100), 61);
fn p_mtu_eq(s:ints) -> ints = pb(ap8(s, 77, 84, 85, 66, 121, 116, 101, 115), 61);
fn p_mac_eq(s:ints) -> ints = pb(pb(pb(ap8(s, 77, 65, 67, 65, 100, 100, 114, 101), 115), 115), 61);
fn p_desc_eq(s:ints) -> ints = ap4(ap8(s, 68, 101, 115, 99, 114, 105, 112, 116), 105, 111, 110, 61);

fn p_br0(s:ints) -> ints = pb(pb(pb(s, 98), 114), 48);
fn p_bridge_k(s:ints) -> ints = pb(pb(ap4(s, 98, 114, 105, 100), 103), 101);
fn p_bond_k(s:ints) -> ints = ap4(s, 98, 111, 110, 100);
fn p_vlan_k(s:ints) -> ints = ap4(s, 118, 108, 97, 110);
fn p_veth_k(s:ints) -> ints = ap4(s, 118, 101, 116, 104);
fn p_macvlan_k(s:ints) -> ints = ap4(pb(pb(pb(s, 109), 97), 99), 118, 108, 97, 110);
fn p_ipvlan_k(s:ints) -> ints = ap4(pb(pb(s, 105), 112), 118, 108, 97, 110);
fn p_dummy_k(s:ints) -> ints = pb(ap4(s, 100, 117, 109, 109), 121);
fn p_tun_k(s:ints) -> ints = pb(pb(pb(s, 116), 117), 110);
fn p_tap_k(s:ints) -> ints = pb(pb(pb(s, 116), 97), 112);
fn p_vxlan_k(s:ints) -> ints = pb(ap4(s, 118, 120, 108, 97), 110);
fn p_wg_k(s:ints) -> ints = pb(ap8(s, 119, 105, 114, 101, 103, 117, 97, 114), 100);

fn base_br0(s:ints) -> ints = pnl(p_bridge_k(p_kind_eq(pnl(p_br0(p_name_eq(pnl(p_netdev(clr(s)))))))));
fn base_kind(s:ints) -> ints = p_kind_eq(pnl(p_br0(p_name_eq(pnl(p_netdev(clr(s)))))));
fn base_name(s:ints) -> ints = p_name_eq(pnl(p_netdev(clr(s))));
fn base_vlan(s:ints) -> ints = p_id_eq(pnl(p_vlan(pnl(p_vlan_k(base_kind(s))))));

fn t1(s:ints) -> ints = chk(base_br0(s), 1, 1);
fn t2(s:ints) -> ints = chk(pcrlf(p_bridge_k(p_kind_eq(pcrlf(p_br0(p_name_eq(pcrlf(p_netdev(clr(s))))))))), 2, 1);
fn t3(s:ints) -> ints = chk(pnl(p_bond(pnl(p_bond_k(base_kind(s))))), 3, 1);
fn t4(s:ints) -> ints = chk(pnl(pb(pb(pb(base_vlan(s), 49), 48), 48)), 4, 1);
fn t5(s:ints) -> ints = chk(pnl(pb(base_vlan(s), 48)), 5, 1);
fn t6(s:ints) -> ints = chk(pnl(ap4(base_vlan(s), 52, 48, 57, 52)), 6, 1);
fn t7(s:ints) -> ints = chk(pnl(p_veth_k(base_kind(s))), 7, 1);
fn t8(s:ints) -> ints = chk(pnl(p_macvlan_k(base_kind(s))), 8, 1);
fn t9(s:ints) -> ints = chk(pnl(p_ipvlan_k(base_kind(s))), 9, 1);
fn t10(s:ints) -> ints = chk(pnl(p_dummy_k(base_kind(s))), 10, 1);
fn t11(s:ints) -> ints = chk(pnl(p_tun_k(base_kind(s))), 11, 1);

fn t12(s:ints) -> ints = chk(pnl(p_tap_k(base_kind(s))), 12, 1);
fn t13(s:ints) -> ints = chk(pnl(p_vxlan_k(base_kind(s))), 13, 1);
fn t14(s:ints) -> ints = chk(pnl(p_wg_k(base_kind(s))), 14, 1);
fn t15(s:ints) -> ints = chk(pnl(p_dummy_k(p_kind_eq(pnl(pb(base_name(s), 97))))), 15, 1);
fn t16(s:ints) -> ints = chk(pnl(p_dummy_k(p_kind_eq(pnl(ap8(ap8(base_name(s), 97, 98, 95, 99, 100, 45, 101, 102), 46, 103, 104, 49, 50, 51, 52, 10))))), 16, 1);
fn t17(s:ints) -> ints = chk(pnl(ap4(p_mtu_eq(base_br0(s)), 49, 53, 48, 48)), 17, 1);
fn t18(s:ints) -> ints = chk(pnl(ap4(p_mtu_eq(base_br0(s)), 57, 48, 48, 48)), 18, 1);
fn t19(s:ints) -> ints = chk(pnl(pb(ap8(ap8(p_mac_eq(base_br0(s)), 97, 97, 58, 98, 98, 58, 99, 99), 58, 100, 100, 58, 101, 101, 58, 102), 102)), 19, 1);
fn t20(s:ints) -> ints = chk(pnl(pb(ap8(ap8(p_mac_eq(base_br0(s)), 48, 50, 58, 49, 49, 58, 50, 50), 58, 51, 51, 58, 52, 52, 58, 53), 53)), 20, 1);
fn t21(s:ints) -> ints = chk(pnl(pb(ap8(ap8(p_mac_eq(base_br0(s)), 65, 65, 45, 66, 66, 45, 67, 67), 45, 68, 68, 45, 69, 69, 45, 70), 70)), 21, 1);
fn t22_hdr(s:ints) -> ints = pnl(p_netdev(pnl(pb(pnl(ap4(clr(s), 35, 32, 111, 107)), 59))));
fn t22_body(s:ints) -> ints = pnl(p_bridge_k(p_kind_eq(pnl(p_br0(p_name_eq(t22_hdr(s)))))));
fn t22(s:ints) -> ints = chk(pnl(p_bridge(pnl(ap8(ap4(p_desc_eq(t22_body(s)), 67, 111, 114, 101), 32, 66, 114, 105, 100, 103, 101, 10)))), 22, 1);

fn t23(s:ints) -> ints = chk(clr(s), 23, 0);
fn t24(s:ints) -> ints = chk(w(clr(s), 1024, 257), 24, 0);
fn t25(s:ints) -> ints = chk(pnl(pb(pb(p_id_eq(pnl(p_vlan(clr(s)))), 49), 48)), 25, 0);
fn t26(s:ints) -> ints = chk(pnl(p_bridge_k(p_kind_eq(pnl(p_netdev(clr(s)))))), 26, 0);
fn t27(s:ints) -> ints = chk(pnl(p_br0(p_name_eq(pnl(p_netdev(clr(s)))))), 27, 0);
fn t28(s:ints) -> ints = chk(pnl(pb(ap8(base_br0(s), 91, 73, 110, 115, 116, 97, 108, 108), 93)), 28, 0);
fn t29(s:ints) -> ints = chk(pnl(ap8(base_br0(s), 70, 111, 111, 61, 98, 97, 114, 10)), 29, 0);
fn t30(s:ints) -> ints = chk(pnl(pb(pb(p_id_eq(base_br0(s)), 49), 48)), 30, 0);
fn t31(s:ints) -> ints = chk(pnl(p_br0(p_name_eq(pnl(p_vlan(base_br0(s)))))), 31, 0);
fn t32(s:ints) -> ints = chk(pnl(p_dummy_k(p_kind_eq(pnl(p_netdev(pnl(p_br0(p_name_eq(clr(s))))))))), 32, 0);
fn t33(s:ints) -> ints = chk(pnl(ap8(base_kind(s), 101, 116, 104, 101, 114, 110, 101, 116)), 33, 0);

fn t34(s:ints) -> ints = chk(pnl(p_dummy_k(p_kind_eq(pnl(ap8(ap8(base_name(s), 97, 98, 99, 100, 101, 102, 103, 104), 105, 106, 107, 108, 109, 110, 111, 112))))), 34, 0);
fn t35(s:ints) -> ints = chk(pnl(p_dummy_k(p_kind_eq(pnl(base_name(s))))), 35, 0);
fn t36(s:ints) -> ints = chk(pnl(p_dummy_k(p_kind_eq(pnl(ap4(base_name(s), 98, 114, 36, 48))))), 36, 0);
fn t37(s:ints) -> ints = chk(pnl(ap8(ap8(p_mac_eq(base_br0(s)), 97, 97, 58, 98, 98, 58, 99, 99), 58, 100, 100, 58, 101, 101, 10, 10)), 37, 0);
fn t38(s:ints) -> ints = chk(pnl(pb(ap8(ap8(p_mac_eq(base_br0(s)), 122, 122, 58, 98, 98, 58, 99, 99), 58, 100, 100, 58, 101, 101, 58, 102), 102)), 38, 0);
fn t39(s:ints) -> ints = chk(pnl(pb(ap8(ap8(p_mac_eq(base_br0(s)), 97, 97, 58, 98, 98, 45, 99, 99), 58, 100, 100, 58, 101, 101, 58, 102), 102)), 39, 0);
fn t40(s:ints) -> ints = chk(pnl(ap4(base_vlan(s), 52, 48, 57, 53)), 40, 0);
fn t41(s:ints) -> ints = chk(pnl(pb(pb(pb(base_vlan(s), 97), 98), 99)), 41, 0);
fn t42(s:ints) -> ints = chk(pnl(pb(pb(p_mtu_eq(base_br0(s)), 54), 55)), 42, 0);
fn t43(s:ints) -> ints = chk(pnl(ap4(base_br0(s), 78, 97, 109, 101)), 43, 0);
fn t44(s:ints) -> ints = chk(pb(base_br0(s), 7), 44, 0);

fn run_a(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(s)))))))))));
fn run_b(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_c(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_d(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn finalize(s:ints) -> ints =
  let p = r(s, 7937) in
  let ok = p == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, ok), 7938, 44), 7940, ok), 7941, ok), 7942, 1), 7943, 1313101361);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(s, 7937, 0), 7939, 0))))));
