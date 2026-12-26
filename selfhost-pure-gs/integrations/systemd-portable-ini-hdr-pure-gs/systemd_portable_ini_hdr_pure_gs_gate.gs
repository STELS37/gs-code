// systemd portablectl(1) / org.freedesktop.portable1 portable service profile INI validator
// Pure GS static zero-libc ELF64 (2-iterate single-pass architecture, linear ints state)
//
// Sections: [Exec], [Files], [Unit], [Install]
// Allowlisted directives:
//   1: ReadOnly             (boolean: yes|no|true|false|1|0|on|off)
//   2: Bind                 (absolute path starting with '/')
//   3: BindReadOnly         (absolute path starting with '/')
//   4: TemporaryFileSystem  (absolute path starting with '/')
//   5: Environment          (non-empty containing '=' with non-empty key)
//   6: RootDirectory        (absolute path starting with '/')
//   7: Capability           (non-empty token)
//   8: DropCapability       (non-empty token)
// Comments: `#` and `;`, blank lines, LF/CRLF, doc_len in 1..512
//
// Error codes:
//   0=valid, 1=empty/oversized, 2=ctrl/DEL/bare-CR, 3=malformed section,
//   4=unknown section, 5=duplicate section, 6=key before section,
//   7=missing '=', 8=unknown key, 9=no sections, 10=invalid value, 11=duplicate key
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1015  : prev_cr, line_start, err, cur_sec, sec_cnt, gen
//   2000..2004  : seen_sec generation stamps (1..4)
//   2100..2199  : seen_key generation stamps (sec*16 + kid)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 1347375682)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;

// Trim leading/trailing horizontal whitespace
fn trim_l(s:ints, p:int, e:int) -> int =
  p >= e ? e : (is_ws(r(s,p))==1 ? (p+1 >= e ? e : (is_ws(r(s,p+1))==1 ? p+2 : p+1)) : p);

fn trim_l4(s:ints, p:int, e:int) -> int = trim_l(s, trim_l(s, p, e), e);

fn trim_r(s:ints, p:int, e:int) -> int =
  e <= p ? p : (is_ws(r(s,e-1))==1 ? e-1 : e);

fn trim_r4(s:ints, p:int, e:int) -> int = trim_r(s, p, trim_r(s, p, trim_r(s, p, trim_r(s, p, e))));

fn eq2(s:ints, p:int, a:int, b:int) -> int = (r(s,p)==a && r(s,p+1)==b) ? 1 : 0;
fn eq3(s:ints, p:int, a:int, b:int, c:int) -> int = (eq2(s,p,a,b)==1 && r(s,p+2)==c) ? 1 : 0;
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int = (eq3(s,p,a,b,c)==1 && r(s,p+3)==d) ? 1 : 0;
fn eq5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> int = (eq4(s,p,a,b,c,d)==1 && r(s,p+4)==e) ? 1 : 0;
fn eq7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (eq5(s,p,a,b,c,d,e)==1 && r(s,p+5)==f && r(s,p+6)==g) ? 1 : 0;
fn eq8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (eq7(s,p,a,b,c,d,e,f,g)==1 && r(s,p+7)==h) ? 1 : 0;

// Section ID: 1=Exec, 2=Files, 3=Unit, 4=Install, 0=unknown
fn sec_id(s:ints, p:int, n:int) -> int =
  (n == 4 && eq4(s,p,69,120,101,99)==1) ? 1 :
  (n == 5 && eq5(s,p,70,105,108,101,115)==1) ? 2 :
  (n == 4 && eq4(s,p,85,110,105,116)==1) ? 3 :
  (n == 7 && eq7(s,p,73,110,115,116,97,108,108)==1) ? 4 : 0;

// Key ID: 1..8, 0=unknown
fn key_id(s:ints, p:int, n:int) -> int =
  (n == 8 && eq8(s,p,82,101,97,100,79,110,108,121)==1) ? 1 :
  (n == 4 && eq4(s,p,66,105,110,100)==1) ? 2 :
  (n == 12 && eq8(s,p,66,105,110,100,82,101,97,100)==1 && eq4(s,p+8,79,110,108,121)==1) ? 3 :
  (n == 19 && eq8(s,p,84,101,109,112,111,114,97,114)==1 && eq8(s,p+8,121,70,105,108,101,83,121,115)==1 && eq3(s,p+16,116,101,109)==1) ? 4 :
  (n == 11 && eq8(s,p,69,110,118,105,114,111,110,109)==1 && eq3(s,p+8,101,110,116)==1) ? 5 :
  (n == 13 && eq8(s,p,82,111,111,116,68,105,114,101)==1 && eq5(s,p+8,99,116,111,114,121)==1) ? 6 :
  (n == 10 && eq8(s,p,67,97,112,97,98,105,108,105)==1 && eq2(s,p+8,116,121)==1) ? 7 :
  (n == 14 && eq8(s,p,68,114,111,112,67,97,112,97)==1 && eq4(s,p+8,98,105,108,105)==1 && eq2(s,p+12,116,121)==1) ? 8 : 0;

// Find '=' within p..e (max 32 bytes for key)
fn feq_1(s:ints, p:int, e:int, k:int) -> int =
  p + k >= e ? -1 : (r(s, p + k) == 61 ? p + k : -1);
fn feq_4(s:ints, p:int, e:int, k:int) -> int =
  let a = feq_1(s,p,e,k) in a >= 0 ? a :
  let b = feq_1(s,p,e,k+1) in b >= 0 ? b :
  let c = feq_1(s,p,e,k+2) in c >= 0 ? c :
  feq_1(s,p,e,k+3);
fn find_eq(s:ints, p:int, e:int) -> int =
  let a = feq_4(s,p,e,0) in a >= 0 ? a :
  let b = feq_4(s,p,e,4) in b >= 0 ? b :
  let c = feq_4(s,p,e,8) in c >= 0 ? c :
  let d = feq_4(s,p,e,12) in d >= 0 ? d :
  let f = feq_4(s,p,e,16) in f >= 0 ? f :
  let g = feq_4(s,p,e,20) in g >= 0 ? g :
  feq_4(s,p,e,24);

// Boolean validator: yes|no|true|false|1|0|on|off
fn is_bool(s:ints, p:int, n:int) -> int =
  (n == 1 && (r(s,p)==48 || r(s,p)==49)) ? 1 :
  (n == 2 && (eq2(s,p,110,111)==1 || eq2(s,p,111,110)==1)) ? 1 :
  (n == 3 && (eq3(s,p,121,101,115)==1 || eq3(s,p,111,102,102)==1)) ? 1 :
  (n == 4 && eq4(s,p,116,114,117,101)==1) ? 1 :
  (n == 5 && eq5(s,p,102,97,108,115,101)==1) ? 1 : 0;

// Value validator per key id
fn valid_val(s:ints, kid:int, p:int, e:int) -> int =
  let n = e - p in
  n <= 0 ? 0 :
  kid == 1 ? is_bool(s, p, n) :
  (kid == 2 || kid == 3 || kid == 4 || kid == 6) ? (r(s,p) == 47 ? 1 : 0) :
  kid == 5 ? (r(s,p) != 61 && find_eq(s, p, e) >= 0 ? 1 : 0) :
  (kid == 7 || kid == 8) ? (n >= 1 ? 1 : 0) : 0;

fn parse_section(s:ints, p:int, e:int) -> ints =
  r(s, e - 1) != 93 ? w(s, 1012, 3) :
  let ip = trim_l4(s, p + 1, e - 1) in
  let ie = trim_r4(s, ip, e - 1) in
  let in_ = ie - ip in
  in_ <= 0 ? w(s, 1012, 3) :
  let sid = sec_id(s, ip, in_) in
  sid == 0 ? w(s, 1012, 4) :
  let gen = r(s, 1015) in
  r(s, 2000 + sid) == gen ? w(s, 1012, 5) :
  let s1 = w(s, 2000 + sid, gen) in
  let s2 = w(s1, 1013, sid) in
  let sc = r(s2, 1014) in
  w(s2, 1014, sc + 1);

fn parse_kv(s:ints, p:int, e:int) -> ints =
  let sec = r(s, 1013) in
  sec == 0 ? w(s, 1012, 6) :
  let eqp = find_eq(s, p, e) in
  eqp < 0 ? w(s, 1012, 7) :
  let ke = trim_r4(s, p, eqp) in
  let kn = ke - p in
  let kid = key_id(s, p, kn) in
  kid == 0 ? w(s, 1012, 8) :
  let vp = trim_l4(s, eqp + 1, e) in
  let ve = trim_r4(s, vp, e) in
  valid_val(s, kid, vp, ve) == 0 ? w(s, 1012, 10) :
  let gen = r(s, 1015) in
  let slot = 2100 + sec * 16 + kid in
  r(s, slot) == gen ? w(s, 1012, 11) :
  w(s, slot, gen);

fn handle_line(s:ints, ls:int, le:int) -> ints =
  let p = trim_l4(s, ls, le) in
  let e = trim_r4(s, p, le) in
  p >= e ? s :
  let b0 = r(s, p) in
  (b0 == 35 || b0 == 59) ? s :
  b0 == 91 ? parse_section(s, p, e) :
  parse_kv(s, p, e);

fn end_line(s:ints, le:int, next_ls:int) -> ints =
  let s1 = handle_line(s, r(s, 1011), le) in
  w(s1, 1011, next_ls);

fn scan_byte(s:ints, i:int) -> ints =
  r(s, 1012) != 0 ? s :
  let b = r(s, i) in
  let prev_cr = r(s, 1010) in
  prev_cr == 1 ? (b == 10 ? end_line(w(s, 1010, 0), i - 1, i + 1) : w(s, 1012, 2)) :
  b == 13 ? w(s, 1010, 1) :
  b == 10 ? end_line(s, i, i + 1) :
  ((b < 32 && b != 9) || b == 127) ? w(s, 1012, 2) : s;

fn validate_doc(s:ints, n:int) -> ints =
  (n <= 0 || n > 512) ? w(s, 1012, 1) :
  let gen = r(s, 1015) + 1 in
  let a0 = w(s, 1000, n) in
  let a1 = w(a0, 1010, 0) in
  let a2 = w(a1, 1011, 0) in
  let a3 = w(a2, 1012, 0) in
  let a4 = w(a3, 1013, 0) in
  let a5 = w(a4, 1014, 0) in
  let a6 = w(a5, 1015, gen) in
  let a7 = iterate(scan_byte, n, a6) in
  r(a7, 1012) != 0 ? a7 :
  r(a7, 1010) == 1 ? w(a7, 1012, 2) :
  let a8 = handle_line(a7, r(a7, 1011), n) in
  r(a8, 1012) != 0 ? a8 :
  r(a8, 1014) == 0 ? w(a8, 1012, 9) : a8;

fn rec_res(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = validate_doc(s, n) in
  let got = r(s1, 1012) in
  let s2 = w(s1, 4200 + tid, got) in
  w(s2, 4096 + tid, got == exp ? 1 : 0);

// Byte writers
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s,p,a),p+1,b);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w2(w2(s,p,a,b),p+2,c,d);
fn w8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w4(w4(s,p,a,b,c,d),p+4,e,f,g,h);

// "[Exec]\n" (7 B)
fn wr_exec(s:ints, p:int) -> ints = w8(s,p,91,69,120,101,99,93,10,0);
// "[Files]\n" (8 B)
fn wr_files(s:ints, p:int) -> ints = w8(s,p,91,70,105,108,101,115,93,10);
// "[Unit]\n" (7 B)
fn wr_unit(s:ints, p:int) -> ints = w8(s,p,91,85,110,105,116,93,10,0);
// "[Install]\n" (10 B)
fn wr_install(s:ints, p:int) -> ints = w2(w8(s,p,91,73,110,115,116,97,108,108),p+8,93,10);
// "ReadOnly=yes\n" (13 B)
fn wr_ro_yes(s:ints, p:int) -> ints = w(w4(w8(s,p,82,101,97,100,79,110,108,121),p+8,61,121,101,115),p+12,10);
// "Bind=/a\n" (8 B)
fn wr_bind(s:ints, p:int) -> ints = w8(s,p,66,105,110,100,61,47,97,10);
// "BindReadOnly=/b\n" (16 B)
fn wr_bro(s:ints, p:int) -> ints = w8(w8(s,p,66,105,110,100,82,101,97,100),p+8,79,110,108,121,61,47,98,10);
// "TemporaryFileSystem=/t\n" (23 B)
fn wr_tmpfs(s:ints, p:int) -> ints =
  let a = w8(s,p,84,101,109,112,111,114,97,114) in
  let b = w8(a,p+8,121,70,105,108,101,83,121,115) in
  w(w2(w4(b,p+16,116,101,109,61),p+20,47,116),p+22,10);
// "Environment=A=1\n" (16 B)
fn wr_env(s:ints, p:int) -> ints = w8(w8(s,p,69,110,118,105,114,111,110,109),p+8,101,110,116,61,65,61,49,10);
// "RootDirectory=/r\n" (17 B)
fn wr_root(s:ints, p:int) -> ints = w(w8(w8(s,p,82,111,111,116,68,105,114,101),p+8,99,116,111,114,121,61,47,114),p+16,10);
// "Capability=CAP_NET\n" (19 B)
fn wr_cap(s:ints, p:int) -> ints =
  w(w2(w8(w8(s,p,67,97,112,97,98,105,108,105),p+8,116,121,61,67,65,80,95,78),p+16,69,84),p+18,10);
// "DropCapability=CAP_SYS\n" (23 B)
fn wr_dcap(s:ints, p:int) -> ints =
  let a = w8(s,p,68,114,111,112,67,97,112,97) in
  let b = w8(a,p+8,98,105,108,105,116,121,61,67) in
  w(w2(w4(b,p+16,65,80,95,83),p+20,89,83),p+22,10);

fn t00_07(s:ints) -> ints =
  // 0: [Exec]\n
  let a0 = rec_res(wr_exec(s, 0), 0, 7, 0) in
  // 1: [Files]\n
  let a1 = rec_res(wr_files(a0, 0), 1, 8, 0) in
  // 2: [Unit]\n
  let a2 = rec_res(wr_unit(a1, 0), 2, 7, 0) in
  // 3: [Install]\n
  let a3 = rec_res(wr_install(a2, 0), 3, 10, 0) in
  // 4: [Exec]\nReadOnly=yes\n
  let a4 = rec_res(wr_ro_yes(wr_exec(a3, 0), 7), 4, 20, 0) in
  // 5: [Exec]\nReadOnly=no\n (19 B)
  let a5 = rec_res(w2(w(w8(wr_exec(a4, 0),7,82,101,97,100,79,110,108,121),15,61),16,110,111), 5, 18, 0) in
  // 6: [Exec]\nReadOnly=true\n (21 B)
  let a6 = rec_res(w(w4(w8(wr_exec(a5, 0),7,82,101,97,100,79,110,108,121),15,61,116,114,117),19,101), 6, 20, 0) in
  // 7: [Exec]\nReadOnly=false\n (22 B)
  rec_res(w2(w4(w8(wr_exec(a6, 0),7,82,101,97,100,79,110,108,121),15,61,102,97,108),19,115,101), 7, 21, 0);

fn t08_15(s:ints) -> ints =
  // 8: [Exec]\nReadOnly=1\n
  let a8 = rec_res(w2(w8(wr_exec(s, 0),7,82,101,97,100,79,110,108,121),15,61,49), 8, 17, 0) in
  // 9: [Exec]\nReadOnly=0\n
  let a9 = rec_res(w2(w8(wr_exec(a8, 0),7,82,101,97,100,79,110,108,121),15,61,48), 9, 17, 0) in
  // 10: [Exec]\nReadOnly=on\n
  let a10 = rec_res(w(w2(w8(wr_exec(a9, 0),7,82,101,97,100,79,110,108,121),15,61,111),17,110), 10, 18, 0) in
  // 11: [Exec]\nReadOnly=off\n
  let a11 = rec_res(w4(w8(wr_exec(a10, 0),7,82,101,97,100,79,110,108,121),15,61,111,102,102), 11, 19, 0) in
  // 12: [Files]\nBind=/a\n
  let a12 = rec_res(wr_bind(wr_files(a11, 0), 8), 12, 16, 0) in
  // 13: [Files]\nBindReadOnly=/b\n
  let a13 = rec_res(wr_bro(wr_files(a12, 0), 8), 13, 24, 0) in
  // 14: [Files]\nTemporaryFileSystem=/t\n
  let a14 = rec_res(wr_tmpfs(wr_files(a13, 0), 8), 14, 31, 0) in
  // 15: [Exec]\nEnvironment=A=1\n
  rec_res(wr_env(wr_exec(a14, 0), 7), 15, 23, 0);

fn t16_23(s:ints) -> ints =
  // 16: [Exec]\nRootDirectory=/r\n
  let a16 = rec_res(wr_root(wr_exec(s, 0), 7), 16, 24, 0) in
  // 17: [Exec]\nCapability=CAP_NET\nDropCapability=CAP_SYS\n
  let a17 = rec_res(wr_dcap(wr_cap(wr_exec(a16, 0), 7), 26), 17, 49, 0) in
  // 18: # hdr\n; c2\n\n[Exec]\r\nReadOnly=yes\r\n
  let h0 = w8(a17, 0, 35,32,97,10,59,32,98,10) in
  let h1 = w(w8(h0, 8, 10,91,69,120,101,99,93,13), 16, 10) in
  let h2 = w8(h1, 17, 82,101,97,100,79,110,108,121) in
  let h3 = w4(h2, 25, 61,121,101,115) in
  let a18 = rec_res(w2(h3, 29, 13,10), 18, 31, 0) in
  // 19: multi-section [Unit]\n[Files]\nBind=/a\n[Exec]\nReadOnly=yes\n[Install]\n
  let m0 = wr_install(wr_ro_yes(wr_exec(wr_bind(wr_files(wr_unit(a18, 0), 7), 15), 23), 30), 43) in
  let a19 = rec_res(m0, 19, 53, 0) in
  // 20: empty -> 1
  let a20 = rec_res(a19, 20, 0, 1) in
  // 21: oversized (513) -> 1
  let a21 = rec_res(a20, 21, 513, 1) in
  // 22: NUL byte -> 2
  let a22 = rec_res(w(wr_exec(a21, 0), 2, 0), 22, 7, 2) in
  // 23: bare CR "[Exec]\r[Unit]\n" -> 2
  rec_res(w(wr_unit(w(wr_exec(a22, 0), 6, 13), 7), 13, 10), 23, 14, 2);

fn t24_31(s:ints) -> ints =
  // 24: ctrl 0x01 -> 2
  let a24 = rec_res(w(wr_exec(s, 0), 2, 1), 24, 7, 2) in
  // 25: DEL 0x7f -> 2
  let a25 = rec_res(w(wr_exec(a24, 0), 2, 127), 25, 7, 2) in
  // 26: malformed section "[Exec\n" -> 3
  let a26 = rec_res(w(wr_exec(a25, 0), 5, 10), 26, 6, 3) in
  // 27: empty section "[]\n" -> 3
  let a27 = rec_res(w4(a26, 0, 91,93,10,0), 27, 3, 3) in
  // 28: unknown section "[Foo]\n" -> 4
  let a28 = rec_res(w8(a27, 0, 91,70,111,111,93,10,0,0), 28, 6, 4) in
  // 29: unknown section "[Service]\n" -> 4
  let a29 = rec_res(w2(w8(a28, 0, 91,83,101,114,118,105,99,101), 8, 93,10), 29, 10, 4) in
  // 30: duplicate section "[Exec]\n[Exec]\n" -> 5
  let a30 = rec_res(wr_exec(wr_exec(a29, 0), 7), 30, 14, 5) in
  // 31: key before section "ReadOnly=yes\n" -> 6
  rec_res(wr_ro_yes(a30, 0), 31, 13, 6);

fn t32_39(s:ints) -> ints =
  // 32: missing '=' "[Exec]\nFooBar\n" -> 7
  let a32 = rec_res(w8(wr_exec(s, 0), 7, 70,111,111,66,97,114,10,0), 32, 14, 7) in
  // 33: unknown key "[Exec]\nBad=1\n" -> 8
  let a33 = rec_res(w8(wr_exec(a32, 0), 7, 66,97,100,61,49,10,0,0), 33, 13, 8) in
  // 34: unknown key "[Exec]\nUser=x\n" -> 8
  let a34 = rec_res(w8(wr_exec(a33, 0), 7, 85,115,101,114,61,120,10,0), 34, 14, 8) in
  // 35: comment-only -> 9
  let a35 = rec_res(w8(a34, 0, 35,32,120,10,59,32,121,10), 35, 8, 9) in
  // 36: invalid ReadOnly bool "[Exec]\nReadOnly=maybe\n" -> 10
  let b0 = w8(wr_exec(a35, 0), 7, 82,101,97,100,79,110,108,121) in
  let a36 = rec_res(w(w4(w2(b0,15,61,109),17,97,121,98,101),21,10), 36, 22, 10) in
  // 37: relative Bind path "[Files]\nBind=rel\n" -> 10
  let a37 = rec_res(w(w8(wr_files(a36, 0), 8, 66,105,110,100,61,114,101,108), 16, 10), 37, 17, 10) in
  // 38: relative RootDirectory "[Exec]\nRootDirectory=a\n" -> 10
  let c0 = w8(wr_exec(a37, 0), 7, 82,111,111,116,68,105,114,101) in
  let a38 = rec_res(w8(c0, 15, 99,116,111,114,121,61,97,10), 38, 23, 10) in
  // 39: empty Bind value "[Files]\nBind=\n" -> 10
  rec_res(w8(wr_files(a38, 0), 8, 66,105,110,100,61,10,0,0), 39, 14, 10);

fn t40_43(s:ints) -> ints =
  // 40: Environment without '=' "[Exec]\nEnvironment=FOO\n" -> 10
  let b0 = w8(wr_exec(s, 0), 7, 69,110,118,105,114,111,110,109) in
  let a40 = rec_res(w8(b0, 15, 101,110,116,61,70,79,79,10), 40, 23, 10) in
  // 41: empty Capability "[Exec]\nCapability=\n" -> 10
  let c0 = w8(wr_exec(a40, 0), 7, 67,97,112,97,98,105,108,105) in
  let a41 = rec_res(w4(c0, 15, 116,121,61,10), 41, 19, 10) in
  // 42: duplicate ReadOnly in [Exec] -> 11
  let a42 = rec_res(wr_ro_yes(wr_ro_yes(wr_exec(a41, 0), 7), 20), 42, 33, 11) in
  // 43: duplicate Bind in [Files] -> 11
  rec_res(wr_bind(wr_bind(wr_files(a42, 0), 8), 16), 43, 24, 11);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 4096 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_07(s) in
  let s1 = t08_15(s0) in
  let s2 = t16_23(s1) in
  let s3 = t24_31(s2) in
  let s4 = t32_39(s3) in
  let s5 = t40_43(s4) in
  let u0 = w(s5, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1347375682) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
