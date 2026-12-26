// Autonomous deterministic Pure-GS zero-libc RFC 1350/2347 TFTP & RFC 6762/6763 mDNS/DNS-SD guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input packet bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : opcode / qr
//   s[1003]       : blknum / qdcount
//   s[1004]       : blksize / ancount
//   s[1005]       : qu_or_flush (0/1)
//   s[1006]       : local_ok (0/1)
//   s[1007..1015] : scratch slots (scan pos, err flags, len, jumps, cur, etc.)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: tftp_ok (1..22), 7941: mdns_ok (23..36), 7942: dnssd_ok (37..44)
//     7943: magic (0x4D445446 = 1296323654 "MDTF")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn be16(s:ints, off:int) -> int = (r(s, off) * 256) + r(s, off + 1);
fn lc(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn is_printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === TFTP (RFC 1350 / RFC 2347) ===
// Scratch: 1007=pos, 1008=found_nul, 1009=ctrl_err, 1010=trav_err, 1011=val_acc, 1012=opt_err

fn tftp_find_nul_step(s:ints, i:int, start:int, limit:int) -> ints =
  r(s, 1008) == 1
    ? s
    : ((start + i) >= limit
        ? s
        : (r(s, start + i) == 0
            ? w(w(s, 1007, start + i), 1008, 1)
            : (is_printable(r(s, start + i)) == 0 ? w(s, 1009, 1) : s)));

fn tftp_scan_nul(s:ints, start:int, limit:int, max_n:int) -> ints =
  iterate(tftp_find_nul_step, max_n, w(w(s, 1008, 0), 1009, 0), start, limit);

fn check_trav_step(s:ints, i:int, start:int, fend:int) -> ints =
  (start + i + 1) >= fend
    ? s
    : ((r(s, start + i) == 46 && r(s, start + i + 1) == 46)
        ? w(s, 1010, 1)
        : s);

fn check_filename(s:ints, start:int, fend:int) -> ints =
  (fend <= start || (fend - start) > 128)
    ? set_err(s, 2)
    : ((r(s, start) == 47 || r(s, start) == 92)
        ? set_err(s, 3)
        : (r(s, 1009) == 1
            ? set_err(s, 4)
            : (r(iterate(check_trav_step, fend - start, w(s, 1010, 0), start, fend), 1010) == 1
                ? set_err(s, 3)
                : s)));

fn __l_tftp_mode_check(s:ints, mstart:int, mend:int) -> ints =
  ((mend - mstart) == 5 &&
    lc(r(s, mstart)) == 111 && lc(r(s, mstart + 1)) == 99 &&
    lc(r(s, mstart + 2)) == 116 && lc(r(s, mstart + 3)) == 101 &&
    lc(r(s, mstart + 4)) == 116)
  || ((mend - mstart) == 8 &&
    lc(r(s, mstart)) == 110 && lc(r(s, mstart + 1)) == 101 &&
    lc(r(s, mstart + 2)) == 116 && lc(r(s, mstart + 3)) == 97 &&
    lc(r(s, mstart + 4)) == 115 && lc(r(s, mstart + 5)) == 99 &&
    lc(r(s, mstart + 6)) == 105 && lc(r(s, mstart + 7)) == 105)
    ? s
    : set_err(s, 5);

fn parse_uint_step(s:ints, i:int, start:int, vlen:int) -> ints =
  i >= vlen
    ? s
    : (is_digit(r(s, start + i)) == 0
        ? w(s, 1012, 1)
        : (r(s, 1011) > 100000
            ? w(s, 1012, 1)
            : w(s, 1011, (r(s, 1011) * 10) + (r(s, start + i) - 48))));

fn __l_tftp_blksize_done(s:ints) -> ints =
  (r(s, 1012) == 1 || r(s, 1011) < 8 || r(s, 1011) > 65464)
    ? set_err(s, 6)
    : w(s, 1004, r(s, 1011));

fn check_blksize_val(s:ints, vstart:int, vend:int) -> ints =
  (vend <= vstart || (vend - vstart) > 5)
    ? set_err(s, 6)
    : __l_tftp_blksize_done(
        iterate(parse_uint_step, vend - vstart, w(w(s, 1011, 0), 1012, 0), vstart, vend - vstart));

fn is_blksize_key(s:ints, ks:int, ke:int) -> int =
  ((ke - ks) == 7 &&
    lc(r(s, ks)) == 98 && lc(r(s, ks + 1)) == 108 &&
    lc(r(s, ks + 2)) == 107 && lc(r(s, ks + 3)) == 115 &&
    lc(r(s, ks + 4)) == 105 && lc(r(s, ks + 5)) == 122 &&
    lc(r(s, ks + 6)) == 101) ? 1 : 0;

fn __l_tftp_opt_val(s:ints, ks:int, ke:int, vs:int, blen:int) -> ints =
  r(s, 1008) == 0
    ? set_err(s, 1)
    : (is_blksize_key(s, ks, ke) == 1
        ? check_blksize_val(s, vs, r(s, 1007))
        : s);

fn __l_tftp_opt_after_key(s:ints, ks:int, blen:int) -> ints =
  r(s, 1008) == 0
    ? set_err(s, 1)
    : __l_tftp_opt_val(
        tftp_scan_nul(s, r(s, 1007) + 1, blen, 16),
        ks, r(s, 1007), r(s, 1007) + 1, blen);

fn parse_one_opt(s:ints, ks:int, blen:int) -> ints =
  ks >= blen ? s : __l_tftp_opt_after_key(tftp_scan_nul(s, ks, blen, 16), ks, blen);

fn __l_tftp_rrq_opts(s:ints, mstart:int, blen:int) -> ints =
  r(s, 1008) == 0
    ? set_err(s, 1)
    : (r(s, 1009) == 1
        ? set_err(s, 4)
        : __l_tftp_after_mode(__l_tftp_mode_check(s, mstart, r(s, 1007)), r(s, 1007) + 1, blen));

fn __l_tftp_after_mode(s:ints, opt_start:int, blen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (opt_start < blen ? parse_one_opt(s, opt_start, blen) : s);

fn __l_tftp_after_fn(s:ints, blen:int) -> ints =
  r(s, 1008) == 0
    ? set_err(s, 1)
    : __l_tftp_after_fn2(check_filename(s, 2, r(s, 1007)), r(s, 1007) + 1, blen);

fn __l_tftp_after_fn2(s:ints, mstart:int, blen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : __l_tftp_rrq_opts(tftp_scan_nul(s, mstart, blen, 16), mstart, blen);

fn parse_tftp_rq(s:ints, blen:int) -> ints =
  blen < 6 ? set_err(s, 1) : __l_tftp_after_fn(tftp_scan_nul(s, 2, blen, 130), blen);

fn __l_tftp_data(s:ints, blen:int, blk:int) -> ints =
  blk == 0 ? set_err(s, 7) : w(s, 1003, blk);

fn parse_tftp_data(s:ints, blen:int) -> ints =
  (blen < 4 || blen > 516) ? set_err(s, 8) : __l_tftp_data(s, blen, be16(s, 2));

fn parse_tftp_ack(s:ints, blen:int) -> ints =
  blen != 4 ? set_err(s, 8) : w(s, 1003, be16(s, 2));

fn __l_tftp_err_msg(s:ints, code:int) -> ints =
  (r(s, 1008) == 0)
    ? set_err(s, 1)
    : (r(s, 1009) == 1 ? set_err(s, 4) : w(s, 1003, code));

fn parse_tftp_error(s:ints, blen:int) -> ints =
  (blen < 5)
    ? set_err(s, 1)
    : (be16(s, 2) > 7
        ? set_err(s, 9)
        : __l_tftp_err_msg(tftp_scan_nul(s, 4, blen, 128), be16(s, 2)));

fn parse_tftp_oack(s:ints, blen:int) -> ints =
  blen < 4 ? set_err(s, 1) : parse_one_opt(s, 2, blen);

fn __l_tftp_disp(s:ints, blen:int, op:int) -> ints =
  (op < 1 || op > 6)
    ? set_err(s, 10)
    : ((op == 1 || op == 2)
        ? parse_tftp_rq(w(s, 1002, op), blen)
        : (op == 3
            ? parse_tftp_data(w(s, 1002, op), blen)
            : (op == 4
                ? parse_tftp_ack(w(s, 1002, op), blen)
                : (op == 5
                    ? parse_tftp_error(w(s, 1002, op), blen)
                    : parse_tftp_oack(w(s, 1002, op), blen)))));

fn parse_tftp(s:ints, blen:int) -> ints =
  __l_tftp_entry(reset_st(s), blen);

fn __l_tftp_entry(s:ints, blen:int) -> ints =
  blen < 2 ? set_err(s, 1) : __l_tftp_disp(s, blen, be16(s, 0));

// === mDNS / DNS-SD (RFC 6762 / RFC 6763) ===
// Scratch: 1007=pos, 1008=total_len, 1009=done, 1010=jumps, 1011=last_start, 1012=last_len, 1013=ret_pos

fn mdns_label_ascii_step(s:ints, i:int, start:int) -> ints =
  is_printable(r(s, start + i)) == 0 ? w(s, 1014, 1) : s;

fn mdns_step(s:ints, _i:int, blen:int) -> ints =
  (r(s, 1009) == 1 || r(s, 1000) == 0)
    ? s
    : __l_mdns_step_pos(s, blen, r(s, 1007));

fn __l_mdns_step_pos(s:ints, blen:int, pos:int) -> ints =
  pos >= blen
    ? set_err(s, 20)
    : __l_mdns_step_len(s, blen, pos, r(s, pos));

fn __l_mdns_step_len(s:ints, blen:int, pos:int, ll:int) -> ints =
  ll == 0
    ? w(w(s, 1009, 1), 1013, r(s, 1010) == 0 ? (pos + 1) : r(s, 1013))
    : ((ll & 192) == 192
        ? __l_mdns_ptr(s, blen, pos, ll)
        : ((ll & 192) != 0
            ? set_err(s, 21)
            : __l_mdns_normal(s, blen, pos, ll)));

fn __l_mdns_ptr(s:ints, blen:int, pos:int, hi:int) -> ints =
  (pos + 1) >= blen
    ? set_err(s, 20)
    : __l_mdns_ptr_tgt(s, blen, pos, ((hi & 63) * 256) + r(s, pos + 1));

fn __l_mdns_ptr_tgt(s:ints, blen:int, pos:int, tgt:int) -> ints =
  (tgt >= pos || tgt >= blen || r(s, 1010) >= 4)
    ? set_err(s, 22)
    : w(w(w(s,
        1013, r(s, 1010) == 0 ? (pos + 2) : r(s, 1013)),
        1010, r(s, 1010) + 1),
        1007, tgt);

fn __l_mdns_normal(s:ints, blen:int, pos:int, ll:int) -> ints =
  (ll > 63 || (pos + 1 + ll) > blen || (r(s, 1008) + ll + 1) > 253)
    ? set_err(s, 21)
    : __l_mdns_normal_check(
        iterate(mdns_label_ascii_step, ll, w(s, 1014, 0), pos + 1),
        pos, ll);

fn __l_mdns_normal_check(s:ints, pos:int, ll:int) -> ints =
  r(s, 1014) == 1
    ? set_err(s, 23)
    : w(w(w(w(s,
        1011, pos + 1),
        1012, ll),
        1008, r(s, 1008) + ll + 1),
        1007, pos + 1 + ll);

fn is_local_suffix(s:ints, lstart:int, llen:int) -> int =
  (llen == 5 &&
    lc(r(s, lstart)) == 108 && lc(r(s, lstart + 1)) == 111 &&
    lc(r(s, lstart + 2)) == 99 && lc(r(s, lstart + 3)) == 97 &&
    lc(r(s, lstart + 4)) == 108) ? 1 : 0;

fn __l_mdns_after_name(s:ints, blen:int, rpos:int, qd:int, an:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (r(s, 1009) == 0
        ? set_err(s, 22)
        : (is_local_suffix(s, r(s, 1011), r(s, 1012)) == 0
            ? set_err(s, 24)
            : ((rpos + 4) > blen
                ? set_err(s, 20)
                : w(w(s, 1006, 1), 1005, (r(s, rpos + 2) & 128) != 0 ? 1 : 0))));

fn __l_mdns_after_name0(s:ints, blen:int, qd:int, an:int) -> ints =
  __l_mdns_after_name(s, blen, r(s, 1013), qd, an);

fn __l_mdns_hdr(s:ints, blen:int, qr:int, qd:int, an:int) -> ints =
  (qd > 8 || an > 8 || (qd + an) > 16 || (qd == 0 && an == 0))
    ? set_err(s, 25)
    : __l_mdns_after_name0(
        iterate(mdns_step, 16, w(w(w(w(s, 1002, qr), 1003, qd), 1004, an), 1007, 12), blen),
        blen, qd, an);

fn __l_mdns_entry(s:ints, blen:int) -> ints =
  blen < 12
    ? set_err(s, 20)
    : __l_mdns_hdr(s, blen, (r(s, 2) & 128) != 0 ? 1 : 0, be16(s, 4), be16(s, 6));

fn parse_mdns(s:ints, blen:int) -> ints = __l_mdns_entry(reset_st(s), blen);

// DNS-SD TXT validator: sequence of [len][len bytes] printable ASCII
fn txt_step(s:ints, _i:int, blen:int) -> ints =
  (r(s, 1009) == 1 || r(s, 1000) == 0)
    ? s
    : __l_txt_at(s, blen, r(s, 1007));

fn __l_txt_at(s:ints, blen:int, pos:int) -> ints =
  pos == blen
    ? w(s, 1009, 1)
    : __l_txt_len(s, blen, pos, r(s, pos));

fn __l_txt_len(s:ints, blen:int, pos:int, ll:int) -> ints =
  (ll == 0 || (pos + 1 + ll) > blen)
    ? set_err(s, 30)
    : __l_txt_check(iterate(mdns_label_ascii_step, ll, w(s, 1014, 0), pos + 1), pos, ll);

fn __l_txt_check(s:ints, pos:int, ll:int) -> ints =
  r(s, 1014) == 1 ? set_err(s, 31) : w(s, 1007, pos + 1 + ll);

fn __l_txt_entry(s:ints, blen:int) -> ints =
  blen < 1
    ? set_err(s, 30)
    : __l_txt_done(iterate(txt_step, 16, w(s, 1007, 0), blen));

fn __l_txt_done(s:ints) -> ints =
  (r(s, 1000) == 1 && r(s, 1009) == 1) ? s : (r(s, 1000) == 0 ? s : set_err(s, 30));

fn parse_txt(s:ints, blen:int) -> ints = __l_txt_entry(reset_st(s), blen);

// Recording helpers
fn rec(s:ints, cid:int, pass:int) -> ints =
  w(w(w(w(s, 7943 + cid, pass),
      7938, r(s, 7938) + 1),
      7937, r(s, 7937) + pass),
      7939, (pass == 0 && r(s, 7939) == 0) ? cid : r(s, 7939));

fn t_ok(s:ints, cid:int, blen:int, op:int) -> ints =
  __l_tok(parse_tftp(s, blen), cid, op);
fn __l_tok(s:ints, cid:int, op:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1001) == 0 && r(s, 1002) == op) ? 1 : 0);

fn t_err(s:ints, cid:int, blen:int, code:int) -> ints =
  __l_terr(parse_tftp(s, blen), cid, code);
fn __l_terr(s:ints, cid:int, code:int) -> ints =
  rec(s, cid, (r(s, 1000) == 0 && r(s, 1001) == code) ? 1 : 0);

fn m_ok(s:ints, cid:int, blen:int, qu:int) -> ints =
  __l_mok(parse_mdns(s, blen), cid, qu);
fn __l_mok(s:ints, cid:int, qu:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1006) == 1 && r(s, 1005) == qu) ? 1 : 0);

fn m_err(s:ints, cid:int, blen:int, code:int) -> ints =
  __l_merr(parse_mdns(s, blen), cid, code);
fn __l_merr(s:ints, cid:int, code:int) -> ints =
  rec(s, cid, (r(s, 1000) == 0 && r(s, 1001) == code) ? 1 : 0);

fn x_ok(s:ints, cid:int, blen:int) -> ints =
  __l_xok(parse_txt(s, blen), cid);
fn __l_xok(s:ints, cid:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1001) == 0) ? 1 : 0);

fn x_err(s:ints, cid:int, blen:int, code:int) -> ints =
  __l_xerr(parse_txt(s, blen), cid, code);
fn __l_xerr(s:ints, cid:int, code:int) -> ints =
  rec(s, cid, (r(s, 1000) == 0 && r(s, 1001) == code) ? 1 : 0);

// --- Checks 1..22: TFTP ---
fn run_tftp_1(s:ints) -> ints =
  // 1. Valid RRQ "a.bin" "octet" (00 01 "a.bin" 00 "octet" 00) = 14B
  let p1 = put8(put8(s, 0, 0, 1, 97, 46, 98, 105, 110, 0), 8, 111, 99, 116, 101, 116, 0, 0, 0) in
  let c1 = t_ok(p1, 1, 14, 1) in
  // 2. Valid WRQ "a" "netascii" = 13B
  let p2 = put8(put8(c1, 0, 0, 2, 97, 0, 110, 101, 116, 97), 8, 115, 99, 105, 105, 0, 0, 0, 0) in
  let c2 = t_ok(p2, 2, 13, 2) in
  // 3. Reject opcode 0
  let c3 = t_err(put4(c2, 0, 0, 0, 0, 0), 3, 4, 10) in
  // 4. Reject opcode 7
  let c4 = t_err(put4(c3, 0, 0, 7, 0, 0), 4, 4, 10) in
  // 5. Reject truncated (<2B)
  let c5 = t_err(put4(c4, 0, 0, 0, 0, 0), 5, 1, 1) in
  // 6. Reject RRQ absolute path "/a"
  let p6 = put8(put4(c5, 0, 0, 1, 47, 97), 4, 0, 111, 99, 116, 101, 116, 0, 0) in
  let c6 = t_err(p6, 6, 11, 3) in
  // 7. Reject RRQ backslash path "\a"
  let p7 = put8(put4(c6, 0, 0, 1, 92, 97), 4, 0, 111, 99, 116, 101, 116, 0, 0) in
  let c7 = t_err(p7, 7, 11, 3) in
  // 8. Reject RRQ traversal "../a"
  let p8 = put8(put8(c7, 0, 0, 1, 46, 46, 47, 97, 0, 111), 8, 99, 116, 101, 116, 0, 0, 0, 0) in
  let c8 = t_err(p8, 8, 13, 3) in
  // 9. Reject RRQ control byte in filename
  let p9 = put8(put4(c8, 0, 0, 1, 97, 10), 4, 0, 111, 99, 116, 101, 116, 0, 0) in
  let c9 = t_err(p9, 9, 11, 4) in
  // 10. Reject RRQ empty filename
  let p10 = put8(put4(c9, 0, 0, 1, 0, 111), 4, 99, 116, 101, 116, 0, 0, 0, 0) in
  let c10 = t_err(p10, 10, 9, 2) in
  // 11. Reject invalid mode "mail"
  let p11 = put8(put4(c10, 0, 0, 1, 97, 0), 4, 109, 97, 105, 108, 0, 0, 0, 0) in
  t_err(p11, 11, 9, 5);

fn run_tftp_2(s:ints) -> ints =
  // 12. Valid DATA block 1 (4B header + 4B payload = 8B)
  let c12 = t_ok(put8(s, 0, 0, 3, 0, 1, 1, 2, 3, 4), 12, 8, 3) in
  // 13. Reject DATA block 0
  let c13 = t_err(put4(c12, 0, 0, 3, 0, 0), 13, 4, 7) in
  // 14. Reject DATA > 516B (517B)
  let c14 = t_err(put4(c13, 0, 0, 3, 0, 1), 14, 517, 8) in
  // 15. Valid ACK (4B)
  let c15 = t_ok(put4(c14, 0, 0, 4, 0, 1), 15, 4, 4) in
  // 16. Reject ACK wrong len (5B)
  let c16 = t_err(put8(c15, 0, 0, 4, 0, 1, 0, 0, 0, 0), 16, 5, 8) in
  // 17. Valid ERROR (code=1, "NF\0") = 7B
  let c17 = t_ok(put8(c16, 0, 0, 5, 0, 1, 78, 70, 0, 0), 17, 7, 5) in
  // 18. Reject ERROR code=8
  let c18 = t_err(put8(c17, 0, 0, 5, 0, 8, 78, 0, 0, 0), 18, 6, 9) in
  // 19. Valid OACK blksize=512
  let p19 = put8(put8(c18, 0, 0, 6, 98, 108, 107, 115, 105, 122), 8, 101, 0, 53, 49, 50, 0, 0, 0) in
  let c19 = t_ok(p19, 19, 14, 6) in
  // 20. Reject OACK blksize=7 (<8)
  let p20 = put8(put8(c19, 0, 0, 6, 98, 108, 107, 115, 105, 122), 8, 101, 0, 55, 0, 0, 0, 0, 0) in
  let c20 = t_err(p20, 20, 12, 6) in
  // 21. Reject OACK blksize=65465 (>65464)
  let p21 = put8(put8(c20, 0, 0, 6, 98, 108, 107, 115, 105, 122), 8, 101, 0, 54, 53, 52, 54, 53, 0) in
  let c21 = t_err(p21, 21, 16, 6) in
  // 22. Valid RRQ with blksize=1024
  let p22 = put8(put8(put8(c21, 0, 0, 1, 97, 0, 111, 99, 116, 101), 8, 116, 0, 98, 108, 107, 115, 105, 122), 16, 101, 0, 49, 48, 50, 52, 0, 0) in
  t_ok(p22, 22, 23, 1);

// --- Checks 23..36: mDNS (RFC 6762) ---
fn run_mdns(s:ints) -> ints =
  // 23. Valid mDNS query "a.local" QM (qclass=0x0001) = 12 + 9 + 4 = 25B
  let c23 = m_ok(put8(put8(put8(put8(s, 0, 0, 0, 0, 0, 0, 1, 0, 0), 8, 0, 0, 0, 0, 1, 97, 5, 108), 16, 111, 99, 97, 108, 0, 0, 1, 0), 24, 1, 0, 0, 0, 0, 0, 0, 0), 23, 25, 0) in
  // 24. Valid mDNS query "a.local" QU bit set (qclass=0x8001)
  let c24 = m_ok(w(c23, 23, 128), 24, 25, 1) in
  // 25. Valid mDNS uppercase ".LOCAL"
  let c25 = m_ok(put8(w(c24, 23, 0), 15, 76, 79, 67, 65, 76, 0, 0, 1), 25, 25, 0) in
  // 26. Reject mDNS truncated header (<12B)
  let c26 = m_err(c25, 26, 11, 20) in
  // 27. Reject amplification (QDCOUNT=9)
  let c27 = m_err(put8(c26, 0, 0, 0, 0, 0, 0, 9, 0, 0), 27, 12, 25) in
  // 28. Reject QDCOUNT=0 and ANCOUNT=0
  let c28 = m_err(put8(put4(c27, 0, 0, 0, 0, 0), 4, 0, 0, 0, 0, 0, 0, 0, 0), 28, 12, 25) in
  // 29. Reject spoofed non-.local ("a.com")
  let c29 = m_err(put8(put8(put8(c28, 0, 0, 0, 0, 0, 0, 1, 0, 0), 8, 0, 0, 0, 0, 1, 97, 3, 99), 16, 111, 109, 0, 0, 1, 0, 1, 0), 29, 23, 24) in
  // 30. Reject compression pointer self-loop (offset 12 -> 0xC00C)
  let c30 = m_err(put8(put8(c29, 0, 0, 0, 0, 0, 0, 1, 0, 0), 8, 0, 0, 0, 0, 192, 12, 0, 1), 30, 18, 22) in
  // 31. Reject forward compression pointer (offset 12 -> 0xC014)
  let c31 = m_err(put8(c30, 12, 192, 20, 0, 1, 0, 1, 0, 0), 31, 18, 22) in
  // 32. Reject invalid label type (0x40)
  let c32 = m_err(put8(c31, 12, 64, 97, 0, 0, 1, 0, 1, 0), 32, 18, 21) in
  // 33. Reject control byte in label
  let c33 = m_err(put8(put8(c32, 12, 1, 10, 5, 108, 111, 99, 97, 108), 20, 0, 0, 1, 0, 1, 0, 0, 0), 33, 25, 23) in
  // 34. Reject truncated question (missing QCLASS: 12 + 9 + 2 = 23B)
  let c34 = m_err(w(w(put8(c33, 12, 1, 97, 5, 108, 111, 99, 97, 108), 20, 0), 21, 0), 34, 23, 20) in
  // 35. Valid mDNS response QR=1 ANCOUNT=1 cache-flush=1
  let c35 = m_ok(w(put8(put8(put8(c34, 0, 0, 0, 128, 0, 0, 0, 0, 1), 8, 0, 0, 0, 0, 1, 97, 5, 108), 16, 111, 99, 97, 108, 0, 0, 1, 128), 24, 1), 35, 25, 1) in
  // 36. Valid mDNS response with 2 labels "s1.local" (12 + 3 + 6 + 1 + 4 = 26B)
  m_ok(put8(put8(c35, 12, 2, 115, 49, 5, 108, 111, 99, 97), 20, 108, 0, 0, 1, 0, 1, 0, 0), 36, 26, 0);

// --- Checks 37..44: DNS-SD TXT (RFC 6763) ---
fn run_dnssd(s:ints) -> ints =
  // 37. Valid TXT "a=1" (len=3)
  let c37 = x_ok(put4(s, 0, 3, 97, 61, 49), 37, 4) in
  // 38. Valid 2 TXT entries "a=1" "b=2" (8B)
  let c38 = x_ok(put8(c37, 0, 3, 97, 61, 49, 3, 98, 61, 50), 38, 8) in
  // 39. Reject empty TXT buffer (len=0)
  let c39 = x_err(c38, 39, 0, 30) in
  // 40. Reject zero-length TXT entry
  let c40 = x_err(put4(c39, 0, 0, 97, 61, 49), 40, 4, 30) in
  // 41. Reject truncated TXT entry (claims 5, actual 3)
  let c41 = x_err(put4(c40, 0, 5, 97, 61, 49), 41, 4, 30) in
  // 42. Reject TXT control byte (CR=13)
  let c42 = x_err(put4(c41, 0, 3, 97, 61, 13), 42, 4, 31) in
  // 43. Reject TXT control byte (LF=10)
  let c43 = x_err(put4(c42, 0, 3, 97, 10, 49), 43, 4, 31) in
  // 44. Reject TXT DEL byte (0x7F=127)
  x_err(put4(c43, 0, 3, 97, 61, 127), 44, 4, 31);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1296323654);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_dnssd(run_mdns(run_tftp_2(run_tftp_1(s0)))) in
  let s2 = iterate(group_ok_step, 22, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7966, 7941) in
  let s4 = iterate(group_ok_step, 8, w(s3, 7942, 1), 7980, 7942) in
  __l_main_end(s4);
