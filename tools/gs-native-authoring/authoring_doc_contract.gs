import "std/slice.gs"

// Canonical authoring contract v1 shared by native formatter and preview frontends.
/// Loads the 64-bit formatter state slot at index slot from st.
fn w22_gs_fmt_16aa5b_sget(st:int, slot:int) -> int = buf_u64(st, slot * 8);
/// Stores value v into the 64-bit formatter state slot at index slot in st.
fn w22_gs_fmt_16aa5b_sset(st:int, slot:int, v:int) -> int = (st + (buf_set_u64(st, slot * 8, v) & 0));

// Slots (0..29):
// 0: len, 1: err_code, 2: line, 3: col, 4: paren_d, 5: brack_d, 6: brace_d
// 7: in_str, 8: esc, 9: in_cmt, 10: prev_slash, 11: tab_cnt, 12: trail_ws
// 13: ctrl_cnt, 14: fn_cnt, 15: eff_cnt, 16: sys_cnt, 17: tok_hash
// 18: prev_ws, 19: line_ws_run, 20: id_len, 21: id_h0, 22: id_h1
// 23: fd, 24: read_done, 25: out_pos, 26: rev_cnt
// 32: st_pass, 33: st_fail

/// Zeroes a single formatter state slot at index i during state reset.
fn reset_step(acc:int, i:int, st:int) -> int =
  let u = w22_gs_fmt_16aa5b_sset(st, i, 0) in acc + (u & 0);

/// Resets all formatter state slots to defaults with line counter initialized to 1.
fn reset_state(st:int) -> int =
  let u0 = iterate(reset_step, 30, 0, st) in
  let u1 = w22_gs_fmt_16aa5b_sset(st + (u0 & 0), 2, 1) in
  w22_gs_fmt_16aa5b_sset(u1, 17, 1469598103934665603);

/// Folds one byte b into the 62-bit FNV-1a running hash h.
fn w22_gs_fmt_16aa5b_fnv_step(h:int, b:int) -> int =
  let x = h ^ (b & 255) in
  (x * 1099511628211) & 4611686018427387903;

/// Returns 1 if byte c can start a GS identifier (ASCII letter or underscore).
/// Returns 1 if byte c can continue a GS identifier (alphanumeric or underscore).
fn gfw16_is_ident_char(c:int) -> int =
  (bslice_is_alpha_us(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Finalizes the current identifier token hash and updates formatter stats.
fn flush_ident(st:int) -> int =
  let ilen = w22_gs_fmt_16aa5b_sget(st, 20) in
  ilen == 0 ? st :
  let h0 = w22_gs_fmt_16aa5b_sget(st, 21) in
  let h1 = w22_gs_fmt_16aa5b_sget(st, 22) in
  let u0 = (ilen == 2 && h0 == 26222) ? w22_gs_fmt_16aa5b_sset(st, 14, w22_gs_fmt_16aa5b_sget(st, 14) + 1) : st in
  let u1 = (ilen == 6 && h0 == 1701209701 && h1 == 25460) ? w22_gs_fmt_16aa5b_sset(u0, 15, w22_gs_fmt_16aa5b_sget(u0, 15) + 1) : u0 in
  let u2 = (ilen >= 4 && h0 == 1937339231) ? w22_gs_fmt_16aa5b_sset(u1, 16, w22_gs_fmt_16aa5b_sget(u1, 16) + 1) : u1 in
  let u3 = w22_gs_fmt_16aa5b_sset(u2, 20, 0) in
  let u4 = w22_gs_fmt_16aa5b_sset(u3, 21, 0) in
  w22_gs_fmt_16aa5b_sset(u4, 22, 0);

/// Appends byte c to the current identifier prefix buffer and running hash.
fn push_ident_char(st:int, c:int) -> int =
  let ilen = w22_gs_fmt_16aa5b_sget(st, 20) in
  let u0 = ilen < 4 ? w22_gs_fmt_16aa5b_sset(st, 21, (w22_gs_fmt_16aa5b_sget(st, 21) * 256) + c) :
           (ilen < 6 ? w22_gs_fmt_16aa5b_sset(st, 22, (w22_gs_fmt_16aa5b_sget(st, 22) * 256) + c) : st) in
  w22_gs_fmt_16aa5b_sset(u0, 20, ilen + 1);

/// Records the first non-zero formatter error code in state slot 1.
fn w27_fmt_set_err(st:int, code:int) -> int =
  w22_gs_fmt_16aa5b_sget(st, 1) == 0 ? w22_gs_fmt_16aa5b_sset(st, 1, code) : st;

/// Processes one source byte through the lexer/brace/lint state machine.
fn lint_byte(st:int, c:int) -> int =
  let in_cmt = w22_gs_fmt_16aa5b_sget(st, 9) in
  let in_str = w22_gs_fmt_16aa5b_sget(st, 7) in
  let esc = w22_gs_fmt_16aa5b_sget(st, 8) in
  c == 10 ? (
    let s0 = flush_ident(st) in
    let s1 = w22_gs_fmt_16aa5b_sget(s0, 19) > 0 ? w22_gs_fmt_16aa5b_sset(s0, 12, w22_gs_fmt_16aa5b_sget(s0, 12) + 1) : s0 in
    let s2 = w22_gs_fmt_16aa5b_sset(s1, 19, 0) in
    let s3 = w22_gs_fmt_16aa5b_sset(s2, 9, 0) in
    let s4 = w22_gs_fmt_16aa5b_sset(s3, 10, 0) in
    let s5 = w22_gs_fmt_16aa5b_sset(s4, 2, w22_gs_fmt_16aa5b_sget(s4, 2) + 1) in
    let s6 = w22_gs_fmt_16aa5b_sset(s5, 3, 0) in
    let s7 = in_str == 1 ? w27_fmt_set_err(s6, 11) : s6 in
    let s8 = w22_gs_fmt_16aa5b_sset(s7, 7, 0) in
    let s9 = w22_gs_fmt_16aa5b_sset(s8, 8, 0) in
    w22_gs_fmt_16aa5b_sset(s9, 18, 1)
  ) :
  let s0 = w22_gs_fmt_16aa5b_sset(st, 3, w22_gs_fmt_16aa5b_sget(st, 3) + 1) in
  let s1 = ((c < 32 && c != 9 && c != 13) || c == 127) ? w22_gs_fmt_16aa5b_sset(s0, 13, w22_gs_fmt_16aa5b_sget(s0, 13) + 1) : s0 in
  let s2 = (c == 9 && in_str == 0 && in_cmt == 0) ? w22_gs_fmt_16aa5b_sset(s1, 11, w22_gs_fmt_16aa5b_sget(s1, 11) + 1) : s1 in
  let s3 = (c == 32 || c == 9) ? w22_gs_fmt_16aa5b_sset(s2, 19, w22_gs_fmt_16aa5b_sget(s2, 19) + 1) : (c == 13 ? s2 : w22_gs_fmt_16aa5b_sset(s2, 19, 0)) in
  in_cmt == 1 ? s3 :
  in_str == 1 ? (
    let s4 = w22_gs_fmt_16aa5b_sset(s3, 17, w22_gs_fmt_16aa5b_fnv_step(w22_gs_fmt_16aa5b_sget(s3, 17), c)) in
    esc == 1 ? w22_gs_fmt_16aa5b_sset(s4, 8, 0) :
    c == 92 ? w22_gs_fmt_16aa5b_sset(s4, 8, 1) :
    c == 34 ? w22_gs_fmt_16aa5b_sset(s4, 7, 0) : s4
  ) :
  (c == 47 && w22_gs_fmt_16aa5b_sget(s3, 10) == 1) ? (
    let s4 = flush_ident(s3) in
    let s4b = w22_gs_fmt_16aa5b_sset(s4, 17, w22_gs_fmt_16aa5b_sget(s4, 27)) in
    let s5 = w22_gs_fmt_16aa5b_sset(s4b, 9, 1) in
    w22_gs_fmt_16aa5b_sset(s5, 10, 0)
  ) :
  let s3b = c == 47 ? w22_gs_fmt_16aa5b_sset(s3, 27, w22_gs_fmt_16aa5b_sget(s3, 17)) : s3 in
  let s4 = w22_gs_fmt_16aa5b_sset(s3b, 10, c == 47 ? 1 : 0) in
  (c == 32 || c == 9 || c == 13) ? (
    let s5 = flush_ident(s4) in
    w22_gs_fmt_16aa5b_sget(s5, 18) == 0 ? (let s6 = w22_gs_fmt_16aa5b_sset(s5, 17, w22_gs_fmt_16aa5b_fnv_step(w22_gs_fmt_16aa5b_sget(s5, 17), 32)) in w22_gs_fmt_16aa5b_sset(s6, 18, 1)) : s5
  ) :
  let s5 = w22_gs_fmt_16aa5b_sset(s4, 18, 0) in
  let s6 = w22_gs_fmt_16aa5b_sset(s5, 17, w22_gs_fmt_16aa5b_fnv_step(w22_gs_fmt_16aa5b_sget(s5, 17), c)) in
  c == 34 ? (let s7 = flush_ident(s6) in w22_gs_fmt_16aa5b_sset(s7, 7, 1)) :
  (gfw16_is_ident_char(c) == 1 && (w22_gs_fmt_16aa5b_sget(s6, 20) > 0 || bslice_is_alpha_us(c) == 1)) ? push_ident_char(s6, c) :
  let s7 = flush_ident(s6) in
  c == 40 ? w22_gs_fmt_16aa5b_sset(s7, 4, w22_gs_fmt_16aa5b_sget(s7, 4) + 1) :
  c == 41 ? (let d = w22_gs_fmt_16aa5b_sget(s7, 4) - 1 in let s8 = d < 0 ? w27_fmt_set_err(s7, 12) : s7 in w22_gs_fmt_16aa5b_sset(s8, 4, d)) :
  c == 91 ? w22_gs_fmt_16aa5b_sset(s7, 5, w22_gs_fmt_16aa5b_sget(s7, 5) + 1) :
  c == 93 ? (let d = w22_gs_fmt_16aa5b_sget(s7, 5) - 1 in let s8 = d < 0 ? w27_fmt_set_err(s7, 13) : s7 in w22_gs_fmt_16aa5b_sset(s8, 5, d)) :
  c == 123 ? w22_gs_fmt_16aa5b_sset(s7, 6, w22_gs_fmt_16aa5b_sget(s7, 6) + 1) :
  c == 125 ? (let d = w22_gs_fmt_16aa5b_sget(s7, 6) - 1 in let s8 = d < 0 ? w27_fmt_set_err(s7, 14) : s7 in w22_gs_fmt_16aa5b_sset(s8, 6, d)) :
  s7;

/// Feeds source byte at index idx into lint_byte during iterate.
fn lint_step(acc:int, idx:int, st:int) -> int =
  let c = bslice_ub(w22_gs_fmt_16aa5b_sget(st,34), idx) in
  let u = lint_byte(st, c) in acc + (u & 0);

/// Reset structural lint state and scan an explicit immutable source buffer.
fn run_lint_ptr(st:int,src:int,n:int) -> int =
  let s0 = reset_state(st) in
  let s1 = w22_gs_fmt_16aa5b_sset(w22_gs_fmt_16aa5b_sset(s0, 0, n),34,src) in
  let lp = iterate(lint_step, n, 0, s1) in
  let s2 = flush_ident(s1 + (lp & 0)) in
  let s3 = w22_gs_fmt_16aa5b_sget(s2, 7) != 0 ? w27_fmt_set_err(s2, 11) : s2 in
  let s4 = w22_gs_fmt_16aa5b_sget(s3, 4) != 0 ? w27_fmt_set_err(s3, 12) : s3 in
  let s5 = w22_gs_fmt_16aa5b_sget(s4, 5) != 0 ? w27_fmt_set_err(s4, 13) : s4 in
  let s6 = w22_gs_fmt_16aa5b_sget(s5, 6) != 0 ? w27_fmt_set_err(s5, 14) : s5 in
  let s7 = w22_gs_fmt_16aa5b_sget(s6, 13) > 0 ? w27_fmt_set_err(s6, 15) : s6 in
  let s8 = (w22_gs_fmt_16aa5b_sget(s7, 16) > 0 && w22_gs_fmt_16aa5b_sget(s7, 15) == 0) ? w27_fmt_set_err(s7, 16) : s7 in
  w22_gs_fmt_16aa5b_sget(s8, 1);

/// Preserve the traditional formatter source-buffer layout for existing callers.
fn run_lint(st:int,n:int)->int = run_lint_ptr(st,st+4096,n);

// Authoring-only doc/effect layout normalizer. No semantic source rewriting,
// in-place writes, or synthesized documentation. Only adjacent complete
// effect(...) and fn headers are joinable. Ambiguous attachments fail closed.

/// Read a slot of the bounded documentation normalizer state.
fn df_get(c:int,s:int)->int = buf_u64(c,s*8);
/// Store one slot of the documentation normalizer state.
fn df_set(c:int,s:int,v:int)->int = c+(buf_set_u64(c,s*8,v)&0);
/// Recognize a horizontal whitespace byte, not a line boundary.
fn df_ws(x:int)->bool = x==32 || x==9;
/// Record the first diagnostic and the current source line.
fn df_error(c:int,code:int)->int =
  df_get(c,15)!=0 ? c : df_set(df_set(df_set(df_set(c,15,code),16,df_get(c,4)),20,df_get(c,3)),21,df_get(c,24));
/// Advance a bounded horizontal whitespace scan.
fn df_skip_step(p:int,i:int,c:int)->int =
  p<df_get(c,17) && df_ws(bslice_ub(df_get(c,0),p)) ? p+1 : p;
/// Skip at most 128 horizontal spaces on a declaration line.
fn df_skip(c:int,p:int)->int = iterate(df_skip_step,128,p,c);
/// Advance through an ASCII function identifier.
fn df_ident_step(p:int,i:int,c:int)->int =
  p<df_get(c,17) && gfw16_is_ident_char(bslice_ub(df_get(c,0),p))!=0 ? p+1 : p;
/// Check whether a complete fn and its identifier/open parenthesis start here.
fn df_fn_header(c:int,p:int)->bool =
  let b=df_get(c,0),e=df_get(c,17) in
  p+3>=e || bslice_ub(b,p)!=102 || bslice_ub(b,p+1)!=110 || bslice_ub(b,p+2)!=32 ? false :
  let q=p+3 in
  bslice_is_alpha_us(bslice_ub(b,q))==0 ? false :
  let r=iterate(df_ident_step,256,q,c) in r<e && bslice_ub(b,r)==40;

/// Scan one byte of a comma-separated non-empty effect identifier list.
/// State packs byte offset*8 plus 0 expecting name,1 identifier,2 gap,3 closed.
fn df_effect_step(a:int,i:int,c:int)->int =
  a<0 || a%8==3 ? a :
  let p=a/8,m=a%8,b=df_get(c,0) in
  p>=df_get(c,17) ? -1 :
  let x=bslice_ub(b,p) in
  m==0 ? (df_ws(x) ? (p+1)*8 : bslice_is_alpha_us(x)!=0 ? (p+1)*8+1 : -1) :
  m==1 && gfw16_is_ident_char(x)!=0 ? (p+1)*8+1 :
  df_ws(x) ? (p+1)*8+2 :
  x==44 ? (p+1)*8 :
  x==41 ? p*8+3 : -1;

/// Identify an exact effect keyword with its opening parenthesis.
fn df_effect_prefix(c:int,p:int)->bool =
  let b=df_get(c,0),e=df_get(c,17) in
  p+6<e && bslice_ub(b,p)==101 && bslice_ub(b,p+1)==102 &&
  bslice_ub(b,p+2)==102 && bslice_ub(b,p+3)==101 &&
  bslice_ub(b,p+4)==99 && bslice_ub(b,p+5)==116 && bslice_ub(b,p+6)==40;
/// Recognize a keyword-like effect prefix that cannot be safely rewritten.
fn df_effect_word(c:int,p:int)->bool =
  let b=df_get(c,0),e=df_get(c,17) in
  p+5<e && bslice_ub(b,p)==101 && bslice_ub(b,p+1)==102 &&
  bslice_ub(b,p+2)==102 && bslice_ub(b,p+3)==101 &&
  bslice_ub(b,p+4)==99 && bslice_ub(b,p+5)==116 &&
  (p+6==e || df_ws(bslice_ub(b,p+6)) || bslice_ub(b,p+6)==40);
/// Recognize a keyword-like pub fn, which the current native seed rejects.
fn df_pub_word(c:int,p:int)->bool =
  let b=df_get(c,0),e=df_get(c,17) in
  p+3<e && bslice_ub(b,p)==112 && bslice_ub(b,p+1)==117 &&
  bslice_ub(b,p+2)==98 && df_ws(bslice_ub(b,p+3)) &&
  df_fn_header(c,df_skip(c,p+3));

/// Classify a line: 0 ordinary,1 fn,2 effect only,3 effect fn,4 doc,5 ambiguous.
/// Effect close and function start offsets are recorded for the join operation.
fn df_line_kind(c:int,p:int)->int =
  let b=df_get(c,0),e=df_get(c,17) in
  p>=e ? 0 :
  p+2<e && bslice_ub(b,p)==47 && bslice_ub(b,p+1)==47 && bslice_ub(b,p+2)==47 ? 4 :
  df_fn_header(c,p) ? 1 :
  df_pub_word(c,p) ? 5 :
  df_effect_prefix(c,p) ? (
    let a=iterate(df_effect_step,1024,(p+7)*8,c) in
    a<0 || a%8!=3 ? 5 :
    let close=a/8 in let q=df_skip(c,close+1) in
    let u=df_set(c,18,close+1) in
    q==e ? 2+(u&0) :
    df_fn_header(c,q) ? 3+(u&0) : 5+(u&0)
  ) :
  df_effect_word(c,p) ? 5 :
  p+2<e && bslice_ub(b,p)==102 && bslice_ub(b,p+1)==110 && df_ws(bslice_ub(b,p+2)) ? 5 : 0;

/// Trim trailing horizontal whitespace for grounded-doc validation.
fn df_rtrim_step(p:int,i:int,c:int)->int =
  p>df_get(c,19) && df_ws(bslice_ub(df_get(c,0),p-1)) ? p-1 : p;
/// Check that the last doc line is grounded rather than empty or a banner.
fn df_grounded(c:int,p:int)->int =
  let q=df_skip(c,p+3),b=df_get(c,0) in
  let a=df_set(c,19,q) in let e=iterate(df_rtrim_step,128,df_get(c,17),a) in
  e-q>=3 && bslice_ub(b,q)!=45 && bslice_ub(b,q)!=61 &&
  bslice_ub(b,p+3)!=47 && !df_ws(bslice_ub(b,e-1)) ? 1 : 0;
/// Append an unchanged source span to the bounded output buffer.
fn df_copy(c:int,lo:int,hi:int)->int =
  let n=hi-lo,p=df_get(c,5) in
  lo<0 || hi<lo || hi>df_get(c,2) || p+n>df_get(c,26) ? df_error(c,6) :
  let w=n>0 ? buf_copy(df_get(c,1)+p,df_get(c,0)+lo,n) : 0 in
  df_set(c,5,p+n)+(w&0);
/// Append the single separator that joins effect(...) and fn.
fn df_space(c:int)->int =
  let p=df_get(c,5) in p>=df_get(c,26) ? df_error(c,6) :
  let u=buf_set_byte(df_get(c,1),p,32) in df_set(c,5,p+1)+(u&0);
/// Clear buffered documentation and effect annotation after one function.
fn df_clear(c:int)->int = df_set(df_set(df_set(c,6,-1),9,-1),8,0);
/// Record one ordered disjoint edit and its exact replacement span in the preview buffer.
fn df_mark_repair(c:int,lo:int,hi:int,ol:int,oh:int)->int =
  df_get(c,15)!=0 ? c :
  let n=df_get(c,13),size=oh-ol,total=df_get(c,23) in
  lo<0 || hi<=lo || hi>df_get(c,2) || size<0 ? df_error(c,3) :
  df_get(c,22)==1 && (n>=64 || total+size>16384) ? df_error(c,8) :
  df_get(c,22)==1 && n>0 && buf_u64(c+512+(n-1)*48,8)>lo ? df_error(c,3) :
  let row=c+512+n*48 in
  let w=df_get(c,22)==1 ?
    buf_set_u64(row,0,lo)+buf_set_u64(row,8,hi)+buf_set_u64(row,16,ol)+
    buf_set_u64(row,24,size)+buf_set_u64(row,32,df_get(c,12)) : 0 in
  let r=n==0 ? df_set(c,14,df_get(c,12)) : c in
  df_set(df_set(r,13,n+1),23,total+size)+(w&0);
/// Buffer one contiguous doc line without rewriting its text.
fn df_doc(c:int,ls:int,physical:int,p:int)->int =
  let start=df_get(c,6),last=df_get(c,7) in
  start>=0 && last!=ls ? df_error(c,3) :
  let a=start<0 ? df_set(df_set(c,6,ls),11,df_get(c,4)) : c in
  df_set(df_set(a,7,physical),8,df_grounded(c,p));
/// Buffer one standalone effect annotation; repeated annotations are ambiguous.
fn df_effect(c:int,ls:int,physical:int)->int =
  df_get(c,9)>=0 ? df_error(c,3) :
  df_set(df_set(df_set(df_set(c,9,ls),10,df_get(c,18)),12,df_get(c,4)),25,physical);
/// Attach exactly one grounded doc block; join a standalone effect if present.
fn df_function(c:int,kind:int,ls:int,p:int,physical:int)->int =
  df_get(c,6)<0 ? df_error(c,1) :
  df_get(c,8)==0 ? df_error(c,5) :
  kind==3 && df_get(c,9)>=0 ? df_error(c,3) :
  let ol=df_get(c,5) in
  let a=df_copy(c,df_get(c,6),df_get(c,7)) in
  df_get(c,9)<0 ? df_clear(df_copy(a,ls,physical)) :
  let lo=df_get(c,6)<df_get(c,9) ? df_get(c,6) : df_get(c,9) in
  let d=df_copy(a,df_get(c,9),df_get(c,10)) in
  let q=df_copy(df_space(d),p,physical) in
  df_clear(df_mark_repair(q,lo,physical,ol,df_get(q,5)));
/// Point detached attachment diagnostics at the pending block rather than a later line.
fn df_detached(c:int)->int =
  let doc=df_get(c,6),eff=df_get(c,9) in
  let use_doc=doc>=0 && (eff<0 || doc<eff) in
  let lo=use_doc ? doc : eff in
  let hi=doc>=0 && (eff<0 || df_get(c,7)>df_get(c,25)) ? df_get(c,7) : df_get(c,25) in
  let line=use_doc ? df_get(c,11) : df_get(c,12) in
  df_set(df_set(df_set(df_error(c,2),16,line),20,lo),21,hi);
/// Process one complete physical line without altering ordinary source bytes.
fn df_line(c:int,ls:int,logical:int,physical:int)->int =
  let a=df_set(df_set(c,17,logical),24,physical) in let p=df_skip(a,ls) in
  let k=df_line_kind(a,p) in
  p<logical && df_ws(bslice_ub(df_get(a,0),p)) ? df_error(a,4) :
  k!=0 && p!=ls ? df_error(a,4) :
  k==4 ? df_doc(a,ls,physical,p) :
  k==2 ? df_effect(a,ls,physical) :
  k==1 || k==3 ? df_function(a,k,ls,p,physical) :
  k==5 ? df_error(a,4) :
  df_get(a,6)>=0 || df_get(a,9)>=0 ? df_detached(a) : df_copy(a,ls,physical);
/// Process line boundaries; preserve CRLF and missing final LF exactly.
fn df_scan_step(c:int,i:int)->int =
  df_get(c,15)!=0 ? c :
  let b=df_get(c,0),n=df_get(c,2),x=bslice_ub(b,i) in
  x!=10 && i+1<n ? c :
  let s=df_get(c,3),le0=x==10 ? i : i+1 in
  let le=x==10 && le0>s && bslice_ub(b,le0-1)==13 ? le0-1 : le0 in
  let u=df_line(c,s,le,i+1) in df_set(df_set(u,3,i+1),4,df_get(u,4)+1);


/// Reset all reusable normalizer metadata slots before inspecting a new snapshot.
fn ac_doc_reset_step(acc:int,i:int,c:int)->int = acc+(df_set(c,i,0)&0);
/// Shared nonmutating authoring scan: ctx needs 8192 bytes, output >= n, preview mode=1.
fn ac_doc_scan(c:int,src:int,n:int,out:int,preview:int)->int =
  let z=iterate(ac_doc_reset_step,64,0,c) in
  let a=df_set(df_set(df_set(df_set(df_set(df_set(c+(z&0),0,src),1,out),2,n),4,1),6,-1),9,-1) in
  let q=df_set(df_set(a,22,preview),26,n) in
  src<=0 || out<=0 || n<0 || n>1044480 || (preview!=0 && preview!=1) ||
  (preview==1 && n>65536) ? df_error(q,7) :
  let lc=run_lint_ptr(c+4096,src,n) in
  lc!=0 ? df_set(df_set(df_error(q,9),16,w22_gs_fmt_16aa5b_sget(c+4096,2)),21,n) :
  let r=iterate(df_scan_step,n,q) in
  df_get(r,15)==0 && (df_get(r,6)>=0 || df_get(r,9)>=0) ? df_detached(r) : r;
/// Stable numeric diagnostic ID for LSP/CLI projections (unknown returns 0).
fn ac_doc_diag_id(reason:int)->int = reason>=0 && reason<=9 ? 42000+reason : 0;
/// LSP-compatible severity: split layout is a warning, manual diagnostics are errors.
fn ac_doc_diag_severity(reason:int)->int = reason==0 ? 2 : reason>0 && reason<=9 ? 1 : 0;
/// Stable command outcome for an authoring reason; input and output failures are I/O class.
fn ac_doc_diag_exit(reason:int)->int = reason==0 ? 17 : reason==6 || reason==7 ? 201 : reason>0 && reason<=9 ? 18 : 201;
/// Copy one authoritative ASCII phrase (0 code, 1 WHAT, 2 WHY, 3 FIX) to caller buffer.
effect(mmap) fn ac_doc_diag_phrase(reason:int,part:int,b:int)->int =
  reason==0 && part==0 ? (let u=buf_set_u64(b,0,5063558098745319233)+buf_set_u64(b,8,5498986813920068934)+buf_set_u64(b,16,21577) in 18+(u&0)) :
  reason==0 && part==1 ? (let u=buf_set_u64(b,0,7378339248873435219)+buf_set_u64(b,8,8026575811184387430)+buf_set_u64(b,16,8386111998637471075)+buf_set_u64(b,24,2334111870319751017)+buf_set_u64(b,32,7957695015192261990)+buf_set_u64(b,40,3347429544681368608) in 48+(u&0)) :
  reason==0 && part==2 ? (let u=buf_set_u64(b,0,7017568567410188611)+buf_set_u64(b,8,8245924292133462124)+buf_set_u64(b,16,8098991015675260521)+buf_set_u64(b,24,7308626840223228019)+buf_set_u64(b,32,2336927755366659182)+buf_set_u64(b,40,8749496146326612324)+buf_set_u64(b,48,6998705380283015456)+buf_set_u64(b,56,7596496585117233952)+buf_set_u64(b,64,7162243372371961198)+buf_set_u64(b,72,8241987967223341172)+buf_set_u64(b,80,51051850462305) in 86+(u&0)) :
  reason==0 && part==3 ? (let u=buf_set_u64(b,0,2339450035074593360)+buf_set_u64(b,8,7956012718327425140)+buf_set_u64(b,16,7575175955060367404)+buf_set_u64(b,24,7306085877458232430)+buf_set_u64(b,32,7885630463676281966)+buf_set_u64(b,40,7307218077898008944)+buf_set_u64(b,48,7017849999419597600)+buf_set_u64(b,56,8245922028362687860)+buf_set_u64(b,64,7600225076341973093)+buf_set_u64(b,72,3041134) in 75+(u&0)) :
  reason==1 && part==0 ? (let u=buf_set_u64(b,0,5281982680672788289)+buf_set_u64(b,8,306256106323) in 13+(u&0)) :
  reason==1 && part==1 ? (let u=buf_set_u64(b,0,2334956331002456397)+buf_set_u64(b,8,7234298802019988071)+buf_set_u64(b,16,7954884667766694944)+buf_set_u64(b,24,13069273718350196) in 31+(u&0)) :
  reason==1 && part==2 ? (let u=buf_set_u64(b,0,7164793138684847438)+buf_set_u64(b,8,7162240872857168244)+buf_set_u64(b,16,7957695015158964588)+buf_set_u64(b,24,8244249722772136051)+buf_set_u64(b,32,7308901764049215589)+buf_set_u64(b,40,7598263204152897645)+buf_set_u64(b,48,8314045629041306736)+buf_set_u64(b,56,8241989109954060392)+buf_set_u64(b,64,11897) in 66+(u&0)) :
  reason==1 && part==3 ? (let u=buf_set_u64(b,0,2333181702071480919)+buf_set_u64(b,8,7887336905503761778)+buf_set_u64(b,16,8026084278032032109)+buf_set_u64(b,24,7214878102346818934)+buf_set_u64(b,32,7598805615169528677)+buf_set_u64(b,40,8367810626432233071)+buf_set_u64(b,48,7575181468590438501)+buf_set_u64(b,56,3342908374158505582) in 64+(u&0)) :
  reason==2 && part==0 ? (let u=buf_set_u64(b,0,4991219029730680641)+buf_set_u64(b,8,75064355799380) in 14+(u&0)) :
  reason==2 && part==1 ? (let u=buf_set_u64(b,0,7234303152486638916)+buf_set_u64(b,8,7954884667766694944)+buf_set_u64(b,16,8007521562254401908)+buf_set_u64(b,24,8386658421572968562)+buf_set_u64(b,32,8386112003083493664)+buf_set_u64(b,40,778989417) in 44+(u&0)) :
  reason==2 && part==2 ? (let u=buf_set_u64(b,0,7310589492923295828)+buf_set_u64(b,8,7162240872688739438)+buf_set_u64(b,16,7957695015158964588)+buf_set_u64(b,24,7883660417928814880)+buf_set_u64(b,32,6998720716287012453)+buf_set_u64(b,40,8319678436673675885)+buf_set_u64(b,48,46) in 49+(u&0)) :
  reason==2 && part==3 ? (let u=buf_set_u64(b,0,7307218077898665805)+buf_set_u64(b,8,7953768594895368736)+buf_set_u64(b,16,7308626840223228020)+buf_set_u64(b,24,2336927755366659182)+buf_set_u64(b,32,8749496146326612324)+buf_set_u64(b,40,7575166132586438944)+buf_set_u64(b,48,8386668381597627252)+buf_set_u64(b,56,7286950018696507241)+buf_set_u64(b,64,7953674101168891494)+buf_set_u64(b,72,7957695015159099246)+buf_set_u64(b,80,46) in 81+(u&0)) :
  reason==3 && part==0 ? (let u=buf_set_u64(b,0,5566835357103972161)+buf_set_u64(b,8,23456222288496962) in 15+(u&0)) :
  reason==3 && part==1 ? (let u=buf_set_u64(b,0,7308339893542614349)+buf_set_u64(b,8,7954884667766694944)+buf_set_u64(b,16,8007521562254401908)+buf_set_u64(b,24,8386658421572968562)+buf_set_u64(b,32,3347137022881718816) in 40+(u&0)) :
  reason==3 && part==2 ? (let u=buf_set_u64(b,0,7886477448070832193)+buf_set_u64(b,8,2333824980781461097)+buf_set_u64(b,16,7308612546338255969)+buf_set_u64(b,24,8029476550202127470)+buf_set_u64(b,32,7810775711721070708)+buf_set_u64(b,40,7021991859571680101)+buf_set_u64(b,48,199605642598) in 53+(u&0)) :
  reason==3 && part==3 ? (let u=buf_set_u64(b,0,8007511683929958467)+buf_set_u64(b,8,7161121861854586222)+buf_set_u64(b,16,8458727000963837541)+buf_set_u64(b,24,8028075772678661485)+buf_set_u64(b,32,2336070161932623982)+buf_set_u64(b,40,2334393405425348193)+buf_set_u64(b,48,6998721791185544805)+buf_set_u64(b,56,8028075772678729326)+buf_set_u64(b,64,11886) in 66+(u&0)) :
  reason==4 && part==0 ? (let u=buf_set_u64(b,0,5644522450676113217)+buf_set_u64(b,8,4995708387264058707)+buf_set_u64(b,16,6076850516972560196) in 24+(u&0)) :
  reason==4 && part==1 ? (let u=buf_set_u64(b,0,8245933071047814741)+buf_set_u64(b,8,7810197659505157492)+buf_set_u64(b,16,2336927755366658657)+buf_set_u64(b,24,13075896658911596) in 31+(u&0)) :
  reason==4 && part==2 ? (let u=buf_set_u64(b,0,7959390383688214612)+buf_set_u64(b,8,7526769937258669412)+buf_set_u64(b,16,8029390814254297711)+buf_set_u64(b,24,8243129286180040050)+buf_set_u64(b,32,2338616626601091872)+buf_set_u64(b,40,2333181702105428592)+buf_set_u64(b,48,7597407783770022259)+buf_set_u64(b,56,11886) in 58+(u&0)) :
  reason==4 && part==3 ? (let u=buf_set_u64(b,0,8029462264021349205)+buf_set_u64(b,8,8026294610766817646)+buf_set_u64(b,16,8243129028516345196)+buf_set_u64(b,24,2338053341640532079)+buf_set_u64(b,32,3326036295064905317)+buf_set_u64(b,40,8583982274673454638)+buf_set_u64(b,48,6998715184368350313)+buf_set_u64(b,56,2334102005903094900)+buf_set_u64(b,64,3348833560699958643) in 72+(u&0)) :
  reason==5 && part==0 ? (let u=buf_set_u64(b,0,5644522450676113217)+buf_set_u64(b,8,4919413271201534535) in 16+(u&0)) :
  reason==5 && part==1 ? (let u=buf_set_u64(b,0,8245845148755324229)+buf_set_u64(b,8,3274791404024455712)+buf_set_u64(b,16,7165055622808628847)+buf_set_u64(b,24,7598805623977110901)+buf_set_u64(b,32,3042927) in 35+(u&0)) :
  reason==5 && part==2 ? (let u=buf_set_u64(b,0,7308814925196719169)+buf_set_u64(b,8,8243593244453332069)+buf_set_u64(b,16,8295740900255888751)+buf_set_u64(b,24,8223706451746319733)+buf_set_u64(b,32,7526676552942646369)+buf_set_u64(b,40,8316308068356877921)+buf_set_u64(b,48,7233173974428705141)+buf_set_u64(b,56,778530409) in 60+(u&0)) :
  reason==5 && part==3 ? (let u=buf_set_u64(b,0,2333181702071480919)+buf_set_u64(b,8,8751743591043198830)+buf_set_u64(b,16,8367807273374410272)+buf_set_u64(b,24,7814639692052195698)+buf_set_u64(b,32,7885087659921011553)+buf_set_u64(b,40,7308895158391108193)+buf_set_u64(b,48,46) in 49+(u&0)) :
  reason==6 && part==0 ? (let u=buf_set_u64(b,0,6147236759081344833)+buf_set_u64(b,8,6147204993588219988)+buf_set_u64(b,16,5456974) in 19+(u&0)) :
  reason==6 && part==1 ? (let u=buf_set_u64(b,0,7956016039546090817)+buf_set_u64(b,8,8391737126163521639)+buf_set_u64(b,16,8388345051102667552)+buf_set_u64(b,24,7234299854336630905)+buf_set_u64(b,32,3040357) in 35+(u&0)) :
  reason==6 && part==2 ? (let u=buf_set_u64(b,0,2336349412251558224)+buf_set_u64(b,8,8007511615261208435)+buf_set_u64(b,16,8031924144997168245)+buf_set_u64(b,24,8439857173816962165)+buf_set_u64(b,32,51013044237166) in 38+(u&0)) :
  reason==6 && part==3 ? (let u=buf_set_u64(b,0,7526676561599950931)+buf_set_u64(b,8,8245924292133462117)+buf_set_u64(b,16,8243118315558891113)+buf_set_u64(b,24,7955925875414365281)+buf_set_u64(b,32,7812726576291802996)+buf_set_u64(b,40,7307502048463843941)+buf_set_u64(b,48,8462385097623233911)+buf_set_u64(b,56,3044212) in 59+(u&0)) :
  reason==7 && part==0 ? (let u=buf_set_u64(b,0,5641144750955585345)+buf_set_u64(b,8,5644504854464582992)+buf_set_u64(b,16,21316) in 18+(u&0)) :
  reason==7 && part==1 ? (let u=buf_set_u64(b,0,8316213871474929225)+buf_set_u64(b,8,7811882189719500064)+buf_set_u64(b,16,2338053341489947233)+buf_set_u64(b,24,2338323018190911589)+buf_set_u64(b,32,7305792289331570804)+buf_set_u64(b,40,8392847271844476016)+buf_set_u64(b,48,3347416341684166757) in 56+(u&0)) :
  reason==7 && part==2 ? (let u=buf_set_u64(b,0,8244227728244613185)+buf_set_u64(b,8,7593667606225448224)+buf_set_u64(b,16,8026294623966094446)+buf_set_u64(b,24,8295742064208670829)+buf_set_u64(b,32,8746589046139155823)+buf_set_u64(b,40,779314548) in 44+(u&0)) :
  reason==7 && part==3 ? (let u=buf_set_u64(b,0,6998727327583597907)+buf_set_u64(b,8,8387229111175570208)+buf_set_u64(b,16,8245933071047794789)+buf_set_u64(b,24,8458727000962786676)+buf_set_u64(b,32,8388366762230310253)+buf_set_u64(b,40,2334386829831072104)+buf_set_u64(b,48,7070761801878697075)+buf_set_u64(b,56,199253456239) in 61+(u&0)) :
  reason==8 && part==0 ? (let u=buf_set_u64(b,0,5931345451944271681)+buf_set_u64(b,8,5711232105888437829)+buf_set_u64(b,16,1396985429) in 20+(u&0)) :
  reason==8 && part==1 ? (let u=buf_set_u64(b,0,8079583528434558290)+buf_set_u64(b,8,7286955474530231666)+buf_set_u64(b,16,8367814982689448824)+buf_set_u64(b,24,2338609986426398056)+buf_set_u64(b,32,7020109500172497519)+buf_set_u64(b,40,7070779432468571491)+buf_set_u64(b,48,199253456239) in 53+(u&0)) :
  reason==8 && part==2 ? (let u=buf_set_u64(b,0,7019269528843460673)+buf_set_u64(b,8,8295758509621190764)+buf_set_u64(b,16,8029476550202127461)+buf_set_u64(b,24,8102082521407299700)+buf_set_u64(b,32,7377304247570098540)+buf_set_u64(b,40,779709541) in 44+(u&0)) :
  reason==8 && part==3 ? (let u=buf_set_u64(b,0,2338603393841589833)+buf_set_u64(b,8,7308335461019361377)+buf_set_u64(b,16,7308626840223228018)+buf_set_u64(b,24,8102855830432412782)+buf_set_u64(b,32,2334386829831465324)+buf_set_u64(b,40,7575166068145088611)+buf_set_u64(b,48,7959390383688873070)+buf_set_u64(b,56,8531350895028626788)+buf_set_u64(b,64,199505700201) in 69+(u&0)) :
  reason==9 && part==0 ? (let u=buf_set_u64(b,0,4993470829544365889)+buf_set_u64(b,8,327512443224) in 13+(u&0)) :
  reason==9 && part==1 ? (let u=buf_set_u64(b,0,8247626263119950931)+buf_set_u64(b,8,7235433442196876385)+buf_set_u64(b,16,7018332727991170145)+buf_set_u64(b,24,199252864105) in 29+(u&0)) :
  reason==9 && part==2 ? (let u=buf_set_u64(b,0,7526769937258735700)+buf_set_u64(b,8,8246126546321502831)+buf_set_u64(b,16,8316213884090938981)+buf_set_u64(b,24,7358988583143697952)+buf_set_u64(b,32,8101253776245812341)+buf_set_u64(b,40,8241992077725232233)+buf_set_u64(b,48,779249011) in 52+(u&0)) :
  reason==9 && part==3 ? (let u=buf_set_u64(b,0,2334402189959849298)+buf_set_u64(b,8,8101253776245352564)+buf_set_u64(b,16,2338053341707594857)+buf_set_u64(b,24,8247626263119950963)+buf_set_u64(b,32,7955434372052577377)+buf_set_u64(b,40,7070778285779874671)+buf_set_u64(b,48,8246126537799067237)+buf_set_u64(b,56,7453010394868184677)+buf_set_u64(b,64,13074792750277920) in 71+(u&0)) : 0;
