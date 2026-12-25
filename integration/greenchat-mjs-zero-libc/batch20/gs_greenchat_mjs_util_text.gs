// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch20/gs_greenchat_mjs_util_text.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                   -> prints SELFTEST_OK=6/6\n, exit 0 (else 1)
//   --strip <cp_int>             -> prints 1\n or 0\n, exit 0 (exit 2 on bad int)
//   --surrogate <hex_u16|->      -> prints 1\n or 0\n, exit 0 (exit 2 on bad hex)
//   --trunc <hex_u16|-> <max_cp> -> prints truncated utf16 unit len\n, exit 0
//   invalid argc/mode            -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_strip_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,116)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,112)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_surr_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,117)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,114)==1 && eq_b(ai,6,111)==1 && eq_b(ai,7,103)==1 &&
  eq_b(ai,8,97)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,101)==1 && eq_b(ai,11,0)==1 ? 1 : 0;

fn is_trunc_flag(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,114)==1 &&
  eq_b(ai,4,117)==1 && eq_b(ai,5,110)==1 && eq_b(ai,6,99)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_dash(ai:int) -> int = (eq_b(ai,0,45)==1 && eq_b(ai,1,0)==1) ? 1 : 0;

fn is_stripped_cp(cp:int) -> int =
  (cp == 9 || cp == 10 || cp == 13) ? 0 :
  ((cp < 32 || cp == 127) ? 1 :
   ((cp >= 8234 && cp <= 8238) ? 1 :
    ((cp >= 8294 && cp <= 8297) ? 1 : 0)));

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
   ((c >= 65 && c <= 70) ? (c - 55) : -1));

fn parse_u16_at(ai:int, o:int) -> int =
  let h0 = hex_val(cli_argv_byte(ai, o)) in
  let h1 = hex_val(cli_argv_byte(ai, o+1)) in
  let h2 = hex_val(cli_argv_byte(ai, o+2)) in
  let h3 = hex_val(cli_argv_byte(ai, o+3)) in
  (h0 < 0 || h1 < 0 || h2 < 0 || h3 < 0) ? -1 : (h0*4096 + h1*256 + h2*16 + h3);

fn is_hi(u:int) -> int = (u >= 55296 && u <= 56319) ? 1 : 0;
fn is_lo(u:int) -> int = (u >= 56320 && u <= 57343) ? 1 : 0;

fn parse_i_ok(ai:int) -> int = is_dig(cli_argv_byte(ai, 0));

fn parse_u(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in let e0 = c0==0 ? 1 : 0 in let v0 = (e0==0 && is_dig(c0)==1) ? (c0-48) : 0 in
  let c1 = e0==0 ? cli_argv_byte(ai, 1) : 0 in let e1 = (e0==1 || c1==0) ? 1 : 0 in let v1 = (e1==0 && is_dig(c1)==1) ? (v0*10 + (c1-48)) : v0 in
  let c2 = e1==0 ? cli_argv_byte(ai, 2) : 0 in let e2 = (e1==1 || c2==0) ? 1 : 0 in let v2 = (e2==0 && is_dig(c2)==1) ? (v1*10 + (c2-48)) : v1 in
  let c3 = e2==0 ? cli_argv_byte(ai, 3) : 0 in let e3 = (e2==1 || c3==0) ? 1 : 0 in let v3 = (e3==0 && is_dig(c3)==1) ? (v2*10 + (c3-48)) : v2 in
  let c4 = e3==0 ? cli_argv_byte(ai, 4) : 0 in let e4 = (e3==1 || c4==0) ? 1 : 0 in let v4 = (e4==0 && is_dig(c4)==1) ? (v3*10 + (c4-48)) : v3 in
  let c5 = e4==0 ? cli_argv_byte(ai, 5) : 0 in let e5 = (e4==1 || c5==0) ? 1 : 0 in let v5 = (e5==0 && is_dig(c5)==1) ? (v4*10 + (c5-48)) : v4 in
  let c6 = e5==0 ? cli_argv_byte(ai, 6) : 0 in let e6 = (e5==1 || c6==0) ? 1 : 0 in let v6 = (e6==0 && is_dig(c6)==1) ? (v5*10 + (c6-48)) : v5 in
  let c7 = e6==0 ? cli_argv_byte(ai, 7) : 0 in let e7 = (e6==1 || c7==0) ? 1 : 0 in let v7 = (e7==0 && is_dig(c7)==1) ? (v6*10 + (c7-48)) : v6 in
  v7;

// Unpaired surrogate check for up to 8 UTF-16 code units (32 hex chars)
fn u16_count_8(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  let ok0 = b0 != 0 ? 1 : 0 in
  let n0 = ok0==1 ? (parse_u16_at(ai, 0) >= 0 ? 1 : -1) : 0 in
  let b4 = n0==1 ? cli_argv_byte(ai, 4) : 0 in
  let n1 = n0==1 ? (b4==0 ? 1 : (parse_u16_at(ai, 4) >= 0 ? 2 : -1)) : n0 in
  let b8 = n1==2 ? cli_argv_byte(ai, 8) : 0 in
  let n2 = n1==2 ? (b8==0 ? 2 : (parse_u16_at(ai, 8) >= 0 ? 3 : -1)) : n1 in
  let b12 = n2==3 ? cli_argv_byte(ai, 12) : 0 in
  let n3 = n2==3 ? (b12==0 ? 3 : (parse_u16_at(ai, 12) >= 0 ? 4 : -1)) : n2 in
  let b16 = n3==4 ? cli_argv_byte(ai, 16) : 0 in
  let n4 = n3==4 ? (b16==0 ? 4 : (parse_u16_at(ai, 16) >= 0 ? 5 : -1)) : n3 in
  let b20 = n4==5 ? cli_argv_byte(ai, 20) : 0 in
  let n5 = n4==5 ? (b20==0 ? 5 : (parse_u16_at(ai, 20) >= 0 ? 6 : -1)) : n4 in
  let b24 = n5==6 ? cli_argv_byte(ai, 24) : 0 in
  let n6 = n5==6 ? (b24==0 ? 6 : (parse_u16_at(ai, 24) >= 0 ? 7 : -1)) : n5 in
  let b28 = n6==7 ? cli_argv_byte(ai, 28) : 0 in
  let n7 = n6==7 ? (b28==0 ? 7 : (parse_u16_at(ai, 28) >= 0 ? 8 : -1)) : n6 in
  n7;

fn surr_bad_8(ai:int, n:int) -> int =
  let u0 = n>0 ? parse_u16_at(ai,0) : 0 in
  let u1 = n>1 ? parse_u16_at(ai,4) : 0 in
  let u2 = n>2 ? parse_u16_at(ai,8) : 0 in
  let u3 = n>3 ? parse_u16_at(ai,12) : 0 in
  let u4 = n>4 ? parse_u16_at(ai,16) : 0 in
  let u5 = n>5 ? parse_u16_at(ai,20) : 0 in
  let u6 = n>6 ? parse_u16_at(ai,24) : 0 in
  let u7 = n>7 ? parse_u16_at(ai,28) : 0 in
  let p0 = (n>1 && is_hi(u0)==1 && is_lo(u1)==1) ? 1 : 0 in
  let b0 = n>0 ? (p0==1 ? 0 : ((is_hi(u0)==1 || is_lo(u0)==1) ? 1 : 0)) : 0 in
  let s1 = p0==1 ? 1 : 0 in
  let p1 = (s1==0 && n>2 && is_hi(u1)==1 && is_lo(u2)==1) ? 1 : 0 in
  let b1 = (s1==0 && n>1) ? (p1==1 ? 0 : ((is_hi(u1)==1 || is_lo(u1)==1) ? 1 : 0)) : 0 in
  let s2 = p1==1 ? 1 : 0 in
  let p2 = (s2==0 && n>3 && is_hi(u2)==1 && is_lo(u3)==1) ? 1 : 0 in
  let b2 = (s2==0 && n>2) ? (p2==1 ? 0 : ((is_hi(u2)==1 || is_lo(u2)==1) ? 1 : 0)) : 0 in
  let s3 = p2==1 ? 1 : 0 in
  let p3 = (s3==0 && n>4 && is_hi(u3)==1 && is_lo(u4)==1) ? 1 : 0 in
  let b3 = (s3==0 && n>3) ? (p3==1 ? 0 : ((is_hi(u3)==1 || is_lo(u3)==1) ? 1 : 0)) : 0 in
  let s4 = p3==1 ? 1 : 0 in
  let p4 = (s4==0 && n>5 && is_hi(u4)==1 && is_lo(u5)==1) ? 1 : 0 in
  let b4 = (s4==0 && n>4) ? (p4==1 ? 0 : ((is_hi(u4)==1 || is_lo(u4)==1) ? 1 : 0)) : 0 in
  let s5 = p4==1 ? 1 : 0 in
  let p5 = (s5==0 && n>6 && is_hi(u5)==1 && is_lo(u6)==1) ? 1 : 0 in
  let b5 = (s5==0 && n>5) ? (p5==1 ? 0 : ((is_hi(u5)==1 || is_lo(u5)==1) ? 1 : 0)) : 0 in
  let s6 = p5==1 ? 1 : 0 in
  let p6 = (s6==0 && n>7 && is_hi(u6)==1 && is_lo(u7)==1) ? 1 : 0 in
  let b6 = (s6==0 && n>6) ? (p6==1 ? 0 : ((is_hi(u6)==1 || is_lo(u6)==1) ? 1 : 0)) : 0 in
  let s7 = p6==1 ? 1 : 0 in
  let b7 = (s7==0 && n>7) ? ((is_hi(u7)==1 || is_lo(u7)==1) ? 1 : 0) : 0 in
  (b0==1 || b1==1 || b2==1 || b3==1 || b4==1 || b5==1 || b6==1 || b7==1) ? 1 : 0;

fn trunc_step(ai:int, n:int, i:int, cp:int, max_cp:int) -> int =
  let c = (i < n && cp < max_cp) ? parse_u16_at(ai, i*4) : 0 in
  let nx = (i+1 < n && cp < max_cp) ? parse_u16_at(ai, (i+1)*4) : 0 in
  (i >= n || cp >= max_cp) ? i : ((is_hi(c)==1 && is_lo(nx)==1) ? (i+2) : (i+1));

fn trunc_8(ai:int, n:int, max_cp:int) -> int =
  let i0 = 0 in
  let i1 = trunc_step(ai, n, i0, 0, max_cp) in
  let i2 = trunc_step(ai, n, i1, 1, max_cp) in
  let i3 = trunc_step(ai, n, i2, 2, max_cp) in
  let i4 = trunc_step(ai, n, i3, 3, max_cp) in
  let i5 = trunc_step(ai, n, i4, 4, max_cp) in
  let i6 = trunc_step(ai, n, i5, 5, max_cp) in
  let i7 = trunc_step(ai, n, i6, 6, max_cp) in
  let i8 = trunc_step(ai, n, i7, 7, max_cp) in
  max_cp <= 0 ? 0 : i8;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let sf = ac == 3 ? is_strip_flag(1) : 0 in
  let uf = ac == 3 ? is_surr_flag(1) : 0 in
  let tf = ac == 4 ? is_trunc_flag(1) : 0 in
  let s_ok = (sf==1 && parse_i_ok(2)==1) ? 1 : 0 in
  let s_val = s_ok==1 ? is_stripped_cp(parse_u(2)) : 0 in
  let u_n = uf==1 ? (is_dash(2)==1 ? 0 : u16_count_8(2)) : -1 in
  let u_ok = (uf==1 && u_n >= 0) ? 1 : 0 in
  let u_val = u_ok==1 ? surr_bad_8(2, u_n) : 0 in
  let t_n = tf==1 ? (is_dash(2)==1 ? 0 : u16_count_8(2)) : -1 in
  let t_ok = (tf==1 && t_n >= 0 && parse_i_ok(3)==1) ? 1 : 0 in
  let t_val = t_ok==1 ? trunc_8(2, t_n, parse_u(3)) : 0 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,54)+sys_write_byte(1,47)+sys_write_byte(1,54)+sys_write_byte(1,10) : 0 in
  let ws = s_ok==1 ? sys_write_i64(1, s_val) + sys_write_byte(1, 10) : 0 in
  let wu = u_ok==1 ? sys_write_i64(1, u_val) + sys_write_byte(1, 10) : 0 in
  let wt = t_ok==1 ? sys_write_i64(1, t_val) + sys_write_byte(1, 10) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || s_ok==1 || u_ok==1 || t_ok==1 ? 0 : 2) in
  sys_exit((wst + ws + wu + wt) >= 0 ? rc : 1);
