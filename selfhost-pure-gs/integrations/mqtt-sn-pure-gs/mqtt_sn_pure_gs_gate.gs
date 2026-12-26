// Autonomous deterministic Pure-GS zero-libc MQTT-SN v1.2 parser & security guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input packet bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : pkt_len (declared)
//   s[1003]       : hdr_len (2 or 4)
//   s[1004]       : msg_type
//   s[1005]       : qos (0,1,2,3 where 3=-1)
//   s[1006]       : topic_id_type (0=normal,1=predefined,2=short)
//   s[1007]       : topic_id
//   s[1008]       : msg_id
//   s[1009]       : duration
//   s[1010]       : ret_code
//   s[1011]       : ext_len_flag (0=1B,1=3B)
//   s[1012]       : flags
//   s[1013]       : payload_len
//   s[1014]       : scan_err (temp)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: hdr_ok (1..14), 7941: proto_ok (15..30), 7942: guard_ok (31..44)
//     7943: magic (0x4D515453 = 1297175635 "MQTS")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn be16(s:ints, off:int) -> int = (r(s, off) * 256) + r(s, off + 1);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn fill_a(s:ints, i:int, base:int) -> ints = w(s, base + i, 65 + (i % 26));
fn is_printable_ascii(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn scan_ascii_step(s:ints, i:int, base:int, err_slot:int) -> ints =
  is_printable_ascii(r(s, base + i)) == 1 ? s : w(s, err_slot, 1);

fn valid_ascii_range(s:ints, base:int, n:int) -> ints =
  iterate(scan_ascii_step, n, w(s, 1014, 0), base, 1014);

fn is_allowed_msgtype(mt:int) -> int =
  (mt >= 0 && mt <= 29 && mt != 3 && mt != 25) ? 1 : 0;

fn reset_state(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0), 1004, 0),
    1005, 0), 1006, 0), 1007, 0), 1008, 0), 1009, 0),
    1010, 0), 1011, 0), 1012, 0), 1013, 0), 1014, 0);

fn check_retcode(s:ints, rc:int) -> ints =
  (rc >= 0 && rc <= 3) ? w(s, 1010, rc) : set_err(s, 15);

fn __l_str_done(s:ints, err_code:int) -> ints =
  r(s, 1014) == 0 ? s : set_err(s, err_code);

fn check_str(s:ints, base:int, slen:int, max_len:int, err_code:int) -> ints =
  (slen < 1 || slen > max_len)
    ? set_err(s, err_code)
    : __l_str_done(valid_ascii_range(s, base, slen), err_code);

fn parse_advertise(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 3 ? set_err(s, 6) : w(w(s, 1009, be16(s, hlen + 1)), 1013, 3);

fn parse_searchgw(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 1 ? set_err(s, 6) : s;

fn parse_gwinfo(s:ints, hlen:int, plen:int) -> ints =
  plen < hlen + 1 ? set_err(s, 6) : s;

fn __l_connect_dur(s:ints, hlen:int, plen:int, dur:int) -> ints =
  (dur < 1 || dur > 36000)
    ? set_err(s, 9)
    : check_str(w(s, 1009, dur), hlen + 4, plen - (hlen + 4), 23, 10);

fn __l_connect_flags(s:ints, hlen:int, plen:int, flags:int) -> ints =
  (flags & 243) != 0
    ? set_err(s, 8)
    : __l_connect_dur(w(s, 1012, flags), hlen, plen, be16(s, hlen + 2));

fn parse_connect(s:ints, hlen:int, plen:int) -> ints =
  plen < hlen + 5
    ? set_err(s, 6)
    : (r(s, hlen + 1) != 1
        ? set_err(s, 7)
        : __l_connect_flags(s, hlen, plen, r(s, hlen)));

fn parse_connack(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 1 ? set_err(s, 6) : check_retcode(s, r(s, hlen));

fn __l_reg_tid(s:ints, hlen:int, plen:int, tid:int, mid:int) -> ints =
  check_str(w(w(s, 1007, tid), 1008, mid), hlen + 4, plen - (hlen + 4), 64, 11);

fn parse_register(s:ints, hlen:int, plen:int) -> ints =
  plen < hlen + 5
    ? set_err(s, 6)
    : __l_reg_tid(s, hlen, plen, be16(s, hlen), be16(s, hlen + 2));

fn __l_regack_mid(s:ints, hlen:int, tid:int, mid:int) -> ints =
  mid == 0
    ? set_err(s, 14)
    : check_retcode(w(w(s, 1007, tid), 1008, mid), r(s, hlen + 4));

fn parse_regack(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 5
    ? set_err(s, 6)
    : __l_regack_mid(s, hlen, be16(s, hlen), be16(s, hlen + 2));

fn __l_pub_short(s:ints, hlen:int, plen:int, qos:int, tit:int, tid:int, mid:int, b1:int, b2:int) -> ints =
  (tit == 2 && (is_printable_ascii(b1) == 0 || is_printable_ascii(b2) == 0))
    ? set_err(s, 17)
    : w(w(w(w(w(s, 1005, qos), 1006, tit), 1007, tid), 1008, mid), 1013, plen - (hlen + 5));

fn __l_pub_payload(s:ints, hlen:int, plen:int, qos:int, tit:int, tid:int, mid:int, dup:int) -> ints =
  (dup == 1 && (qos == 0 || qos == 3))
    ? set_err(s, 16)
    : (qos == 3 && (tit == 0 || mid != 0)
        ? set_err(s, 13)
        : ((qos == 1 || qos == 2) && mid == 0
            ? set_err(s, 14)
            : __l_pub_short(s, hlen, plen, qos, tit, tid, mid, r(s, hlen + 1), r(s, hlen + 2))));

fn __l_pub_flags(s:ints, hlen:int, plen:int, flags:int) -> ints =
  (flags & 12) != 0
    ? set_err(s, 8)
    : ((flags & 3) == 3
        ? set_err(s, 12)
        : __l_pub_payload(
            w(s, 1012, flags), hlen, plen,
            (flags >> 5) & 3, flags & 3,
            be16(s, hlen + 1), be16(s, hlen + 3), (flags >> 7) & 1));

fn parse_publish(s:ints, hlen:int, plen:int) -> ints =
  plen < hlen + 5 ? set_err(s, 6) : __l_pub_flags(s, hlen, plen, r(s, hlen));

fn __l_puback_mid(s:ints, hlen:int, tid:int, mid:int) -> ints =
  mid == 0
    ? set_err(s, 14)
    : check_retcode(w(w(s, 1007, tid), 1008, mid), r(s, hlen + 4));

fn parse_puback(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 5
    ? set_err(s, 6)
    : __l_puback_mid(s, hlen, be16(s, hlen), be16(s, hlen + 2));

fn __l_msgid_set(s:ints, mid:int) -> ints =
  mid == 0 ? set_err(s, 14) : w(s, 1008, mid);

fn parse_msgid_only(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 2 ? set_err(s, 6) : __l_msgid_set(s, be16(s, hlen));

fn __l_sub_short(s:ints, hlen:int, plen:int, qos:int, tit:int, mid:int, b1:int, b2:int) -> ints =
  plen != hlen + 5
    ? set_err(s, 6)
    : ((is_printable_ascii(b1) == 0 || is_printable_ascii(b2) == 0)
        ? set_err(s, 17)
        : w(w(w(w(s, 1005, qos), 1006, tit), 1008, mid), 1007, (b1 * 256) + b2));

fn __l_sub_topic(s:ints, hlen:int, plen:int, qos:int, tit:int, mid:int) -> ints =
  qos == 3
    ? set_err(s, 18)
    : (mid == 0
        ? set_err(s, 14)
        : (tit == 1
            ? (plen != hlen + 5 ? set_err(s, 6) : w(w(w(w(s, 1005, qos), 1006, tit), 1008, mid), 1007, be16(s, hlen + 3)))
            : (tit == 2
                ? __l_sub_short(s, hlen, plen, qos, tit, mid, r(s, hlen + 3), r(s, hlen + 4))
                : check_str(w(w(w(s, 1005, qos), 1006, tit), 1008, mid), hlen + 3, plen - (hlen + 3), 64, 11))));

fn __l_sub_flags(s:ints, hlen:int, plen:int, flags:int) -> ints =
  (flags & 28) != 0
    ? set_err(s, 8)
    : ((flags & 3) == 3
        ? set_err(s, 12)
        : __l_sub_topic(w(s, 1012, flags), hlen, plen, (flags >> 5) & 3, flags & 3, be16(s, hlen + 1)));

fn parse_subscribe(s:ints, hlen:int, plen:int) -> ints =
  plen < hlen + 4 ? set_err(s, 6) : __l_sub_flags(s, hlen, plen, r(s, hlen));

fn __l_suback_mid(s:ints, hlen:int, flags:int, tid:int, mid:int) -> ints =
  mid == 0
    ? set_err(s, 14)
    : check_retcode(w(w(w(s, 1012, flags), 1007, tid), 1008, mid), r(s, hlen + 5));

fn parse_suback(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen + 6
    ? set_err(s, 6)
    : __l_suback_mid(s, hlen, r(s, hlen), be16(s, hlen + 1), be16(s, hlen + 3));

fn parse_pingreq(s:ints, hlen:int, plen:int) -> ints =
  plen == hlen ? s : check_str(s, hlen, plen - hlen, 23, 10);

fn parse_pingresp(s:ints, hlen:int, plen:int) -> ints =
  plen != hlen ? set_err(s, 6) : s;

fn __l_disc_dur(s:ints, dur:int) -> ints =
  (dur < 1 || dur > 36000) ? set_err(s, 9) : w(s, 1009, dur);

fn parse_disconnect(s:ints, hlen:int, plen:int) -> ints =
  plen == hlen ? s : (plen == hlen + 2 ? __l_disc_dur(s, be16(s, hlen)) : set_err(s, 6));

fn dispatch_msg(s:ints, hlen:int, plen:int, mt:int) -> ints =
  mt == 0  ? parse_advertise(s, hlen, plen) :
  mt == 1  ? parse_searchgw(s, hlen, plen) :
  mt == 2  ? parse_gwinfo(s, hlen, plen) :
  mt == 4  ? parse_connect(s, hlen, plen) :
  mt == 5  ? parse_connack(s, hlen, plen) :
  mt == 10 ? parse_register(s, hlen, plen) :
  mt == 11 ? parse_regack(s, hlen, plen) :
  mt == 12 ? parse_publish(s, hlen, plen) :
  mt == 13 ? parse_puback(s, hlen, plen) :
  (mt == 14 || mt == 15 || mt == 16 || mt == 21) ? parse_msgid_only(s, hlen, plen) :
  mt == 18 ? parse_subscribe(s, hlen, plen) :
  mt == 19 ? parse_suback(s, hlen, plen) :
  mt == 22 ? parse_pingreq(s, hlen, plen) :
  mt == 23 ? parse_pingresp(s, hlen, plen) :
  mt == 24 ? parse_disconnect(s, hlen, plen) :
  (plen >= hlen ? s : set_err(s, 6));

fn __l_parse_mt(s:ints, hlen:int, plen:int, mt:int) -> ints =
  is_allowed_msgtype(mt) == 0 ? set_err(s, 5) : dispatch_msg(w(s, 1004, mt), hlen, plen, mt);

fn __l_parse_len(s:ints, buf_len:int, hlen:int, plen:int, ext:int) -> ints =
  plen > 1024
    ? set_err(s, 4)
    : (buf_len < plen
        ? set_err(s, 1)
        : (buf_len > plen
            ? set_err(s, 2)
            : __l_parse_mt(w(w(w(s, 1002, plen), 1003, hlen), 1011, ext), hlen, plen, r(s, hlen - 1))));

fn parse_ext_hdr(s:ints, buf_len:int, ext_len:int) -> ints =
  ext_len < 256 ? set_err(s, 3) : __l_parse_len(s, buf_len, 4, ext_len, 1);

fn __l_parse_entry(s:ints, buf_len:int) -> ints =
  buf_len < 2
    ? set_err(s, 1)
    : (r(s, 0) == 0
        ? set_err(s, 3)
        : (r(s, 0) == 1
            ? (buf_len < 4 ? set_err(s, 1) : parse_ext_hdr(s, buf_len, be16(s, 1)))
            : __l_parse_len(s, buf_len, 2, r(s, 0), 0)));

fn parse_pkt(s:ints, buf_len:int) -> ints = __l_parse_entry(reset_state(s), buf_len);

fn rec(s:ints, cid:int, pass:int) -> ints =
  w(w(w(w(s, 7943 + cid, pass),
      7938, r(s, 7938) + 1),
      7937, r(s, 7937) + pass),
      7939, (pass == 0 && r(s, 7939) == 0) ? cid : r(s, 7939));

fn __l_ok_rec(s:ints, cid:int, mt:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1001) == 0 && r(s, 1004) == mt) ? 1 : 0);

fn ok_rec(s:ints, cid:int, blen:int, mt:int) -> ints =
  __l_ok_rec(parse_pkt(s, blen), cid, mt);

fn __l_err_rec(s:ints, cid:int, code:int) -> ints =
  rec(s, cid, (r(s, 1000) == 0 && r(s, 1001) == code) ? 1 : 0);

fn err_rec(s:ints, cid:int, blen:int, code:int) -> ints =
  __l_err_rec(parse_pkt(s, blen), cid, code);

fn __l_c14(s:ints) -> ints =
  rec(s, 14, (r(s, 1000) == 1 && r(s, 1011) == 1 && r(s, 1002) == 260 && r(s, 1013) == 251) ? 1 : 0);

fn run_hdr(s:ints) -> ints =
  let c1 = ok_rec(put4(s, 0, 2, 23, 0, 0), 1, 2, 23) in
  let c2 = ok_rec(put4(c1, 0, 2, 22, 0, 0), 2, 2, 22) in
  let c3 = ok_rec(put4(c2, 0, 2, 24, 0, 0), 3, 2, 24) in
  let c4 = err_rec(put4(c3, 0, 2, 0, 0, 0), 4, 1, 1) in
  let c5 = err_rec(put4(c4, 0, 0, 23, 0, 0), 5, 2, 3) in
  let c6 = err_rec(put4(c5, 0, 1, 1, 0, 0), 6, 3, 1) in
  let c7 = err_rec(put4(c6, 0, 1, 0, 255, 23), 7, 4, 3) in
  let c8 = err_rec(put4(c7, 0, 1, 4, 1, 12), 8, 4, 4) in
  let c9 = err_rec(put4(c8, 0, 6, 22, 65, 66), 9, 4, 1) in
  let c10 = err_rec(put4(c9, 0, 2, 23, 0, 0), 10, 3, 2) in
  let c11 = err_rec(put4(c10, 0, 2, 3, 0, 0), 11, 2, 5) in
  let c12 = err_rec(put4(c11, 0, 2, 25, 0, 0), 12, 2, 5) in
  let c13 = err_rec(put4(c12, 0, 2, 30, 0, 0), 13, 2, 5) in
  __l_c14(parse_pkt(iterate(fill_a, 251, w(put8(c13, 0, 1, 1, 4, 12, 0, 0, 1, 0), 8, 0), 9), 260));

fn run_proto_1(s:ints) -> ints =
  let c15 = ok_rec(put8(s, 0, 5, 0, 1, 0, 60, 0, 0, 0), 15, 5, 0) in
  let c16 = err_rec(put4(c15, 0, 4, 0, 1, 0), 16, 4, 6) in
  let c17 = ok_rec(put4(c16, 0, 3, 1, 1, 0), 17, 3, 1) in
  let c18 = ok_rec(put4(c17, 0, 3, 2, 1, 0), 18, 3, 2) in
  let c19 = ok_rec(put8(c18, 0, 8, 4, 4, 1, 0, 60, 97, 98), 19, 8, 4) in
  let c20 = err_rec(put8(c19, 0, 8, 4, 4, 2, 0, 60, 97, 98), 20, 8, 7) in
  let c21 = err_rec(put8(c20, 0, 8, 4, 132, 1, 0, 60, 97, 98), 21, 8, 8) in
  let c22 = err_rec(put8(c21, 0, 6, 4, 4, 1, 0, 60, 0, 0), 22, 6, 6) in
  let c23 = ok_rec(put4(c22, 0, 3, 5, 0, 0), 23, 3, 5) in
  let c24 = err_rec(put4(c23, 0, 3, 5, 4, 0), 24, 3, 15) in
  let c25 = ok_rec(w(put8(c24, 0, 9, 10, 0, 0, 0, 1, 97, 98), 8, 99), 25, 9, 10) in
  let c26 = ok_rec(put8(c25, 0, 7, 11, 0, 5, 0, 1, 0, 0), 26, 7, 11) in
  let c27 = err_rec(put8(c26, 0, 7, 11, 0, 5, 0, 0, 0, 0), 27, 7, 14) in
  let c28 = ok_rec(put8(c27, 0, 7, 13, 0, 5, 0, 2, 0, 0), 28, 7, 13) in
  let c29 = ok_rec(put8(c28, 0, 8, 19, 32, 0, 5, 0, 3, 0), 29, 8, 19) in
  ok_rec(put4(c29, 0, 4, 24, 0, 30), 30, 4, 24);

fn run_guards(s:ints) -> ints =
  let c31 = ok_rec(put8(s, 0, 8, 12, 0, 0, 1, 0, 0, 65), 31, 8, 12) in
  let c32 = ok_rec(put8(c31, 0, 8, 12, 32, 0, 1, 0, 1, 65), 32, 8, 12) in
  let c33 = err_rec(put8(c32, 0, 8, 12, 32, 0, 1, 0, 0, 65), 33, 8, 14) in
  let c34 = err_rec(put8(c33, 0, 8, 12, 3, 0, 1, 0, 0, 65), 34, 8, 12) in
  let c35 = ok_rec(put8(c34, 0, 8, 12, 97, 0, 5, 0, 0, 65), 35, 8, 12) in
  let c36 = ok_rec(put8(c35, 0, 8, 12, 98, 97, 98, 0, 0, 65), 36, 8, 12) in
  let c37 = err_rec(put8(c36, 0, 8, 12, 96, 0, 1, 0, 0, 65), 37, 8, 13) in
  let c38 = err_rec(put8(c37, 0, 8, 12, 97, 0, 5, 0, 1, 65), 38, 8, 13) in
  let c39 = err_rec(put8(c38, 0, 8, 12, 128, 0, 1, 0, 0, 65), 39, 8, 16) in
  let c40 = err_rec(put8(c39, 0, 8, 12, 2, 97, 10, 0, 0, 65), 40, 8, 17) in
  let c41 = err_rec(put8(c40, 0, 8, 4, 4, 1, 0, 0, 97, 98), 41, 8, 9) in
  let c42 = err_rec(put8(c41, 0, 8, 4, 4, 1, 0, 60, 97, 13), 42, 8, 10) in
  let c43 = err_rec(put8(c42, 0, 7, 18, 96, 0, 1, 97, 98, 0), 43, 7, 18) in
  err_rec(put4(c43, 0, 4, 24, 144, 0), 44, 4, 9);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1297175635);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_guards(run_proto_1(run_hdr(s0))) in
  let s2 = iterate(group_ok_step, 14, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 16, w(s2, 7941, 1), 7958, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
