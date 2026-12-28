import "tools/gs-native-authoring/authoring_doc_contract.gs"

// tools/gs-fmt/gs_fmt.gs — Pure-GS Zero-Libc Structural Linter, Effect Auditor & Canonical Token Fingerprinter
// Migrated rd32/rd64/wr32/wr64 onto std/slice.gs (--dep std/slice.gs).
// Usage:
//   gs_fmt --selftest
//   gs_fmt check <file.gs|->
//   gs_fmt docs-check <file.gs|->       # rc17 repairable, rc18 manual diagnosis
//   gs_fmt docs-normalize <file.gs|->   # stdout-only, no source writes
// Exit codes: 0 = OK, 11..16 = lint/balance/effect error, 201 = IO/usage error

// Output helpers
/// Appends a single byte c to the output buffer at st+1024.
fn w22_gs_fmt_16aa5b_ob_put(st:int, c:int) -> int =
  let p = w22_gs_fmt_16aa5b_sget(st, 25) in
  let u = bslice_wr_b(st + 1024, p, c) in
  w22_gs_fmt_16aa5b_sset(st + (u & 0), 25, p + 1);

/// Appends four consecutive bytes a, b, c, d to the output buffer.
fn w22_gs_fmt_16aa5b_ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(st, a), b), c), d);

/// Extracts the next base-10 digit in reverse order into the scratch buffer.
fn w22_gs_fmt_16aa5b_rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = w22_gs_fmt_16aa5b_sget(st, 26) in
  let u0 = bslice_wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = w22_gs_fmt_16aa5b_sset(st + (u0 & 0), 26, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

/// Emits one reversed decimal digit into the output buffer during iterate.
fn w22_gs_fmt_16aa5b_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = w22_gs_fmt_16aa5b_sget(st, 26) in
  let ch = bslice_ub(st + 1536, cnt - 1 - i) in
  let u = w22_gs_fmt_16aa5b_ob_put(st, ch) in acc + (u & 0);

/// Formats signed integer v in decimal ASCII into the output buffer.
fn w22_gs_fmt_16aa5b_ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? w22_gs_fmt_16aa5b_ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = w22_gs_fmt_16aa5b_sset(s0, 26, 0) in
  let r0 = iterate(w22_gs_fmt_16aa5b_rev_digit_step, 22, av, s1) in
  let cnt = w22_gs_fmt_16aa5b_sget(s1 + (r0 & 0), 26) in
  let r1 = iterate(w22_gs_fmt_16aa5b_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// Emits one uppercase/lowercase hexadecimal nibble of acc into the output buffer.
fn hex_nib_step(acc:int, i:int, st:int) -> int =
  let sh = (15 - i) * 4 in
  let nib = (acc >> sh) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  let u = w22_gs_fmt_16aa5b_ob_put(st, ch) in acc + (u & 0);

/// Appends 64-bit value v as 16 hexadecimal digits to the output buffer.
fn ob_put_hex16(st:int, v:int) -> int =
  let r = iterate(hex_nib_step, 16, v, st) in st + (r & 0);

effect(write, mmap)
/// Writes the pending output buffer contents to stdout and resets length.
fn w22_gs_fmt_16aa5b_ob_flush(st:int) -> int =
  let n = w22_gs_fmt_16aa5b_sget(st, 25) in
  let w = sys_write(1, st + 1024, n) in
  w22_gs_fmt_16aa5b_sset(st + (w & 0), 25, 0);

effect(write, mmap)
/// Formats and flushes the formatter summary report with exit code rc.
fn w22_gs_fmt_16aa5b_emit_report(st:int, rc:int) -> int =
  let s0 = w22_gs_fmt_16aa5b_sset(st, 25, 0) in
  let s1 = w22_gs_fmt_16aa5b_ob_put4(s0, 71, 83, 95, 70) in
  let s2 = w22_gs_fmt_16aa5b_ob_put4(s1, 77, 84, 95, rc == 0 ? 79 : 69) in
  let s3 = rc == 0 ? w22_gs_fmt_16aa5b_ob_put(s2, 75) : w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(s2, 82), 82) in
  let s4 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s3, 32, 114, 99, 61), rc) in
  let s5 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s4, 32, 102, 110, 61), w22_gs_fmt_16aa5b_sget(s4, 14)) in
  let s6 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s5, 32, 101, 102, 61), w22_gs_fmt_16aa5b_sget(s5, 15)) in
  let s7 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s6, 32, 115, 121, 61), w22_gs_fmt_16aa5b_sget(s6, 16)) in
  let s8 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s7, 32, 116, 98, 61), w22_gs_fmt_16aa5b_sget(s7, 11)) in
  let s9 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s8, 32, 119, 115, 61), w22_gs_fmt_16aa5b_sget(s8, 12)) in
  let s10 = ob_put_hex16(w22_gs_fmt_16aa5b_ob_put4(s9, 32, 102, 112, 61), w22_gs_fmt_16aa5b_sget(s9, 17)) in
  let s11 = w22_gs_fmt_16aa5b_ob_put(s10, 10) in
  let fl = w22_gs_fmt_16aa5b_ob_flush(s11) in rc + (fl & 0);

// Selftest helpers
/// Writes four consecutive bytes a, b, c, d to buf starting at offset off.
fn buf_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = bslice_wr_b(buf, off, a) in
  let p1 = bslice_wr_b(p0, off + 1, b) in
  let p2 = bslice_wr_b(p1, off + 2, c) in
  let p3 = bslice_wr_b(p2, off + 3, d) in off + 4 + (p3 & 0);

/// Increments the selftest pass counter slot when cond equals 1.
fn w22_gs_fmt_16aa5b_st_check(st:int, cond:int) -> int =
  cond == 1 ? w22_gs_fmt_16aa5b_sset(st, 32, w22_gs_fmt_16aa5b_sget(st, 32) + 1) : w22_gs_fmt_16aa5b_sset(st, 33, w22_gs_fmt_16aa5b_sget(st, 33) + 1);

effect(write, mmap)
/// Runs the built-in formatter/linter selftest suite and reports pass count.
fn w27_fmt_run_selftest(st:int) -> int =
  let s0 = w22_gs_fmt_16aa5b_sset(w22_gs_fmt_16aa5b_sset(st, 32, 0), 33, 0) in
  let b = s0 + 4096 in
  // T1: valid fn f(x)=x+1;
  let o1 = buf_put4(b, 0, 102, 110, 32, 102) in
  let o2 = buf_put4(b, o1, 40, 120, 41, 61) in
  let o3 = buf_put4(b, o2, 120, 43, 49, 59) in
  let r1 = run_lint(s0, o3) in
  let h1 = w22_gs_fmt_16aa5b_sget(s0, 17) in
  let s1 = w22_gs_fmt_16aa5b_st_check(s0, (r1 == 0 && w22_gs_fmt_16aa5b_sget(s0, 14) == 1) ? 1 : 0) in
  // T2: comment + extra spaces -> same canonical token fingerprint
  let p1 = buf_put4(b, 0, 47, 47, 99, 10) in
  let p2 = buf_put4(b, p1, 102, 110, 32, 32) in
  let p3 = buf_put4(b, p2, 102, 40, 120, 41) in
  let p4 = buf_put4(b, p3, 61, 120, 43, 49) in
  let p5 = bslice_wr_b(b, p4, 59) in
  let r2 = run_lint(s1 + (p5 & 0), p4 + 1) in
  let s2 = w22_gs_fmt_16aa5b_st_check(s1, (r2 == 0 && w22_gs_fmt_16aa5b_sget(s1, 17) == h1) ? 1 : 0) in
  // T3: unbalanced '(' -> 12
  let q1 = buf_put4(b, 0, 102, 110, 32, 40) in
  let s3 = w22_gs_fmt_16aa5b_st_check(s2, run_lint(s2, q1) == 12 ? 1 : 0) in
  // T4: unbalanced ']' -> 13
  let q2 = buf_put4(b, 0, 91, 93, 93, 10) in
  let s4 = w22_gs_fmt_16aa5b_st_check(s3, run_lint(s3, q2) == 13 ? 1 : 0) in
  // T5: unbalanced '{' -> 14
  let q3 = buf_put4(b, 0, 123, 32, 49, 10) in
  let s5 = w22_gs_fmt_16aa5b_st_check(s4, run_lint(s4, q3) == 14 ? 1 : 0) in
  // T6: unterminated string -> 11
  let q4 = buf_put4(b, 0, 34, 97, 98, 10) in
  let s6 = w22_gs_fmt_16aa5b_st_check(s5, run_lint(s5, q4) == 11 ? 1 : 0) in
  // T7: parens inside string ignored -> 0
  let q5 = buf_put4(b, 0, 34, 40, 91, 34) in
  let s7 = w22_gs_fmt_16aa5b_st_check(s6, run_lint(s6, q5) == 0 ? 1 : 0) in
  // T8: sys_call without effect -> 16
  let u1 = buf_put4(b, 0, 115, 121, 115, 95) in
  let u2 = buf_put4(b, u1, 101, 120, 105, 116) in
  let r8 = run_lint(s7, u2) in
  let s8 = w22_gs_fmt_16aa5b_st_check(s7, (r8 == 16 && w22_gs_fmt_16aa5b_sget(s7, 16) == 1) ? 1 : 0) in
  // T9: effect + sys_exit -> 0
  let e1 = buf_put4(b, 0, 101, 102, 102, 101) in
  let e2 = buf_put4(b, e1, 99, 116, 32, 115) in
  let e3 = buf_put4(b, e2, 121, 115, 95, 101) in
  let e4 = buf_put4(b, e3, 120, 105, 116, 32) in
  let r9 = run_lint(s8, e4) in
  let s9 = w22_gs_fmt_16aa5b_st_check(s8, (r9 == 0 && w22_gs_fmt_16aa5b_sget(s8, 15) == 1 && w22_gs_fmt_16aa5b_sget(s8, 16) == 1) ? 1 : 0) in
  // T10: control byte 0x01 -> 15
  let c0 = bslice_wr_b(b, 0, 1) in
  let s10 = w22_gs_fmt_16aa5b_st_check(s9, run_lint(s9 + (c0 & 0), 1) == 15 ? 1 : 0) in
  let pass = w22_gs_fmt_16aa5b_sget(s10, 32) in
  let fail = w22_gs_fmt_16aa5b_sget(s10, 33) in
  let o0 = w22_gs_fmt_16aa5b_ob_put4(w22_gs_fmt_16aa5b_sset(s10, 25, 0), 71, 83, 95, 70) in
  let o1 = w22_gs_fmt_16aa5b_ob_put4(o0, 77, 84, 95, 84) in
  let o2 = w22_gs_fmt_16aa5b_ob_put4(o1, 69, 83, 84, 32) in
  let o3 = w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put_int(o2, pass), 47) in
  let o4 = w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put_int(o3, pass + fail), 10) in
  let fl = w22_gs_fmt_16aa5b_ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

effect(read, mmap)
/// Reads one chunk from stdin into the source buffer until EOF or capacity.
fn w22_gs_fmt_16aa5b_read_all_step(acc:int, i:int, st:int) -> int =
  w22_gs_fmt_16aa5b_sget(st, 24) != 0 ? acc :
  acc >= 1044480 ? (let u = w22_gs_fmt_16aa5b_sset(st, 24, 1) in acc + (u & 0)) :
  let fd = w22_gs_fmt_16aa5b_sget(st, 23) in
  let rem = 1044480 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, st + 4096 + acc, chunk) in
  n <= 0 ? (let u = w22_gs_fmt_16aa5b_sset(st, 24, 1) in acc + (u & 0)) : (n > chunk ? (let u = w22_gs_fmt_16aa5b_sset(st, 24, 1) in acc + (u & 0)) : acc + n);

/// Returns 1 if the NUL-terminated argument at p equals '--selftest'.
fn w22_gs_fmt_16aa5b_is_selftest_arg(p:int) -> int =
  
  (buf_u64(p, 0) == 7310580710873705773 && buf_u64(p, 3) == 32777976880196709) ? 1 : 0;


/// Read up to capacity, distinguishing true EOF from error or truncation.
effect(read,mmap) fn df_read_step(acc:int,i:int,st:int)->int =
  w22_gs_fmt_16aa5b_sget(st,24)!=0 ? acc :
  acc>=1044480 ? acc+(w22_gs_fmt_16aa5b_sset(st,24,2)&0) :
  let fd=w22_gs_fmt_16aa5b_sget(st,23),rem=1044480-acc in
  let want=rem>65536 ? 65536 : rem in
  let got=sys_read(fd,st+4096+acc,want) in
  got<0 || got>want ? acc+(w22_gs_fmt_16aa5b_sset(st,24,2)&0) :
  got==0 ? acc+(w22_gs_fmt_16aa5b_sset(st,24,1)&0) : acc+got;

/// Emit human diagnostic text from the same authoring contract used for JSON/LSP.
effect(write,mmap) fn df_report(st:int,line:int,code:int)->int =
  let sc=st+2048 in let s0=w22_gs_fmt_16aa5b_sset(st,25,0) in
  let s1=w22_gs_fmt_16aa5b_ob_put_int(s0,line) in
  let a=sys_write(2,"GS_FMT_DOCS line=",17) in
  let b=sys_write(2,s1+1024,w22_gs_fmt_16aa5b_sget(s1,25)) in
  let x=sys_write(2," WHAT: ",7) in let n1=ac_doc_diag_phrase(code,1,sc) in let w1=sys_write(2,sc,n1+(x&0)) in
  let y=sys_write(2," WHY: ",6) in let n2=ac_doc_diag_phrase(code,2,sc) in let w2=sys_write(2,sc,n2+(y&0)) in
  let z=sys_write(2," FIX: ",6) in let n3=ac_doc_diag_phrase(code,3,sc) in let w3=sys_write(2,sc,n3+(z&0)) in
  let nl=sys_write(2,"\n",1) in (a+b+w1+w2+w3+nl)&0;

/// Write the full normalized output in bounded chunks; report short writes as I/O failure.
effect(write,mmap) fn df_write_step(pos:int,i:int,c:int)->int =
  pos<0 || pos>=df_get(c,5) ? pos :
  let rem=df_get(c,5)-pos,n=rem>65536 ? 65536 : rem in
  let got=sys_write(1,df_get(c,1)+pos,n) in got<=0 || got>n ? -1 : pos+got;
/// Execute authoring check or stdout-only normalization; no on-disk mutation.
effect(write,mmap) fn df_run(st:int,n:int,mode:int)->int =
  let c=sys_mmap_rw(8192),out=sys_mmap_rw(1044480) in
  c<=0 || out<=0 ? 201 :
  let q=ac_doc_scan(c,st+4096,n,out,0) in
  df_get(q,15)!=0 ? ac_doc_diag_exit(df_get(q,15))+(df_report(st,df_get(q,16),df_get(q,15))&0) :
  mode==1 && df_get(q,13)>0 ? 17+(df_report(st,df_get(q,14),0)&0) :
  mode==1 ? (let w=sys_write(1,"GS_FMT_DOCS=PASS\n",17) in w==17 ? 0 : 201) :
  let done=iterate(df_write_step,256,0,q) in done==df_get(q,5) ? 0 : 201;


/// Recognize exact docs-check and docs-normalize without changing legacy check mode.
fn df_mode(p:int)->int =
  buf_u64(p,0)==7307199442269204324 && (buf_u64(p,8)&16777215)==27491 ? 1 :
  buf_u64(p,0)==8245930584227147620 && (buf_u64(p,8)&72057594037927935)==111576429125997 ? 2 : 0;

/// Entry point for gs_fmt: handles --selftest, check, docs-check or docs-normalize.
effect(openat, read, close, write, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(201) :
  w22_gs_fmt_16aa5b_is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = w27_fmt_run_selftest(st) in
    sys_exit(rc)
  ) :
  argc < 3 ? sys_exit(201) :
  let dm=df_mode(cli_argv_ptr(1)) in
  dm!=0 && argc!=3 ? sys_exit(201) :
  let path = cli_argv_ptr(2) in
  let is_stdin = (bslice_ub(path, 0) == 45 && bslice_ub(path, 1) == 0) ? 1 : 0 in
  let fd = is_stdin == 1 ? 0 : sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? sys_exit(201) :
  let s0 = w22_gs_fmt_16aa5b_sset(w22_gs_fmt_16aa5b_sset(st, 23, fd), 24, 0) in
  let total = dm!=0 ? iterate(df_read_step,256,0,s0) : iterate(w22_gs_fmt_16aa5b_read_all_step, 64 + (s0 & 0), 0, s0) in
  let cl = is_stdin == 0 ? sys_close(fd) : 0 in
  dm!=0 ? sys_exit(w22_gs_fmt_16aa5b_sget(s0,24)!=1 || cl!=0 ? 201 : df_run(s0,total,dm)) :
  let rc = run_lint(s0 + (cl & 0), total) in
  let em = w22_gs_fmt_16aa5b_emit_report(s0, rc) in
  sys_exit(em);
