// Standalone Pure-GS Zero-Libc RFC 2131 DHCPv4 & RFC 8415 DHCPv6 Security Guard Gate
// Subsystem: selfhost-pure-gs/integrations/dhcpv4-v6-guard-pure-gs/dhcpv4_v6_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Strict linear s:ints, zero recursion (bounded iterate only), zero libc, deterministic.
// Avoids signed i32 bit-31 shifts completely.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : DHCPv4 packet byte buffer
//   s[1024..1535] : DHCPv6 packet byte buffer
//   s[4096..4159] : State & metadata
//     4096 = err_code (0=OK, 101..114=DHCPv4 reject, 201..211=DHCPv6 reject)
//     4100..4115 = DHCPv4 parsed fields / flags
//     4120..4135 = DHCPv6 parsed fields / flags
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, v4_ok, v6_ok, sec_ok, magic=1145586484)
//   s[7944..7987] : Per-check PASS(1)/FAIL(0) flags for checks 1..44

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn w4(s:ints, o:int, a:int, b0:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b0), o + 2, c), o + 3, d);

fn w8(s:ints, o:int, a:int, b0:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w4(w4(s, o, a, b0, c, d), o + 4, e, f, g, h);

fn u16be(s:ints, o:int) -> int = (b(s, o) << 8) | b(s, o + 1);

fn z_iter(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn z512(s:ints) -> ints = iterate(z_iter, 512, s, 0);
fn z6(s:ints) -> ints = iterate(z_iter, 512, s, 1024);

fn v4_hdr(s:ints, op:int, htype:int, hlen:int, hops:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w4(w4(s, 0, op, htype, hlen, hops), 236, c0, c1, c2, c3);

// ---------------------------------------------------------------------------
// RFC 2131 DHCPv4 Validator
// State: 4100=off, 4101=done, 4102=saw_end, 4103=saw_53, 4104=msg_type,
//        4105=saw_54, 4106=saw_51
// ---------------------------------------------------------------------------
fn is_bogon_ipv4(a:int, b1:int, c:int, d:int) -> int =
  (a == 0 && b1 == 0 && c == 0 && d == 0) ? 1 :
  (a == 255 && b1 == 255 && c == 255 && d == 255) ? 1 :
  (a == 127) ? 1 :
  (a >= 224) ? 1 :
  0;

fn v4_opt_53(s:ints, off:int, olen:int) -> ints =
  r(s, 4103) != 0 ? w(w(s, 4096, 109), 4101, 1) :
  olen != 1 ? w(w(s, 4096, 110), 4101, 1) :
  let mt = b(s, off + 2) in
  (mt < 1 || mt > 8) ? w(w(s, 4096, 110), 4101, 1) :
  w(w(w(s, 4103, 1), 4104, mt), 4100, off + 2 + olen);

fn v4_opt_54(s:ints, off:int, olen:int) -> ints =
  r(s, 4105) != 0 ? w(w(s, 4096, 113), 4101, 1) :
  olen != 4 ? w(w(s, 4096, 111), 4101, 1) :
  is_bogon_ipv4(b(s, off + 2), b(s, off + 3), b(s, off + 4), b(s, off + 5)) != 0 ?
  w(w(s, 4096, 111), 4101, 1) :
  w(w(s, 4105, 1), 4100, off + 2 + olen);

fn v4_opt_51(s:ints, off:int, olen:int) -> ints =
  r(s, 4106) != 0 ? w(w(s, 4096, 114), 4101, 1) :
  olen != 4 ? w(w(s, 4096, 112), 4101, 1) :
  (b(s, off + 2) == 0 && b(s, off + 3) == 0 && b(s, off + 4) == 0 && b(s, off + 5) == 0) ?
  w(w(s, 4096, 112), 4101, 1) :
  w(w(s, 4106, 1), 4100, off + 2 + olen);

fn v4_opt_iter(s:ints, i:int, pkt_len:int) -> ints =
  r(s, 4101) != 0 ? s :
  let off = r(s, 4100) in
  off >= pkt_len ? w(s, 4101, 1) :
  let code = b(s, off) in
  code == 0 ? w(s, 4100, off + 1) :
  code == 255 ? w(w(s, 4102, 1), 4101, 1) :
  off + 2 > pkt_len ? w(w(s, 4096, 107), 4101, 1) :
  let olen = b(s, off + 1) in
  off + 2 + olen > pkt_len ? w(w(s, 4096, 107), 4101, 1) :
  code == 53 ? v4_opt_53(s, off, olen) :
  code == 54 ? v4_opt_54(s, off, olen) :
  code == 51 ? v4_opt_51(s, off, olen) :
  w(s, 4100, off + 2 + olen);

fn v4_finish(s:ints) -> ints =
  r(s, 4096) != 0 ? s :
  r(s, 4102) == 0 ? w(s, 4096, 106) :
  r(s, 4103) == 0 ? w(s, 4096, 108) :
  w(s, 4096, 0);

fn dhcpv4_validate(s:ints, pkt_len:int) -> ints =
  (pkt_len < 240 || pkt_len > 512) ? w(s, 4096, 101) :
  (b(s, 236) != 99 || b(s, 237) != 130 || b(s, 238) != 83 || b(s, 239) != 99) ? w(s, 4096, 102) :
  (b(s, 0) != 1 && b(s, 0) != 2) ? w(s, 4096, 103) :
  (b(s, 1) != 1 || b(s, 2) != 6) ? w(s, 4096, 104) :
  b(s, 3) > 16 ? w(s, 4096, 105) :
  v4_finish(iterate(v4_opt_iter, pkt_len - 239,
    w(w(w(w(w(w(w(w(s, 4096, 0), 4100, 240), 4101, 0), 4102, 0), 4103, 0), 4104, 0), 4105, 0), 4106, 0),
    pkt_len));

// ---------------------------------------------------------------------------
// RFC 8415 DHCPv6 Validator
// State: 4120=off, 4121=done, 4122=msg_type, 4123=saw_cid, 4124=saw_sid, 4125=saw_relay
// ---------------------------------------------------------------------------
fn v6_opt_iter(s:ints, i:int, end_off:int) -> ints =
  r(s, 4121) != 0 ? s :
  let off = r(s, 4120) in
  off == end_off ? w(s, 4121, 1) :
  off + 4 > end_off ? w(w(s, 4096, 205), 4121, 1) :
  let code = u16be(s, off) in
  let olen = u16be(s, off + 2) in
  off + 4 + olen > end_off ? w(w(s, 4096, 205), 4121, 1) :
  code == 1 ?
  (r(s, 4123) != 0 ? w(w(s, 4096, 209), 4121, 1) :
   (olen == 0 || olen > 128) ? w(w(s, 4096, 208), 4121, 1) :
   w(w(s, 4123, 1), 4120, off + 4 + olen)) :
  code == 2 ?
  (r(s, 4124) != 0 ? w(w(s, 4096, 210), 4121, 1) :
   (olen == 0 || olen > 128) ? w(w(s, 4096, 208), 4121, 1) :
   w(w(s, 4124, 1), 4120, off + 4 + olen)) :
  code == 9 ?
  (olen < 4 ? w(w(s, 4096, 205), 4121, 1) :
   w(w(s, 4125, 1), 4120, off + 4 + olen)) :
  w(s, 4120, off + 4 + olen);

fn v6_need_sid(mt:int) -> int =
  (mt == 2 || mt == 3 || mt == 4 || mt == 7 || mt == 10) ? 1 : 0;

fn v6_finish(s:ints) -> ints =
  let mt = r(s, 4122) in
  r(s, 4096) != 0 ? s :
  (mt == 12 || mt == 13) ?
  (r(s, 4125) == 0 ? w(s, 4096, 211) : w(s, 4096, 0)) :
  r(s, 4123) == 0 ? w(s, 4096, 206) :
  (v6_need_sid(mt) != 0 && r(s, 4124) == 0) ? w(s, 4096, 207) :
  w(s, 4096, 0);

fn dhcpv6_validate(s:ints, pkt_len:int) -> ints =
  (pkt_len < 4 || pkt_len > 512) ? w(s, 4096, 201) :
  let mt = b(s, 1024) in
  (mt < 1 || mt > 13) ? w(s, 4096, 202) :
  (mt == 12 || mt == 13) ?
  (pkt_len < 34 ? w(s, 4096, 203) :
   b(s, 1025) > 8 ? w(s, 4096, 204) :
   v6_finish(iterate(v6_opt_iter, pkt_len,
     w(w(w(w(w(w(w(s, 4096, 0), 4120, 1024 + 34), 4121, 0), 4122, mt), 4123, 0), 4124, 0), 4125, 0),
     1024 + pkt_len))) :
  v6_finish(iterate(v6_opt_iter, pkt_len,
    w(w(w(w(w(w(w(s, 4096, 0), 4120, 1024 + 4), 4121, 0), 4122, mt), 4123, 0), 4124, 0), 4125, 0),
    1024 + pkt_len));

// Option / Message Loaders
fn o4_discover(s:ints) -> ints =
  w4(s,240,53,1,1,255);
fn o4_offer(s:ints) -> ints =
  w8(w8(s,240,53,1,2,54,4,10,0,0),248,1,51,4,0,0,14,16,255);
fn o4_request(s:ints) -> ints =
  w8(w8(s,240,53,1,3,54,4,192,168,1),248,1,51,4,0,1,81,128,255);
fn o4_ack_pad(s:ints) -> ints =
  w4(w8(w8(s,240,0,0,53,1,5,0,54,4),248,10,10,10,1,51,4,0,0),256,0,60,0,255);
fn o4_decline(s:ints) -> ints =
  w4(s,240,53,1,4,255);
fn o4_nak(s:ints) -> ints =
  w(w(w8(s,240,53,1,6,54,4,172,16,0),248,1),249,255);
fn o4_release(s:ints) -> ints =
  w(w(w8(s,240,53,1,7,54,4,10,1,2),248,3),249,255);
fn o4_inform(s:ints) -> ints =
  w4(s,240,53,1,8,255);
fn o4_no_end(s:ints) -> ints =
  w(w(w(s,240,53),241,1),242,1);
fn o4_trunc_hdr(s:ints) -> ints =
  w4(s,240,53,1,1,54);
fn o4_trunc_len(s:ints) -> ints =
  w(w(w(w4(s,240,53,1,1,54),244,4),245,10),246,0);
fn o4_no_53(s:ints) -> ints =
  w(w(w(w4(s,240,54,4,10,0),244,0),245,1),246,255);
fn o4_dup_53(s:ints) -> ints =
  w(w(w(w4(s,240,53,1,1,53),244,1),245,3),246,255);
fn o4_bad_53(s:ints) -> ints =
  w4(s,240,53,1,9,255);
fn o4_srv_zero(s:ints) -> ints =
  w(w(w8(s,240,53,1,2,54,4,0,0,0),248,0),249,255);
fn o4_srv_loop(s:ints) -> ints =
  w(w(w8(s,240,53,1,2,54,4,127,0,0),248,1),249,255);
fn o4_srv_mcast(s:ints) -> ints =
  w(w(w8(s,240,53,1,2,54,4,224,0,0),248,1),249,255);
fn o4_lease_zero(s:ints) -> ints =
  w(w(w8(s,240,53,1,5,51,4,0,0,0),248,0),249,255);
fn m6_solicit(s:ints) -> ints =
  w(w(w8(w8(s,1024,1,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5),1041,6);
fn m6_advertise(s:ints) -> ints =
  w8(w8(w8(w8(s,1024,2,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5,6,0,2,0,10,0,1),1048,0,1,1,2,3,4,5,6);
fn m6_request(s:ints) -> ints =
  w8(w8(w8(w8(s,1024,3,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5,6,0,2,0,10,0,1),1048,0,1,1,2,3,4,5,6);
fn m6_reply(s:ints) -> ints =
  w8(w8(w8(w8(s,1024,7,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5,6,0,2,0,10,0,1),1048,0,1,1,2,3,4,5,6);
fn m6_release(s:ints) -> ints =
  w(w(w8(w8(s,1024,8,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5),1041,6);
fn m6_relay_0(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(s,1024,12,0,0,0,0,0,0,0),1032,0,0,0,0,0,0,0,0),1040,0,0,0,0,0,0,0,0),1048,0,0,0,0,0,0,0,0),1056,0,0,0,9,0,4,1,170),1064,187),1065,204);
fn m6_relay_8(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(s,1024,13,8,0,0,0,0,0,0),1032,0,0,0,0,0,0,0,0),1040,0,0,0,0,0,0,0,0),1048,0,0,0,0,0,0,0,0),1056,0,0,0,9,0,4,1,170),1064,187),1065,204);
fn m6_trunc3(s:ints) -> ints =
  w(w(w(s,1024,1),1025,17),1026,34);
fn m6_type0(s:ints) -> ints =
  w(w(w8(w8(s,1024,0,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5),1041,6);
fn m6_type14(s:ints) -> ints =
  w(w(w8(w8(s,1024,14,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5),1041,6);
fn m6_rtrunc33(s:ints) -> ints =
  w(w8(w8(w8(w8(s,1024,12,0,0,0,0,0,0,0),1032,0,0,0,0,0,0,0,0),1040,0,0,0,0,0,0,0,0),1048,0,0,0,0,0,0,0,0),1056,0);
fn m6_rhop9(s:ints) -> ints =
  w(w(w8(w8(w8(w8(w8(s,1024,12,9,0,0,0,0,0,0),1032,0,0,0,0,0,0,0,0),1040,0,0,0,0,0,0,0,0),1048,0,0,0,0,0,0,0,0),1056,0,0,0,9,0,4,1,170),1064,187),1065,204);
fn m6_otrunc2(s:ints) -> ints =
  w(w(w4(s,1024,1,17,34,51),1028,0),1029,1);
fn m6_oover(s:ints) -> ints =
  w(w(w8(s,1024,1,17,34,51,0,1,0,20),1032,1),1033,2);
fn m6_no_cid(s:ints) -> ints =
  w(w(w8(w8(s,1024,1,17,34,51,0,2,0,10),1032,0,1,0,1,1,2,3,4),1040,5),1041,6);
fn m6_no_sid(s:ints) -> ints =
  w(w(w8(w8(s,1024,7,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5),1041,6);
fn m6_cid_empty(s:ints) -> ints =
  w8(s,1024,1,17,34,51,0,1,0,0);
fn m6_cid_129(s:ints) -> ints =
  w(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(w8(s,1024,1,17,34,51,0,1,0,129),1032,0,0,0,0,0,0,0,0),1040,0,0,0,0,0,0,0,0),1048,0,0,0,0,0,0,0,0),1056,0,0,0,0,0,0,0,0),1064,0,0,0,0,0,0,0,0),1072,0,0,0,0,0,0,0,0),1080,0,0,0,0,0,0,0,0),1088,0,0,0,0,0,0,0,0),1096,0,0,0,0,0,0,0,0),1104,0,0,0,0,0,0,0,0),1112,0,0,0,0,0,0,0,0),1120,0,0,0,0,0,0,0,0),1128,0,0,0,0,0,0,0,0),1136,0,0,0,0,0,0,0,0),1144,0,0,0,0,0,0,0,0),1152,0,0,0,0,0,0,0,0),1160,0);
fn m6_dup_cid(s:ints) -> ints =
  w8(w8(w8(w8(s,1024,1,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5,6,0,1,0,10,0,1),1048,0,1,1,2,3,4,5,6);
fn m6_dup_sid(s:ints) -> ints =
  w(w(w4(w8(w8(w8(w8(w8(s,1024,7,17,34,51,0,1,0,10),1032,0,1,0,1,1,2,3,4),1040,5,6,0,2,0,10,0,1),1048,0,1,1,2,3,4,5,6),1056,0,2,0,10,0,1,0,1),1064,1,2,3,4),1068,5),1069,6);


// Check Recording
fn rec(s:ints, idx:int, ok:int) -> ints =
  w(w(w(s, 7943 + idx, ok), 7937, r(s, 7937) + ok), 7939, ok == 0 ? idx : r(s, 7939));

fn chk(s:ints, idx:int, want:int) -> ints =
  rec(s, idx, r(s, 4096) == want ? 1 : 0);

fn run_v4_pos(s:ints) -> ints =
  chk(dhcpv4_validate(o4_inform(v4_hdr(z512(s), 1, 1, 6, 0, 99, 130, 83, 99)), 244), 8, 0);

fn run_v4_p1(s:ints) -> ints =
  chk(dhcpv4_validate(o4_ack_pad(v4_hdr(z512(
  chk(dhcpv4_validate(o4_request(v4_hdr(z512(
  chk(dhcpv4_validate(o4_offer(v4_hdr(z512(
  chk(dhcpv4_validate(o4_discover(v4_hdr(z512(s), 1, 1, 6, 0, 99, 130, 83, 99)), 244), 1, 0)),
    2,1,6,0,99,130,83,99)), 256), 2, 0)),
    1,1,6,0,99,130,83,99)), 256), 3, 0)),
    2,1,6,16,99,130,83,99)), 260), 4, 0);

fn run_v4_p2(s:ints) -> ints =
  chk(dhcpv4_validate(o4_inform(v4_hdr(z512(
  chk(dhcpv4_validate(o4_release(v4_hdr(z512(
  chk(dhcpv4_validate(o4_nak(v4_hdr(z512(
  chk(dhcpv4_validate(o4_decline(v4_hdr(z512(s), 1, 1, 6, 0, 99, 130, 83, 99)), 244), 5, 0)),
    2,1,6,0,99,130,83,99)), 250), 6, 0)),
    1,1,6,0,99,130,83,99)), 250), 7, 0)),
    1,1,6,0,99,130,83,99)), 244), 8, 0);

fn run_v4_n1(s:ints) -> ints =
  chk(dhcpv4_validate(o4_no_end(v4_hdr(z512(
  chk(dhcpv4_validate(o4_discover(v4_hdr(z512(
  chk(dhcpv4_validate(o4_discover(v4_hdr(z512(
  chk(dhcpv4_validate(o4_discover(v4_hdr(z512(
  chk(dhcpv4_validate(o4_discover(v4_hdr(z512(
  chk(dhcpv4_validate(o4_discover(v4_hdr(z512(
  chk(dhcpv4_validate(v4_hdr(z512(s), 1, 1, 6, 0, 99, 130, 83, 99), 239), 9, 101)),
    1,1,6,0,99,130,83,100)), 244), 10, 102)),
    3,1,6,0,99,130,83,99)), 244), 11, 103)),
    1,6,6,0,99,130,83,99)), 244), 12, 104)),
    1,1,4,0,99,130,83,99)), 244), 13, 104)),
    1,1,6,17,99,130,83,99)), 244), 14, 105)),
    1,1,6,0,99,130,83,99)), 243), 15, 106);

fn run_v4_n2(s:ints) -> ints =
  chk(dhcpv4_validate(o4_lease_zero(v4_hdr(z512(
  chk(dhcpv4_validate(o4_srv_mcast(v4_hdr(z512(
  chk(dhcpv4_validate(o4_srv_loop(v4_hdr(z512(
  chk(dhcpv4_validate(o4_srv_zero(v4_hdr(z512(
  chk(dhcpv4_validate(o4_bad_53(v4_hdr(z512(
  chk(dhcpv4_validate(o4_dup_53(v4_hdr(z512(
  chk(dhcpv4_validate(o4_no_53(v4_hdr(z512(
  chk(dhcpv4_validate(o4_trunc_len(v4_hdr(z512(
  chk(dhcpv4_validate(o4_trunc_hdr(v4_hdr(z512(s), 1, 1, 6, 0, 99, 130, 83, 99)), 244), 16, 107)),
    1,1,6,0,99,130,83,99)), 247), 17, 107)),
    1,1,6,0,99,130,83,99)), 247), 18, 108)),
    1,1,6,0,99,130,83,99)), 247), 19, 109)),
    1,1,6,0,99,130,83,99)), 244), 20, 110)),
    2,1,6,0,99,130,83,99)), 250), 21, 111)),
    2,1,6,0,99,130,83,99)), 250), 22, 111)),
    2,1,6,0,99,130,83,99)), 250), 23, 111)),
    2,1,6,0,99,130,83,99)), 250), 24, 112);

fn run_v6_p(s:ints) -> ints =
  chk(dhcpv6_validate(m6_relay_8(z6(
  chk(dhcpv6_validate(m6_relay_0(z6(
  chk(dhcpv6_validate(m6_release(z6(
  chk(dhcpv6_validate(m6_reply(z6(
  chk(dhcpv6_validate(m6_request(z6(
  chk(dhcpv6_validate(m6_advertise(z6(
  chk(dhcpv6_validate(m6_solicit(z6(s)), 18), 25, 0))),
    32), 26, 0))),
    32), 27, 0))),
    32), 28, 0))),
    18), 29, 0))),
    42), 30, 0))),
    42), 31, 0);

fn run_v6_n1(s:ints) -> ints =
  chk(dhcpv6_validate(m6_oover(z6(
  chk(dhcpv6_validate(m6_otrunc2(z6(
  chk(dhcpv6_validate(m6_rhop9(z6(
  chk(dhcpv6_validate(m6_rtrunc33(z6(
  chk(dhcpv6_validate(m6_type14(z6(
  chk(dhcpv6_validate(m6_type0(z6(
  chk(dhcpv6_validate(m6_trunc3(z6(s)), 3), 32, 201))),
    18), 33, 202))),
    18), 34, 202))),
    33), 35, 203))),
    42), 36, 204))),
    6), 37, 205))),
    10), 38, 205);

fn run_v6_n2(s:ints) -> ints =
  chk(dhcpv6_validate(m6_dup_sid(z6(
  chk(dhcpv6_validate(m6_dup_cid(z6(
  chk(dhcpv6_validate(m6_cid_129(z6(
  chk(dhcpv6_validate(m6_cid_empty(z6(
  chk(dhcpv6_validate(m6_no_sid(z6(
  chk(dhcpv6_validate(m6_no_cid(z6(s)), 18), 39, 206))),
    18), 40, 207))),
    8), 41, 208))),
    137), 42, 208))),
    32), 43, 209))),
    46), 44, 210);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(w(s,
    7936, ok),
    7938, 44),
    7940, ok),
    7941, ok),
    7942, ok),
    7943, 1145586484),
    4096, ok == 1 ? 0 : r(s, 7939));

fn main(s:ints) -> ints =
  finalize(run_v6_n2(run_v6_n1(run_v6_p(run_v4_n2(run_v4_n1(run_v4_p2(run_v4_p1(w(w(s, 7937, 0), 7939, 0)))))))));
