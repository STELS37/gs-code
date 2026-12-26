// Autonomous deterministic Pure-GS zero-libc RFC 8907 TACACS+ & RFC 5424 Syslog guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : tac_type / pri
//   s[1003]       : tac_seq / facility
//   s[1004]       : tac_len / severity
//   s[1005]       : sd_count
//   s[1006..1015] : scratch slots
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: tacacs_ok (1..20), 7941: syslog_ok (21..34), 7942: sd_ok (35..44)
//     7943: magic (0x54415359 = 1413567321 "TASY")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl(b:int) -> int = (b < 32 || b == 127) ? 1 : 0;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_vchar(b:int) -> int = (b >= 33 && b <= 126) ? 1 : 0;

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === TACACS+ (RFC 8907) ===
fn tac_len_check(s:ints, blen:int, b8:int, b9:int, b10:int, b11:int) -> ints =
  b8 >= 128
    ? set_err(s, 6)
    : (((b8 * 16777216) + (b9 * 65536) + (b10 * 256) + b11) > 1024
        ? set_err(s, 6)
        : (blen < (12 + ((b8 * 16777216) + (b9 * 65536) + (b10 * 256) + b11))
            ? set_err(s, 1)
            : (blen > (12 + ((b8 * 16777216) + (b9 * 65536) + (b10 * 256) + b11))
                ? set_err(s, 7)
                : w(s, 1004, (b8 * 16777216) + (b9 * 65536) + (b10 * 256) + b11))));

fn tac_sid_check(s:ints, blen:int, dir:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  (b4 == 0 && b5 == 0 && b6 == 0 && b7 == 0)
    ? set_err(s, 8)
    : tac_len_check(s, blen, r(s, 8), r(s, 9), r(s, 10), r(s, 11));

fn tac_flags_check(s:ints, blen:int, dir:int, flags:int) -> ints =
  (flags & 1) != 0
    ? set_err(s, 5)
    : ((flags & 250) != 0
        ? set_err(s, 9)
        : tac_sid_check(s, blen, dir, r(s, 4), r(s, 5), r(s, 6), r(s, 7)));

fn tac_seq_check(s:ints, blen:int, dir:int, seq:int) -> ints =
  seq == 0
    ? set_err(s, 4)
    : (((dir == 0 && (seq % 2) != 1) || (dir == 1 && (seq % 2) != 0))
        ? set_err(s, 4)
        : tac_flags_check(w(s, 1003, seq), blen, dir, r(s, 3)));

fn tac_type_check(s:ints, blen:int, dir:int, mtype:int) -> ints =
  (mtype < 1 || mtype > 3)
    ? set_err(s, 3)
    : tac_seq_check(w(s, 1002, mtype), blen, dir, r(s, 2));

fn tac_ver_check(s:ints, blen:int, dir:int, ver:int) -> ints =
  ((ver >> 4) & 15) != 12
    ? set_err(s, 2)
    : ((ver & 15) > 1
        ? set_err(s, 2)
        : tac_type_check(s, blen, dir, r(s, 1)));

fn __l_tac_entry(s:ints, blen:int, dir:int) -> ints =
  blen < 12 ? set_err(s, 1) : tac_ver_check(s, blen, dir, r(s, 0));

fn parse_tacacs(s:ints, blen:int, dir:int) -> ints =
  __l_tac_entry(reset_st(s), blen, dir);

// === Syslog (RFC 5424) ===
// Scratch: 1006=pos, 1007=done, 1008=val, 1009=digits, 1010=lead0, 1011=in_sd, 1012=in_q, 1013=esc, 1014=ctrl_err, 1015=field_len

fn scan_ctrl_step(s:ints, i:int, blen:int) -> ints =
  i >= blen
    ? s
    : (is_ctrl(r(s, i)) == 1 ? w(s, 1014, 1) : s);

fn pri_step(s:ints, _i:int, blen:int) -> ints =
  (r(s, 1007) == 1 || r(s, 1000) == 0)
    ? s
    : __l_pri_at(s, blen, r(s, 1006));

fn __l_pri_at(s:ints, blen:int, pos:int) -> ints =
  pos >= blen
    ? set_err(s, 20)
    : __l_pri_ch(s, pos, r(s, pos));

fn __l_pri_ch(s:ints, pos:int, ch:int) -> ints =
  ch == 62
    ? ((r(s, 1009) < 1 || r(s, 1009) > 3)
        ? set_err(s, 21)
        : w(w(s, 1007, 1), 1006, pos + 1))
    : (is_digit(ch) == 0
        ? set_err(s, 21)
        : ((r(s, 1009) == 0 && ch == 48)
            ? w(w(w(w(s, 1010, 1), 1009, 1), 1008, 0), 1006, pos + 1)
            : ((r(s, 1010) == 1)
                ? set_err(s, 21)
                : w(w(w(s, 1009, r(s, 1009) + 1), 1008, (r(s, 1008) * 10) + (ch - 48)), 1006, pos + 1))));

fn parse_pri_done(s:ints, blen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (r(s, 1007) == 0 || r(s, 1008) > 191
        ? set_err(s, 21)
        : __l_after_pri(w(w(w(s, 1002, r(s, 1008)), 1003, r(s, 1008) / 8), 1004, r(s, 1008) % 8), blen));

fn __l_after_pri(s:ints, blen:int) -> ints =
  __l_ver_at(s, blen, r(s, 1006));

fn __l_ver_at(s:ints, blen:int, pos:int) -> ints =
  (pos + 2) > blen
    ? set_err(s, 20)
    : ((r(s, pos) != 49 || r(s, pos + 1) != 32)
        ? set_err(s, 22)
        : __l_parse_5_fields(w(s, 1006, pos + 2), blen));

fn skip_token_step(s:ints, _i:int, blen:int) -> ints =
  (r(s, 1007) == 1 || r(s, 1000) == 0)
    ? s
    : __l_skip_tok_at(s, blen, r(s, 1006));

fn __l_skip_tok_at(s:ints, blen:int, pos:int) -> ints =
  pos >= blen
    ? set_err(s, 20)
    : __l_skip_tok_ch(s, pos, r(s, pos));

fn __l_skip_tok_ch(s:ints, pos:int, ch:int) -> ints =
  ch == 32
    ? (r(s, 1015) == 0 ? set_err(s, 23) : w(w(s, 1007, 1), 1006, pos + 1))
    : (is_vchar(ch) == 0
        ? set_err(s, 24)
        : w(w(s, 1015, r(s, 1015) + 1), 1006, pos + 1));

fn parse_one_field(s:ints, blen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : __l_one_field_done(iterate(skip_token_step, 40, w(w(s, 1007, 0), 1015, 0), blen));

fn __l_one_field_done(s:ints) -> ints =
  r(s, 1000) == 0 ? s : (r(s, 1007) == 0 ? set_err(s, 23) : s);

fn __l_parse_5_fields(s:ints, blen:int) -> ints =
  let s1 = parse_one_field(s, blen) in  // TIMESTAMP
  let s2 = parse_one_field(s1, blen) in // HOSTNAME
  let s3 = parse_one_field(s2, blen) in // APP-NAME
  let s4 = parse_one_field(s3, blen) in // PROCID
  let s5 = parse_one_field(s4, blen) in // MSGID
  __l_after_hdr(s5, blen);

fn sd_step(s:ints, _i:int, blen:int) -> ints =
  (r(s, 1007) == 1 || r(s, 1000) == 0)
    ? s
    : __l_sd_at(s, blen, r(s, 1006));

fn __l_sd_at(s:ints, blen:int, pos:int) -> ints =
  pos >= blen
    ? (r(s, 1011) == 1 || r(s, 1012) == 1 ? set_err(s, 25) : w(s, 1007, 1))
    : __l_sd_ch(s, pos, r(s, pos));

fn __l_sd_ch(s:ints, pos:int, ch:int) -> ints =
  is_ctrl(ch) == 1
    ? set_err(s, 24)
    : (r(s, 1013) == 1
        ? ((ch == 92 || ch == 34 || ch == 93)
            ? w(w(s, 1013, 0), 1006, pos + 1)
            : set_err(s, 26))
        : (r(s, 1012) == 1
            ? (ch == 92
                ? w(w(s, 1013, 1), 1006, pos + 1)
                : (ch == 34
                    ? w(w(s, 1012, 0), 1006, pos + 1)
                    : w(s, 1006, pos + 1)))
            : (r(s, 1011) == 0
                ? (ch == 91
                    ? ((r(s, 1005) >= 4)
                        ? set_err(s, 27)
                        : w(w(w(s, 1011, 1), 1005, r(s, 1005) + 1), 1006, pos + 1))
                    : (ch == 32 ? w(w(s, 1007, 1), 1006, pos + 1) : set_err(s, 25)))
                : (ch == 34
                    ? w(w(s, 1012, 1), 1006, pos + 1)
                    : (ch == 93
                        ? w(w(s, 1011, 0), 1006, pos + 1)
                        : (ch == 91 ? set_err(s, 25) : w(s, 1006, pos + 1)))))));

fn __l_sd_done(s:ints) -> ints =
  r(s, 1000) == 0
    ? s
    : ((r(s, 1011) == 1 || r(s, 1012) == 1 || r(s, 1013) == 1 || r(s, 1005) == 0)
        ? set_err(s, 25)
        : s);

fn __l_after_hdr_pos(s:ints, blen:int, pos:int) -> ints =
  pos >= blen
    ? set_err(s, 20)
    : (r(s, pos) == 45
        ? ((pos + 1) == blen
            ? s
            : (r(s, pos + 1) == 32 ? s : set_err(s, 25)))
        : (r(s, pos) == 91
            ? __l_sd_done(iterate(sd_step, 128, w(w(w(w(w(s, 1007, 0), 1011, 0), 1012, 0), 1013, 0), 1005, 0), blen))
            : set_err(s, 25)));

fn __l_after_hdr(s:ints, blen:int) -> ints =
  r(s, 1000) == 0 ? s : __l_after_hdr_pos(s, blen, r(s, 1006));

fn __l_syslog_noctrl(s:ints, blen:int) -> ints =
  r(s, 1014) == 1
    ? set_err(s, 24)
    : ((blen < 4 || r(s, 0) != 60)
        ? set_err(s, 21)
        : parse_pri_done(iterate(pri_step, 5, w(w(w(w(w(s, 1006, 1), 1007, 0), 1008, 0), 1009, 0), 1010, 0), blen), blen));

fn parse_syslog(s:ints, blen:int) -> ints =
  __l_syslog_noctrl(iterate(scan_ctrl_step, blen, w(reset_st(s), 1014, 0), blen), blen);

// Recording helpers
fn rec(s:ints, cid:int, pass:int) -> ints =
  w(w(w(w(s, 7943 + cid, pass),
      7938, r(s, 7938) + 1),
      7937, r(s, 7937) + pass),
      7939, (pass == 0 && r(s, 7939) == 0) ? cid : r(s, 7939));

fn tac_ok(s:ints, cid:int, blen:int, dir:int, mt:int) -> ints =
  __l_tac_ok(parse_tacacs(s, blen, dir), cid, mt);
fn __l_tac_ok(s:ints, cid:int, mt:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1001) == 0 && r(s, 1002) == mt) ? 1 : 0);

fn tac_err(s:ints, cid:int, blen:int, dir:int, code:int) -> ints =
  __l_tac_err(parse_tacacs(s, blen, dir), cid, code);
fn __l_tac_err(s:ints, cid:int, code:int) -> ints =
  rec(s, cid, (r(s, 1000) == 0 && r(s, 1001) == code) ? 1 : 0);

fn sys_ok(s:ints, cid:int, blen:int, pri:int) -> ints =
  __l_sys_ok(parse_syslog(s, blen), cid, pri);
fn __l_sys_ok(s:ints, cid:int, pri:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1001) == 0 && r(s, 1002) == pri) ? 1 : 0);

fn sys_err(s:ints, cid:int, blen:int, code:int) -> ints =
  __l_sys_err(parse_syslog(s, blen), cid, code);
fn __l_sys_err(s:ints, cid:int, code:int) -> ints =
  rec(s, cid, (r(s, 1000) == 0 && r(s, 1001) == code) ? 1 : 0);

fn sd_ok(s:ints, cid:int, blen:int, cnt:int) -> ints =
  __l_sd_ok(parse_syslog(s, blen), cid, cnt);
fn __l_sd_ok(s:ints, cid:int, cnt:int) -> ints =
  rec(s, cid, (r(s, 1000) == 1 && r(s, 1005) == cnt) ? 1 : 0);

// Helper to write short ASCII prefix into s[0..] for syslog tests
// "<34>1 - h a p m " = 16 bytes (0..15)
fn put_sys_hdr(s:ints, p0:int, p1:int) -> ints =
  put8(put8(s, 0, 60, p0, p1, 62, 49, 32, 45, 32), 8, 104, 32, 97, 32, 112, 32, 109, 32);

// --- Checks 1..20: TACACS+ (RFC 8907) ---
fn run_tac1(s:ints) -> ints =
  // 1. Valid client Authen (ver=0xC0, type=1, seq=1, flags=0, sid=1, len=0)
  let c1 = tac_ok(put8(put4(s, 0, 192, 1, 1, 0), 4, 0, 0, 0, 1, 0, 0, 0, 0), 1, 12, 0, 1) in
  // 2. Valid client Author (ver=0xC1, type=2, seq=3, flags=4 single-connect, sid=2, len=0)
  let c2 = tac_ok(put8(put4(c1, 0, 193, 2, 3, 4), 4, 0, 0, 0, 2, 0, 0, 0, 0), 2, 12, 0, 2) in
  // 3. Valid server Acct (ver=0xC0, type=3, seq=2, flags=0, sid=3, len=0)
  let c3 = tac_ok(put8(put4(c2, 0, 192, 3, 2, 0), 4, 0, 0, 0, 3, 0, 0, 0, 0), 3, 12, 1, 3) in
  // 4. Valid client Authen with 4-byte body (len=4, blen=16)
  let c4 = tac_ok(put8(put8(c3, 0, 192, 1, 1, 0, 0, 0, 0, 1), 8, 0, 0, 0, 4, 1, 2, 3, 4), 4, 16, 0, 1) in
  // 5. Reject truncated header (<12B)
  let c5 = tac_err(c4, 5, 11, 0, 1) in
  // 6. Reject wrong major version (0xB0)
  let c6 = tac_err(put4(c5, 0, 176, 1, 1, 0), 6, 12, 0, 2) in
  // 7. Reject wrong minor version (0xC2)
  let c7 = tac_err(put4(c6, 0, 194, 1, 1, 0), 7, 12, 0, 2) in
  // 8. Reject type=0
  let c8 = tac_err(put4(c7, 0, 192, 0, 1, 0), 8, 12, 0, 3) in
  // 9. Reject type=4
  let c9 = tac_err(put4(c8, 0, 192, 4, 1, 0), 9, 12, 0, 3) in
  // 10. Reject seq_no=0
  tac_err(put4(c9, 0, 192, 1, 0, 0), 10, 12, 0, 4);

fn run_tac2(s:ints) -> ints =
  // 11. Reject client with even seq_no=2
  let c11 = tac_err(put8(put4(s, 0, 192, 1, 2, 0), 4, 0, 0, 0, 1, 0, 0, 0, 0), 11, 12, 0, 4) in
  // 12. Reject server with odd seq_no=1
  let c12 = tac_err(put8(put4(c11, 0, 192, 1, 1, 0), 4, 0, 0, 0, 1, 0, 0, 0, 0), 12, 12, 1, 4) in
  // 13. Reject UNENCRYPTED_FLAG (0x01)
  let c13 = tac_err(put8(put4(c12, 0, 192, 1, 1, 1), 4, 0, 0, 0, 1, 0, 0, 0, 0), 13, 12, 0, 5) in
  // 14. Reject reserved flag bit (0x02)
  let c14 = tac_err(put8(put4(c13, 0, 192, 1, 1, 2), 4, 0, 0, 0, 1, 0, 0, 0, 0), 14, 12, 0, 9) in
  // 15. Reject reserved flag bit (0x80)
  let c15 = tac_err(put8(put4(c14, 0, 192, 1, 1, 128), 4, 0, 0, 0, 1, 0, 0, 0, 0), 15, 12, 0, 9) in
  // 16. Reject zero session_id
  let c16 = tac_err(put8(put4(c15, 0, 192, 1, 1, 0), 4, 0, 0, 0, 0, 0, 0, 0, 0), 16, 12, 0, 8) in
  // 17. Reject huge length high-bit set (b8=0x80)
  let c17 = tac_err(put8(put4(c16, 0, 192, 1, 1, 0), 4, 0, 0, 0, 1, 128, 0, 0, 0), 17, 12, 0, 6) in
  // 18. Reject length > 1024 (b10=0x04, b11=0x01 -> 1025)
  let c18 = tac_err(put8(put4(c17, 0, 192, 1, 1, 0), 4, 0, 0, 0, 1, 0, 0, 4, 1), 18, 12, 0, 6) in
  // 19. Reject truncated body (declares 4, has 12 total)
  let c19 = tac_err(put8(put4(c18, 0, 192, 1, 1, 0), 4, 0, 0, 0, 1, 0, 0, 0, 4), 19, 12, 0, 1) in
  // 20. Reject trailing bytes (declares 0, has 13 total)
  tac_err(put8(put4(c19, 0, 192, 1, 1, 0), 4, 0, 0, 0, 1, 0, 0, 0, 0), 20, 13, 0, 7);

// --- Checks 21..34: Syslog RFC 5424 Header & Log Injection ---
fn run_sys(s:ints) -> ints =
  // 21. Valid "<34>1 - h a p m -" (17B)
  let c21 = sys_ok(w(put_sys_hdr(s, 51, 52), 16, 45), 21, 17, 34) in
  // 22. Valid "<0>1 - h a p m -" (16B)
  let c22 = sys_ok(put8(put8(c21, 0, 60, 48, 62, 49, 32, 45, 32, 104), 8, 32, 97, 32, 112, 32, 109, 32, 45), 22, 16, 0) in
  // 23. Valid "<191>1 - h a p m -" (18B)
  let c23 = sys_ok(put8(put8(put4(c22, 0, 60, 49, 57, 49), 4, 62, 49, 32, 45, 32, 104, 32, 97), 12, 32, 112, 32, 109, 32, 45, 0, 0), 23, 18, 191) in
  // 24. Valid with MSG "<34>1 - h a p m - hi" (20B)
  let c24 = sys_ok(put4(put_sys_hdr(c23, 51, 52), 16, 45, 32, 104, 105), 24, 20, 34) in
  // 25. Reject PRI > 191 ("<192>1 - h a p m -")
  let c25 = sys_err(put8(put8(put4(c24, 0, 60, 49, 57, 50), 4, 62, 49, 32, 45, 32, 104, 32, 97), 12, 32, 112, 32, 109, 32, 45, 0, 0), 25, 18, 21) in
  // 26. Reject leading zero PRI ("<01>1 - h a p m -")
  let c26 = sys_err(w(put_sys_hdr(c25, 48, 49), 16, 45), 26, 17, 21) in
  // 27. Reject empty PRI ("<>1 - h a p m -")
  let c27 = sys_err(put8(put8(c26, 0, 60, 62, 49, 32, 45, 32, 104, 32), 8, 97, 32, 112, 32, 109, 32, 45, 0), 27, 15, 21) in
  // 28. Reject missing '<'
  let c28 = sys_err(w(w(put_sys_hdr(c27, 51, 52), 16, 45), 0, 51), 28, 17, 21) in
  // 29. Reject VERSION != 1 ("<34>2 - h a p m -")
  let c29 = sys_err(w(w(put_sys_hdr(c28, 51, 52), 16, 45), 4, 50), 29, 17, 22) in
  // 30. Reject missing space after VERSION ("<34>1- h a p m -")
  let c30 = sys_err(w(w(put_sys_hdr(c29, 51, 52), 16, 45), 5, 45), 30, 17, 22) in
  // 31. Reject empty header field (double space)
  let c31 = sys_err(w(w(put_sys_hdr(c30, 51, 52), 16, 45), 6, 32), 31, 17, 23) in
  // 32. Reject CRLF injection (LF=10) in MSG
  let c32 = sys_err(put4(put_sys_hdr(c31, 51, 52), 16, 45, 32, 104, 10), 32, 20, 24) in
  // 33. Reject CR injection (CR=13) in HOSTNAME
  let c33 = sys_err(w(w(put_sys_hdr(c32, 51, 52), 16, 45), 8, 13), 33, 17, 24) in
  // 34. Reject NUL byte injection in MSG
  sys_err(put4(put_sys_hdr(c33, 51, 52), 16, 45, 32, 0, 105), 34, 20, 24);

// --- Checks 35..44: Structured-Data Escaping & Bounds ---
fn run_sd(s:ints) -> ints =
  // 35. Valid single SD '[x k="v"]' (len=9 -> total 25B)
  let c35 = sd_ok(put8(put8(put_sys_hdr(s, 51, 52), 16, 91, 120, 32, 107, 61, 34, 118, 34), 24, 93, 0, 0, 0, 0, 0, 0, 0), 35, 25, 1) in
  // 36. Valid SD with escaped quotes '\[x k="a\"b"\]' -> [x k="a\"b"] (11B -> total 27B)
  let c36 = sd_ok(put8(put8(put_sys_hdr(c35, 51, 52), 16, 91, 120, 32, 107, 61, 34, 97, 92), 24, 34, 98, 34, 93, 0, 0, 0, 0), 36, 28, 1) in
  // 37. Valid SD with escaped backslash '[x k="a\\"]' (11B -> total 27B)
  let c37 = sd_ok(put8(put8(put_sys_hdr(c36, 51, 52), 16, 91, 120, 32, 107, 61, 34, 97, 92), 24, 92, 34, 93, 0, 0, 0, 0, 0), 37, 27, 1) in
  // 38. Valid SD with escaped bracket '[x k="a\]"]' (11B -> total 27B)
  let c38 = sd_ok(put8(put8(put_sys_hdr(c37, 51, 52), 16, 91, 120, 32, 107, 61, 34, 97, 92), 24, 93, 34, 93, 0, 0, 0, 0, 0), 38, 27, 1) in
  // 39. Valid 2 SD elements '[a][b]' (6B -> total 22B)
  let c39 = sd_ok(put8(put_sys_hdr(c38, 51, 52), 16, 91, 97, 93, 91, 98, 93, 0, 0), 39, 22, 2) in
  // 40. Valid 4 SD elements '[a][b][c][d]' (12B -> total 28B)
  let c40 = sd_ok(put8(put8(put_sys_hdr(c39, 51, 52), 16, 91, 97, 93, 91, 98, 93, 91, 99), 24, 93, 91, 100, 93, 0, 0, 0, 0), 40, 28, 4) in
  // 41. Reject 5 SD elements '[a][b][c][d][e]' (15B -> total 31B)
  let c41 = sys_err(put8(put8(put_sys_hdr(c40, 51, 52), 16, 91, 97, 93, 91, 98, 93, 91, 99), 24, 93, 91, 100, 93, 91, 101, 93, 0), 41, 31, 27) in
  // 42. Reject unclosed SD '[x k="v"'
  let c42 = sys_err(put8(put_sys_hdr(c41, 51, 52), 16, 91, 120, 32, 107, 61, 34, 118, 34), 42, 24, 25) in
  // 43. Reject invalid escape '[x k="\n"]'
  let c43 = sys_err(put8(put8(put_sys_hdr(c42, 51, 52), 16, 91, 120, 32, 107, 61, 34, 92, 110), 24, 34, 93, 0, 0, 0, 0, 0, 0), 43, 26, 26) in
  // 44. Reject nested unquoted '[' inside SD '[x [y]]'
  sys_err(put8(put_sys_hdr(c43, 51, 52), 16, 91, 120, 32, 91, 121, 93, 93, 0), 44, 23, 25);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1413567321);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_sd(run_sys(run_tac2(run_tac1(s0)))) in
  let s2 = iterate(group_ok_step, 20, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7964, 7941) in
  let s4 = iterate(group_ok_step, 10, w(s3, 7942, 1), 7978, 7942) in
  __l_main_end(s4);
