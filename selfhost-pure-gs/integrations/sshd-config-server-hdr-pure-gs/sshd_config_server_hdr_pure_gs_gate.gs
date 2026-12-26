// sshd_config_server_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 OpenSSH server (/etc/ssh/sshd_config) directive & policy validator.
// Magic: 0x53534844 (1397966916 "SSHD"), ABI v1, 44 deterministic self-tests.
//
// Memory layout (8192 ints):
//   0..255     input bytes (max 256)
//   1024       in_len
//   1025       err (0=ok, 1=ctrl/cr, 2=len/empty, 3=unk_dir, 4=no_val, 5=bad_enum, 6=bad_num, 7=shell_meta)
//   1026       mode (0=start, 1=cmt, 2=key, 3=aft_key, 4=val, 5=saw_cr)
//   1027       klen
//   1028       n_rules
//   1029       n_comments
//   1030       khash (poly hash mod 2^29, lowercased)
//   1031       vlen
//   1032       vhash (poly hash mod 2^29, lowercased)
//   1033       vnum (decimal accumulator)
//   1034       prev_mode (saved on CR)
//   1035       kind (1=port, 2=addr, 3=root, 4=yn, 5=list, 6=maxauth, 7=int, 8=tcpfwd, 9=subsys, 10=match)
//   1036       v_is_num (1 if all chars seen in val so far are '0'..'9')
//   1037       v_trail_ws (1 if whitespace seen after first val token)
//   1038       n_match
//   7936..7943 result header: (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver, magic)
//   7944..7987 per-test pass flags (0/1)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_bad(b:int) -> int = (b != 9 && b != 10 && b != 13 && (b < 32 || b >= 127)) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn to_lo(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn is_meta(b:int) -> int =
  (b == 59 || b == 124 || b == 38 || b == 96 || b == 36 || b == 60 || b == 62) ? 1 : 0;
fn h_step(h:int, b:int) -> int = (h * 31 + to_lo(b)) % 536870912;

fn fail(s:ints, code:int) -> ints =
  r(s, 1025) == 0 ? w(s, 1025, code) : s;

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn key_kind(kl:int, kh:int) -> int =
  (kl == 4 && kh == 3446913) ? 1 :
  (kl == 13 && kh == 411029581) ? 2 :
  (kl == 15 && kh == 429364748) ? 3 :
  (kl == 22 && kh == 293433811) ? 4 :
  (kl == 20 && kh == 493778234) ? 4 :
  (kl == 20 && kh == 395866982) ? 4 :
  (kl == 28 && kh == 445707405) ? 4 :
  (kl == 13 && kh == 174603669) ? 4 :
  (kl == 10 && kh == 289181791) ? 5 :
  (kl == 11 && kh == 510141021) ? 5 :
  (kl == 12 && kh == 200451597) ? 6 :
  (kl == 14 && kh == 435604796) ? 7 :
  (kl == 19 && kh == 179121831) ? 7 :
  (kl == 19 && kh == 310431703) ? 7 :
  (kl == 18 && kh == 369895669) ? 8 :
  (kl == 9 && kh == 535199855) ? 9 :
  (kl == 5 && kh == 103668165) ? 10 :
  0;

fn is_yn(vl:int, vh:int) -> int =
  ((vl == 3 && vh == 119527) || (vl == 2 && vh == 3521)) ? 1 : 0;

fn is_root(vl:int, vh:int) -> int =
  (is_yn(vl, vh) == 1 ||
   (vl == 17 && vh == 384283337) ||
   (vl == 20 && vh == 455303133)) ? 1 : 0;

fn is_tcpfwd(vl:int, vh:int) -> int =
  (is_yn(vl, vh) == 1 ||
   (vl == 3 && vh == 96673) ||
   (vl == 5 && vh == 103145323) ||
   (vl == 6 && vh == 139130950)) ? 1 : 0;

fn chk_val_err(kind:int, vl:int, vh:int, vnum:int, vdig:int) -> int =
  kind == 1 ? ((vdig == 1 && vl > 0 && vnum >= 1 && vnum <= 65535) ? 0 : 6) :
  kind == 3 ? (is_root(vl, vh) == 1 ? 0 : 5) :
  kind == 4 ? (is_yn(vl, vh) == 1 ? 0 : 5) :
  kind == 6 ? ((vdig == 1 && vl > 0 && vnum >= 1 && vnum <= 100) ? 0 : 6) :
  kind == 7 ? ((vdig == 1 && vl > 0 && vnum >= 0 && vnum <= 86400) ? 0 : 6) :
  kind == 8 ? (is_tcpfwd(vl, vh) == 1 ? 0 : 5) :
  0;

fn fin_key(s:ints, is_eol:int) -> ints =
  let k = key_kind(r(s, 1027), r(s, 1030)) in
  k == 0 ? fail(s, 3) :
  is_eol == 1 ? fail(s, 4) :
  w(w(w(w(w(w(w(s, 1035, k), 1031, 0), 1032, 0), 1033, 0), 1036, 1), 1037, 0), 1026, 3);

fn fin_val(s:ints) -> ints =
  let k = r(s, 1035) in
  let e = chk_val_err(k, r(s, 1031), r(s, 1032), r(s, 1033), r(s, 1036)) in
  e != 0 ? fail(s, e) :
  w(inc(k == 10 ? inc(s, 1038) : s, 1028), 1026, 0);

fn fin_line(s:ints, m:int) -> ints =
  m == 0 ? w(s, 1026, 0) :
  m == 1 ? w(inc(s, 1029), 1026, 0) :
  m == 2 ? fin_key(s, 1) :
  m == 3 ? fail(s, 4) :
  m == 4 ? fin_val(s) :
  fail(s, 1);

fn on_start(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 35 ? w(s, 1026, 1) :
  w(w(w(s, 1027, 1), 1030, h_step(0, b)), 1026, 2);

fn on_key(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? fin_key(s, 0) :
  w(w(s, 1027, r(s, 1027) + 1), 1030, h_step(r(s, 1030), b));

fn on_val_push(s:ints, b:int) -> ints =
  let vn = r(s, 1033) in
  let vd = r(s, 1036) in
  let isd = is_dig(b) in
  let nvn = (isd == 1 && vn < 100000) ? (vn * 10 + (b - 48)) : 100001 in
  w(w(w(w(s, 1031, r(s, 1031) + 1), 1032, h_step(r(s, 1032), b)), 1033, nvn), 1036, (vd == 1 && isd == 1) ? 1 : 0);

fn on_aft_key(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  is_meta(b) == 1 ? fail(s, 7) :
  on_val_push(w(s, 1026, 4), b);

fn on_val(s:ints, b:int) -> ints =
  is_meta(b) == 1 ? fail(s, 7) :
  is_ws(b) == 1 ? w(s, 1037, 1) :
  r(s, 1037) == 1 ? w(s, 1036, 0) :
  on_val_push(s, b);

fn dispatch(s:ints, m:int, b:int) -> ints =
  m == 5 ? (b == 10 ? fin_line(s, r(s, 1034)) : fail(s, 1)) :
  is_bad(b) == 1 ? fail(s, 1) :
  b == 13 ? w(w(s, 1034, m), 1026, 5) :
  b == 10 ? fin_line(s, m) :
  m == 0 ? on_start(s, b) :
  m == 1 ? s :
  m == 2 ? on_key(s, b) :
  m == 3 ? on_aft_key(s, b) :
  on_val(s, b);

fn step_byte(s:ints, i:int, _u:int) -> ints =
  (i >= r(s, 1024) || r(s, 1025) != 0) ? s :
  dispatch(s, r(s, 1026), r(s, i));

fn reset_state(s:ints, n:int) -> ints =
  w(zero_range(s, 1024, 16), 1024, n);

fn chk_nonempty(s:ints) -> ints =
  r(s, 1025) != 0 ? s : (r(s, 1028) == 0 ? fail(s, 2) : s);

fn fin_eof(s:ints) -> ints =
  chk_nonempty(r(s, 1025) != 0 ? s : fin_line(s, r(s, 1026)));

fn run_validate(s:ints) -> ints =
  fin_eof(iterate(step_byte, 256, s, 0));

fn val_len(s:ints, n:int) -> ints =
  (n <= 0 || n > 256) ? fail(s, 2) : run_validate(s);

fn validate_sshd(s:ints, n:int) -> ints =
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

// Reusable ASCII builders
fn s_port(s:ints) -> ints = ap4(s, 80, 111, 114, 116);
fn s_root(s:ints) -> ints = ap8(ap8(s, 80, 101, 114, 109, 105, 116, 82, 111), 111, 116, 76, 111, 103, 105, 110, 32);
fn s_auth(s:ints) -> ints = ap8(ap8(s, 65, 117, 116, 104, 101, 110, 116, 105), 99, 97, 116, 105, 111, 110, 32, 0);
fn s_passauth(s:ints) -> ints =
  ap4(ap8(ap8(ap4(s, 80, 97, 115, 115), 119, 111, 114, 100, 65, 117, 116, 104), 101, 110, 116, 105, 99, 97, 116, 105), 111, 110, 32, 32);
fn s_pubauth(s:ints) -> ints =
  ap8(ap8(ap4(s, 80, 117, 98, 107), 101, 121, 65, 117, 116, 104, 101, 110), 116, 105, 99, 97, 116, 105, 111, 110);
fn s_emppass(s:ints) -> ints =
  ap8(ap8(ap4(s, 80, 101, 114, 109), 105, 116, 69, 109, 112, 116, 121, 80), 97, 115, 115, 119, 111, 114, 100, 115);
fn s_kbd(s:ints) -> ints =
  ap8(ap8(ap8(ap4(s, 75, 98, 100, 73), 110, 116, 101, 114, 97, 99, 116, 105), 118, 101, 65, 117, 116, 104, 101, 110), 116, 105, 99, 97, 116, 105, 111, 110);
fn s_laddr(s:ints) -> ints =
  ap8(ap4(s, 76, 105, 115, 116), 101, 110, 65, 100, 100, 114, 101, 115);
fn s_allowu(s:ints) -> ints =
  ap2(ap8(s, 65, 108, 108, 111, 119, 85, 115, 101), 114, 115);
fn s_allowg(s:ints) -> ints =
  ap1(ap2(ap8(s, 65, 108, 108, 111, 119, 71, 114, 111), 117, 112), 115);
fn s_maxa(s:ints) -> ints =
  ap4(ap8(s, 77, 97, 120, 65, 117, 116, 104, 84), 114, 105, 101, 115);
fn s_tcpfwd(s:ints) -> ints =
  ap2(ap8(ap8(s, 65, 108, 108, 111, 119, 84, 99, 112), 70, 111, 114, 119, 97, 114, 100, 105), 110, 103);
fn s_yes(s:ints) -> ints = ap4(s, 121, 101, 115, 10);
fn s_no(s:ints) -> ints = ap2(ap1(s, 110), 111, 10);
fn s_alice(s:ints) -> ints = ap4(ap1(s, 97), 108, 105, 99, 101);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, 1025) == want ? 1 : 0);
fn rec_ok(s:ints, idx:int, want_rules:int) -> ints =
  w(s, 7944 + idx, (r(s, 1025) == 0 && r(s, 1028) == want_rules) ? 1 : 0);
fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_err(validate_sshd(s, r(s, 1024)), idx, want);
fn chk_ok(s:ints, idx:int, want_rules:int) -> ints =
  rec_ok(validate_sshd(s, r(s, 1024)), idx, want_rules);

fn run_a(s:ints) -> ints =
  // T0: Port 22\n
  let s = chk_ok(ap4(s_port(clr(s)), 32, 50, 50, 10), 0, 1) in
  // T1: Port 22\nPermitRootLogin no\n (2 rules)
  let s = chk_ok(s_no(s_root(ap4(s_port(clr(s)), 32, 50, 50, 10))), 1, 2) in
  // T2: port 65535\n (lowercase + max port)
  let s = chk_ok(ap4(ap2(ap1(ap4(clr(s), 112, 111, 114, 116), 32), 54, 53), 53, 51, 53, 10), 2, 1) in
  // T3: ListenAddress 0.0.0.0\n
  let s = chk_ok(ap8(ap2(s_laddr(clr(s)), 115, 32), 48, 46, 48, 46, 48, 46, 48, 10), 3, 1) in
  // T4: leading ws + ListenAddress ::1 (no trailing LF)
  let s = chk_ok(ap4(ap2(s_laddr(ap2(clr(s), 32, 9)), 115, 32), 58, 58, 49, 32), 4, 1) in
  // T5: PermitRootLogin no\n
  let s = chk_ok(s_no(s_root(clr(s))), 5, 1) in
  // T6: PermitRootLogin yes\n
  let s = chk_ok(s_yes(s_root(clr(s))), 6, 1) in
  // T7: PermitRootLogin prohibit-password\n
  let s = chk_ok(ap2(ap8(ap8(s_root(clr(s)), 112, 114, 111, 104, 105, 98, 105, 116), 45, 112, 97, 115, 115, 119, 111, 114), 100, 10), 7, 1) in
  // T8: PermitRootLogin forced-commands-only\n
  let s = chk_ok(ap1(ap4(ap8(ap8(s_root(clr(s)), 102, 111, 114, 99, 101, 100, 45, 99), 111, 109, 109, 97, 110, 100, 115, 45), 111, 110, 108, 121), 10), 8, 1) in
  // T9: PasswordAuthentication no\n
  let s = chk_ok(s_no(s_passauth(clr(s))), 9, 1) in
  // T10: PubkeyAuthentication yes\n
  chk_ok(s_yes(ap1(s_pubauth(clr(s)), 32)), 10, 1);

fn run_b(s:ints) -> ints =
  // T11: PermitEmptyPasswords no\n
  let s = chk_ok(s_no(ap1(s_emppass(clr(s)), 32)), 11, 1) in
  // T12: KbdInteractiveAuthentication no\n
  let s = chk_ok(s_no(ap1(s_kbd(clr(s)), 32)), 12, 1) in
  // T13: AllowUsers alice bob\n
  let s = chk_ok(ap4(ap1(s_alice(ap1(s_allowu(clr(s)), 32)), 32), 98, 111, 98, 10), 13, 1) in
  // T14: AllowGroups sshusers\n
  let s = chk_ok(ap1(ap8(ap1(s_allowg(clr(s)), 32), 115, 115, 104, 117, 115, 101, 114, 115), 10), 14, 1) in
  // T15: MaxAuthTries 1\n
  let s = chk_ok(ap2(ap1(s_maxa(clr(s)), 32), 49, 10), 15, 1) in
  // T16: MaxAuthTries 100\n
  let s = chk_ok(ap4(ap1(s_maxa(clr(s)), 32), 49, 48, 48, 10), 16, 1) in
  // T17: LoginGraceTime 60\n
  let s = chk_ok(ap4(ap8(ap8(clr(s), 76, 111, 103, 105, 110, 71, 114, 97), 99, 101, 84, 105, 109, 101, 32, 54), 48, 10, 32, 10), 17, 1) in
  // T18: ClientAliveInterval 300\n
  let s = chk_ok(ap8(ap8(ap8(clr(s), 67, 108, 105, 101, 110, 116, 65, 108), 105, 118, 101, 73, 110, 116, 101, 114), 118, 97, 108, 32, 51, 48, 48, 10), 18, 1) in
  // T19: ClientAliveCountMax 3\n
  let s = chk_ok(ap2(ap4(ap8(ap8(clr(s), 67, 108, 105, 101, 110, 116, 65, 108), 105, 118, 101, 67, 111, 117, 110, 116), 77, 97, 120, 32), 51, 10), 19, 1) in
  // T20: X11Forwarding no\n
  let s = chk_ok(s_no(ap2(ap4(ap8(clr(s), 88, 49, 49, 70, 111, 114, 119, 97), 114, 100, 105, 110), 103, 32)), 20, 1) in
  // T21: AllowTcpForwarding no\n
  chk_ok(s_no(ap1(s_tcpfwd(clr(s)), 32)), 21, 1);

fn run_c(s:ints) -> ints =
  // T22: AllowTcpForwarding local\n
  let s = chk_ok(ap2(ap4(ap1(s_tcpfwd(clr(s)), 32), 108, 111, 99, 97), 108, 10), 22, 1) in
  // T23: Subsystem sftp /usr/lib/sftp-server\n
  let s = chk_ok(ap8(ap8(ap8(ap4(clr(s), 83, 117, 98, 115), 121, 115, 116, 101, 109, 32, 115, 102), 116, 112, 32, 47, 117, 115, 114, 47), 108, 105, 98, 47, 115, 102, 116, 112), 23, 1) in
  // T24: Match User alice\n
  let s = chk_ok(ap1(s_alice(ap4(ap8(clr(s), 77, 97, 116, 99, 104, 32, 85, 115), 101, 114, 32, 32)), 10), 24, 1) in
  // T25: # c\r\nPort 22\r\n\r\n
  let s = chk_ok(ap4(ap4(s_port(ap4(clr(s), 35, 99, 13, 10)), 32, 50, 50, 13), 10, 13, 10, 32), 25, 1) in
  // T26: empty -> err=2
  let s = chk_err(clr(s), 26, 2) in
  // T27: oversized (257) -> err=2
  let s = rec_err(validate_sshd(s, 257), 27, 2) in
  // T28: comments only -> err=2
  let s = chk_err(ap4(clr(s), 35, 32, 104, 10), 28, 2) in
  // T29: bad control byte 0x07 -> err=1
  let s = chk_err(ap4(s_port(clr(s)), 32, 7, 50, 10), 29, 1) in
  // T30: DEL 0x7f in comment -> err=1
  let s = chk_err(ap4(clr(s), 35, 127, 10, 32), 30, 1) in
  // T31: bare CR -> err=1
  let s = chk_err(ap4(s_port(clr(s)), 13, 32, 50, 10), 31, 1) in
  // T32: unknown directive FooBar yes\n -> err=3
  chk_err(s_yes(ap8(clr(s), 70, 111, 111, 66, 97, 114, 32, 32)), 32, 3);

fn run_d(s:ints) -> ints =
  // T33: missing value Port\n -> err=4
  let s = chk_err(ap1(s_port(clr(s)), 10), 33, 4) in
  // T34: missing value AllowUsers   \n -> err=4
  let s = chk_err(ap4(s_allowu(clr(s)), 32, 32, 32, 10), 34, 4) in
  // T35: invalid PermitRootLogin maybe\n -> err=5
  let s = chk_err(ap2(ap4(s_root(clr(s)), 109, 97, 121, 98), 101, 10), 35, 5) in
  // T36: invalid PasswordAuthentication true\n -> err=5
  let s = chk_err(ap1(ap4(s_passauth(clr(s)), 116, 114, 117, 101), 10), 36, 5) in
  // T37: invalid AllowTcpForwarding maybe\n -> err=5
  let s = chk_err(ap2(ap4(ap1(s_tcpfwd(clr(s)), 32), 109, 97, 121, 98), 101, 10), 37, 5) in
  // T38: Port 0\n -> err=6
  let s = chk_err(ap2(ap1(s_port(clr(s)), 32), 48, 10), 38, 6) in
  // T39: Port 65536\n -> err=6
  let s = chk_err(ap4(ap2(ap1(s_port(clr(s)), 32), 54, 53), 53, 51, 54, 10), 39, 6) in
  // T40: Port 22a\n -> err=6
  let s = chk_err(ap4(ap1(s_port(clr(s)), 32), 50, 50, 97, 10), 40, 6) in
  // T41: MaxAuthTries 0\n -> err=6
  let s = chk_err(ap2(ap1(s_maxa(clr(s)), 32), 48, 10), 41, 6) in
  // T42: MaxAuthTries 101\n -> err=6
  let s = chk_err(ap4(ap1(s_maxa(clr(s)), 32), 49, 48, 49, 10), 42, 6) in
  // T43: shell metacharacter AllowUsers alice;id\n -> err=7
  chk_err(ap4(s_alice(ap1(s_allowu(clr(s)), 32)), 59, 105, 100, 10), 43, 7);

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
  w(s, 7943, 1397966916);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_d(run_c(run_b(run_a(zero_range(s, 7936, 52))))), 0));
