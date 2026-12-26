// systemd_socket_ini_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 systemd .socket unit INI validator.
// Magic: 0x534f4b31 (1397705521 "SOK1"), ABI v1, 44 deterministic self-tests.
//
// Memory layout (8192 ints):
//   0..255     input bytes (max 256)
//   1024       in_len
//   1025       err (0=ok, 1=ctrl/cr/sec_fmt, 2=len/empty/no_sock, 3=unk_sec, 4=key_no_sec, 5=no_eq/empty_val, 6=unk_key, 7=bad_bool, 8=bad_oct, 9=bad_maxc, 10=bad_listen)
//   1026       mode (0=start, 1=cmt, 2=sec, 3=sec_end, 4=key, 5=val, 6=saw_cr)
//   1027       klen (also section name length)
//   1028       n_keys
//   1029       n_comments
//   1030       khash (case-sensitive poly hash mod 2^29)
//   1031       vlen
//   1032       vhash (lowercased poly hash mod 2^29 for booleans)
//   1033       vnum (decimal accumulator)
//   1034       prev_mode (saved on CR)
//   1035       cur_sec (0=none, 1=Unit, 2=Socket, 3=Install)
//   1036       v_is_dig (1 if all chars in val are '0'..'9')
//   1037       v_is_oct (1 if all chars in val are '0'..'7')
//   1038       kkind (1=listen, 2=fifo, 3=bool, 4=maxc, 5=oct, 6=str)
//   1039       has_socket (1 once [Socket] seen)
//   7936..7943 result header: (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver, magic)
//   7944..7987 per-test pass flags (0/1)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_bad(b:int) -> int = (b != 9 && b != 10 && b != 13 && (b < 32 || b >= 127)) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_oct(b:int) -> int = (b >= 48 && b <= 55) ? 1 : 0;
fn to_lo(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn h_cs(h:int, b:int) -> int = (h * 31 + b) % 536870912;
fn h_ci(h:int, b:int) -> int = (h * 31 + to_lo(b)) % 536870912;

fn fail(s:ints, code:int) -> ints =
  r(s, 1025) == 0 ? w(s, 1025, code) : s;

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn sec_id(sl:int, sh:int) -> int =
  (sl == 4 && sh == 2641316) ? 1 :
  (sl == 6 && sh == 334302099) ? 2 :
  (sl == 7 && sh == 400997755) ? 3 : 0;

// Returns key kind (1=listen, 2=fifo, 3=bool, 4=maxc, 5=oct, 6=str) for given section
fn key_kind(sec:int, kl:int, kh:int) -> int =
  sec == 1 ?
    (((kl == 11 && kh == 480193500) || (kl == 5 && kh == 63182268) || (kl == 8 && kh == 208375758)) ? 6 : 0) :
  sec == 3 ?
    ((kl == 8 && kh == 453629830) ? 6 : 0) :
  sec == 2 ?
    (((kl == 12 && kh == 294186055) || (kl == 14 && kh == 317398024) || (kl == 22 && kh == 448212590)) ? 1 :
     (kl == 10 && kh == 182557491) ? 2 :
     (((kl == 6 && kh == 344760616) || (kl == 9 && kh == 284031221) || (kl == 7 && kh == 528335906) || (kl == 9 && kh == 228460584)) ? 3 :
      (kl == 14 && kh == 349545841) ? 4 :
      (((kl == 10 && kh == 413906902) || (kl == 13 && kh == 321191312)) ? 5 :
       (((kl == 10 && kh == 414149118) || (kl == 11 && kh == 477642412) || (kl == 7 && kh == 427581077)) ? 6 : 0)))) :
  0;

fn is_bool(vl:int, vh:int) -> int =
  ((vl == 3 && vh == 119527) || (vl == 2 && vh == 3521) ||
   (vl == 4 && vh == 3569038) || (vl == 5 && vh == 97196323) ||
   (vl == 2 && vh == 3551) || (vl == 3 && vh == 109935) ||
   (vl == 1 && vh == 49) || (vl == 1 && vh == 48)) ? 1 : 0;

fn chk_val_err(kk:int, vl:int, vh:int, vnum:int, vdig:int, voct:int) -> int =
  vl == 0 ? 5 :
  kk == 1 ? ((vdig == 1 && (vnum < 1 || vnum > 65535)) ? 10 : 0) :
  kk == 3 ? (is_bool(vl, vh) == 1 ? 0 : 7) :
  kk == 4 ? ((vdig == 1 && vnum >= 1 && vnum <= 65536) ? 0 : 9) :
  kk == 5 ? ((voct == 1 && vl >= 3 && vl <= 4) ? 0 : 8) :
  0;

fn fin_sec(s:ints) -> ints =
  let sid = sec_id(r(s, 1027), r(s, 1030)) in
  r(s, 1027) == 0 ? fail(s, 1) :
  sid == 0 ? fail(s, 3) :
  w(w(sid == 2 ? w(s, 1039, 1) : s, 1035, sid), 1026, 3);

fn fin_eq(s:ints) -> ints =
  let sec = r(s, 1035) in
  let kk = key_kind(sec, r(s, 1027), r(s, 1030)) in
  sec == 0 ? fail(s, 4) :
  r(s, 1027) == 0 ? fail(s, 5) :
  kk == 0 ? fail(s, 6) :
  w(w(w(w(w(w(w(s, 1038, kk), 1031, 0), 1032, 0), 1033, 0), 1036, 1), 1037, 1), 1026, 5);

fn fin_val(s:ints) -> ints =
  let e = chk_val_err(r(s, 1038), r(s, 1031), r(s, 1032), r(s, 1033), r(s, 1036), r(s, 1037)) in
  e != 0 ? fail(s, e) :
  w(inc(s, 1028), 1026, 0);

fn fin_line(s:ints, m:int) -> ints =
  m == 0 ? w(s, 1026, 0) :
  m == 1 ? w(inc(s, 1029), 1026, 0) :
  m == 2 ? fail(s, 1) :
  m == 3 ? w(s, 1026, 0) :
  m == 4 ? fail(s, 5) :
  m == 5 ? fin_val(s) :
  fail(s, 1);

fn on_start(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  (b == 35 || b == 59) ? w(s, 1026, 1) :
  b == 91 ? w(w(w(s, 1027, 0), 1030, 0), 1026, 2) :
  b == 61 ? fail(s, 5) :
  w(w(w(s, 1027, 1), 1030, h_cs(0, b)), 1026, 4);

fn on_sec(s:ints, b:int) -> ints =
  b == 93 ? fin_sec(s) :
  w(w(s, 1027, r(s, 1027) + 1), 1030, h_cs(r(s, 1030), b));

fn on_sec_end(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s : fail(s, 1);

fn on_key(s:ints, b:int) -> ints =
  b == 61 ? fin_eq(s) :
  is_ws(b) == 1 ? s :
  w(w(s, 1027, r(s, 1027) + 1), 1030, h_cs(r(s, 1030), b));

fn on_val(s:ints, b:int) -> ints =
  let vl = r(s, 1031) in
  let vn = r(s, 1033) in
  let vd = r(s, 1036) in
  let vo = r(s, 1037) in
  let isd = is_dig(b) in
  let nvn = (isd == 1 && vn < 100000) ? (vn * 10 + (b - 48)) : 100001 in
  (vl == 0 && is_ws(b) == 1) ? s :
  w(w(w(w(w(s, 1031, vl + 1), 1032, h_ci(r(s, 1032), b)), 1033, nvn), 1036, (vd == 1 && isd == 1) ? 1 : 0), 1037, (vo == 1 && is_oct(b) == 1) ? 1 : 0);

fn dispatch(s:ints, m:int, b:int) -> ints =
  m == 6 ? (b == 10 ? fin_line(s, r(s, 1034)) : fail(s, 1)) :
  is_bad(b) == 1 ? fail(s, 1) :
  b == 13 ? w(w(s, 1034, m), 1026, 6) :
  b == 10 ? fin_line(s, m) :
  m == 0 ? on_start(s, b) :
  m == 1 ? s :
  m == 2 ? on_sec(s, b) :
  m == 3 ? on_sec_end(s, b) :
  m == 4 ? on_key(s, b) :
  on_val(s, b);

fn step_byte(s:ints, i:int, _u:int) -> ints =
  (i >= r(s, 1024) || r(s, 1025) != 0) ? s :
  dispatch(s, r(s, 1026), r(s, i));

fn reset_state(s:ints, n:int) -> ints =
  w(zero_range(s, 1024, 18), 1024, n);

fn chk_has_sock(s:ints) -> ints =
  r(s, 1025) != 0 ? s : (r(s, 1039) == 0 ? fail(s, 2) : s);

fn fin_eof(s:ints) -> ints =
  chk_has_sock(r(s, 1025) != 0 ? s : fin_line(s, r(s, 1026)));

fn run_validate(s:ints) -> ints =
  fin_eof(iterate(step_byte, 256, s, 0));

fn val_len(s:ints, n:int) -> ints =
  (n <= 0 || n > 256) ? fail(s, 2) : run_validate(s);

fn validate_sock(s:ints, n:int) -> ints =
  val_len(reset_state(s, n), n);

// Test writers (strict linear append via s[1024])
fn ap1(s:ints, b:int) -> ints =
  let n = r(s, 1024) in
  w(w(s, n, b), 1024, n + 1);
fn ap2(s:ints, a:int, b:int) -> ints = ap1(ap1(s, a), b);
fn ap4(s:ints, a:int, b:int, c:int, d:int) -> ints = ap2(ap2(s, a, b), c, d);
fn ap8(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  ap4(ap4(s, a, b, c, d), e, f, g, h);
fn clr(s:ints) -> ints = w(s, 1024, 0);

// Reusable builders
fn s_unit(s:ints) -> ints = ap8(s, 91, 85, 110, 105, 116, 93, 10, 32);
fn s_sock(s:ints) -> ints = ap8(s, 91, 83, 111, 99, 107, 101, 116, 93);
fn s_sock_nl(s:ints) -> ints = ap1(s_sock(s), 10);
fn s_inst(s:ints) -> ints = ap1(ap8(s, 91, 73, 110, 115, 116, 97, 108, 108), 93);
fn s_ls(s:ints) -> ints = ap1(ap4(ap8(s, 76, 105, 115, 116, 101, 110, 83, 116), 114, 101, 97, 109), 61);
fn s_ld(s:ints) -> ints = ap1(ap2(ap4(ap8(s, 76, 105, 115, 116, 101, 110, 68, 97), 116, 97, 103, 114), 97, 109), 61);
fn s_fifo(s:ints) -> ints = ap1(ap2(ap8(s, 76, 105, 115, 116, 101, 110, 70, 73), 70, 79), 61);
fn s_maxc(s:ints) -> ints = ap1(ap2(ap4(ap8(s, 77, 97, 120, 67, 111, 110, 110, 101), 99, 116, 105, 111), 110, 115), 61);
fn s_smode(s:ints) -> ints = ap1(ap2(ap8(s, 83, 111, 99, 107, 101, 116, 77, 111), 100, 101), 61);
fn s_dmode(s:ints) -> ints = ap1(ap1(ap4(ap8(s, 68, 105, 114, 101, 99, 116, 111, 114), 121, 77, 111, 100), 101), 61);
fn s_acc(s:ints) -> ints = ap1(ap2(ap4(s, 65, 99, 99, 101), 112, 116), 61);
fn s_path(s:ints) -> ints = ap8(ap1(s, 47), 114, 117, 110, 47, 97, 46, 115, 10);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, 1025) == want ? 1 : 0);
fn rec_ok(s:ints, idx:int, want_k:int) -> ints =
  w(s, 7944 + idx, (r(s, 1025) == 0 && r(s, 1028) == want_k) ? 1 : 0);
fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_err(validate_sock(s, r(s, 1024)), idx, want);
fn chk_ok(s:ints, idx:int, want_k:int) -> ints =
  rec_ok(validate_sock(s, r(s, 1024)), idx, want_k);

fn run_a(s:ints) -> ints =
  // T0: [Socket]\nListenStream=8080\n
  let s = chk_ok(ap1(ap4(s_ls(s_sock_nl(clr(s))), 56, 48, 56, 48), 10), 0, 1) in
  // T1: [Socket]\nListenStream=/run/a.s\n
  let s = chk_ok(s_path(s_ls(s_sock_nl(clr(s)))), 1, 1) in
  // T2: [Socket]\nListenStream=1\n
  let s = chk_ok(ap2(s_ls(s_sock_nl(clr(s))), 49, 10), 2, 1) in
  // T3: [Socket]\nListenStream=65535\n
  let s = chk_ok(ap2(ap4(s_ls(s_sock_nl(clr(s))), 54, 53, 53, 51), 53, 10), 3, 1) in
  // T4: [Socket]\nListenDatagram=53\n
  let s = chk_ok(ap1(ap2(s_ld(s_sock_nl(clr(s))), 53, 51), 10), 4, 1) in
  // T5: [Socket]\nListenDatagram=/run/a.s\n
  let s = chk_ok(s_path(s_ld(s_sock_nl(clr(s)))), 5, 1) in
  // T6: [Socket]\nListenSequentialPacket=/run/a.s\n
  let s = chk_ok(s_path(ap1(ap2(ap4(ap8(ap8(s_sock_nl(clr(s)), 76, 105, 115, 116, 101, 110, 83, 101), 113, 117, 101, 110, 116, 105, 97, 108), 80, 97, 99, 107), 101, 116), 61)), 6, 1) in
  // T7: [Socket]\nListenFIFO=/run/a.s\n
  let s = chk_ok(s_path(s_fifo(s_sock_nl(clr(s)))), 7, 1) in
  // T8: [Socket]\nAccept=yes\n
  let s = chk_ok(ap4(s_acc(s_sock_nl(clr(s))), 121, 101, 115, 10), 8, 1) in
  // T9: [Socket]\nAccept=no\n
  let s = chk_ok(ap1(ap2(s_acc(s_sock_nl(clr(s))), 110, 111), 10), 9, 1) in
  // T10: [Socket]\nAccept=true\n
  chk_ok(ap1(ap4(s_acc(s_sock_nl(clr(s))), 116, 114, 117, 101), 10), 10, 1);

fn run_b(s:ints) -> ints =
  // T11: [Socket]\nAccept=FALSE\n
  let s = chk_ok(ap2(ap4(s_acc(s_sock_nl(clr(s))), 70, 65, 76, 83), 69, 10), 11, 1) in
  // T12: [Socket]\nAccept=on\n
  let s = chk_ok(ap1(ap2(s_acc(s_sock_nl(clr(s))), 111, 110), 10), 12, 1) in
  // T13: [Socket]\nAccept=off\n
  let s = chk_ok(ap4(s_acc(s_sock_nl(clr(s))), 111, 102, 102, 10), 13, 1) in
  // T14: [Socket]\nAccept=1\n
  let s = chk_ok(ap2(s_acc(s_sock_nl(clr(s))), 49, 10), 14, 1) in
  // T15: [Socket]\nAccept=0\n
  let s = chk_ok(ap2(s_acc(s_sock_nl(clr(s))), 48, 10), 15, 1) in
  // T16: [Socket]\nMaxConnections=1\n
  let s = chk_ok(ap2(s_maxc(s_sock_nl(clr(s))), 49, 10), 16, 1) in
  // T17: [Socket]\nMaxConnections=65536\n
  let s = chk_ok(ap2(ap4(s_maxc(s_sock_nl(clr(s))), 54, 53, 53, 51), 54, 10), 17, 1) in
  // T18: [Socket]\nSocketMode=0660\n
  let s = chk_ok(ap1(ap4(s_smode(s_sock_nl(clr(s))), 48, 54, 54, 48), 10), 18, 1) in
  // T19: [Socket]\nDirectoryMode=755\n
  let s = chk_ok(ap4(s_dmode(s_sock_nl(clr(s))), 55, 53, 53, 10), 19, 1) in
  // T20: [Socket]\nSocketUser=www\nSocketGroup=www\n
  let s = chk_ok(ap4(ap1(ap2(ap8(ap4(ap1(ap2(ap8(s_sock_nl(clr(s)), 83, 111, 99, 107, 101, 116, 85, 115), 101, 114), 61), 119, 119, 119, 10), 83, 111, 99, 107, 101, 116, 71, 114), 111, 117), 112), 61, 119, 119, 119), 20, 2) in
  // T21: [Socket]\nReusePort=yes\nNoDelay=no\nKeepAlive=1
  chk_ok(ap1(ap2(ap8(ap1(ap2(ap8(ap2(ap4(ap8(s_sock_nl(clr(s)), 82, 101, 117, 115, 101, 80, 111, 114), 116, 61, 121, 101), 115, 10), 78, 111, 68, 101, 108, 97, 121, 61), 110, 111), 10), 75, 101, 101, 112, 65, 108, 105, 118), 101, 61), 49), 21, 3);

fn run_c(s:ints) -> ints =
  // T22: [Socket]\nService=a.service\n
  let s = chk_ok(ap2(ap8(ap8(s_sock_nl(clr(s)), 83, 101, 114, 118, 105, 99, 101, 61), 97, 46, 115, 101, 114, 118, 105, 99), 101, 10), 22, 1) in
  // T23: [Unit]\nDescription=x\nAfter=a\nRequires=b\n[Socket]\nListenStream=80\n[Install]\nWantedBy=t\n
  let s = chk_ok(ap4(ap8(s_inst(ap1(ap2(s_ls(s_sock_nl(ap1(ap2(ap8(ap8(ap2(ap4(ap8(s_unit(clr(s)), 68, 101, 115, 99, 114, 105, 112, 116), 105, 111, 110, 61), 120, 10), 65, 102, 116, 101, 114, 61, 97, 10), 82, 101, 113, 117, 105, 114, 101, 115), 61, 98), 10))), 56, 48), 10)), 10, 87, 97, 110, 116, 101, 100, 66), 121, 61, 116, 10), 23, 5) in
  // T24: # c\n; d\n[Socket]\nListenStream=90\n
  let s = chk_ok(ap4(s_ls(s_sock_nl(ap8(clr(s), 35, 32, 99, 10, 59, 32, 100, 10))), 57, 48, 10, 32), 24, 1) in
  // T25: CRLF unit + blank CRLF
  let s = chk_ok(ap4(ap4(s_ls(ap2(s_sock(ap4(clr(s), 35, 99, 13, 10)), 13, 10)), 56, 48, 13, 10), 13, 10, 32, 32), 25, 1) in
  // T26: empty -> err=2
  let s = chk_err(clr(s), 26, 2) in
  // T27: oversized (257) -> err=2
  let s = rec_err(validate_sock(s, 257), 27, 2) in
  // T28: comments only -> err=2
  let s = chk_err(ap4(clr(s), 35, 32, 104, 10), 28, 2) in
  // T29: missing [Socket] ([Unit]\nDescription=x\n) -> err=2
  let s = chk_err(ap2(ap4(ap8(s_unit(clr(s)), 68, 101, 115, 99, 114, 105, 112, 116), 105, 111, 110, 61), 120, 10), 29, 2) in
  // T30: control byte 0x07 -> err=1
  let s = chk_err(ap4(s_ls(s_sock_nl(clr(s))), 56, 7, 48, 10), 30, 1) in
  // T31: bare CR -> err=1
  let s = chk_err(ap4(s_sock(clr(s)), 13, 32, 10, 32), 31, 1) in
  // T32: unclosed section [Socket\n -> err=1
  chk_err(ap8(clr(s), 91, 83, 111, 99, 107, 101, 116, 10), 32, 1);

fn run_d(s:ints) -> ints =
  // T33: empty section []\n -> err=1
  let s = chk_err(ap4(clr(s), 91, 93, 10, 32), 33, 1) in
  // T34: unknown section [Foo]\n -> err=3
  let s = chk_err(ap8(clr(s), 91, 70, 111, 111, 93, 10, 32, 32), 34, 3) in
  // T35: key before section Accept=yes\n -> err=4
  let s = chk_err(ap4(s_acc(clr(s)), 121, 101, 115, 10), 35, 4) in
  // T36: missing '=' ListenStream\n -> err=5
  let s = chk_err(ap8(ap8(s_sock_nl(clr(s)), 76, 105, 115, 116, 101, 110, 83, 116), 114, 101, 97, 109, 10, 32, 32, 32), 36, 5) in
  // T37: empty value Accept=\n -> err=5
  let s = chk_err(ap1(s_acc(s_sock_nl(clr(s))), 10), 37, 5) in
  // T38: unknown key Foo=bar\n -> err=6
  let s = chk_err(ap8(s_sock_nl(clr(s)), 70, 111, 111, 61, 98, 97, 114, 10), 38, 6) in
  // T39: invalid boolean Accept=maybe\n -> err=7
  let s = chk_err(ap2(ap4(s_acc(s_sock_nl(clr(s))), 109, 97, 121, 98), 101, 10), 39, 7) in
  // T40: invalid octal SocketMode=0999\n -> err=8
  let s = chk_err(ap1(ap4(s_smode(s_sock_nl(clr(s))), 48, 57, 57, 57), 10), 40, 8) in
  // T41: invalid octal SocketMode=77\n (len 2) -> err=8
  let s = chk_err(ap1(ap2(s_smode(s_sock_nl(clr(s))), 55, 55), 10), 41, 8) in
  // T42: MaxConnections=0\n -> err=9
  let s = chk_err(ap2(s_maxc(s_sock_nl(clr(s))), 48, 10), 42, 9) in
  // T43: ListenStream=99999\n -> err=10
  chk_err(ap2(ap4(s_ls(s_sock_nl(clr(s))), 57, 57, 57, 57), 57, 10), 43, 10);

fn sum_step(s:ints, i:int, _u:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s = w(s, 7937, ok == 1 ? (p + 1) : p) in
  w(s, 7939, ok == 0 ? i : lf);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  let s = w(s, 7936, ok) in
  let s = w(s, 7938, 44) in
  let s = w(s, 7940, ok) in
  let s = w(s, 7941, ok) in
  let s = w(s, 7942, 1) in
  w(s, 7943, 1397705521);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_d(run_c(run_b(run_a(zero_range(s, 7936, 52))))), 0));
