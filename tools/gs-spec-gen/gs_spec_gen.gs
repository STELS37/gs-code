import "std/arena.gs"
// Pure-GS zero-libc live-extracted <2K-token GS spec generator (Mission 3.3).
// Reads the std manifest, compiler declarations, and canonical selfhost syntax directly.
// Extracts live std/ module counts, EF_* effect lattice, and E_* diagnostic codes.
// Usage: gs_spec_gen.elf [--llm|--check|--json|--errors|--syscalls]

/// Append one byte to output buffer at position.
effect(mmap) fn emit_b(out:int, pos:int, c:int) -> int =
  let w = buf_set_byte(out, pos, c) in pos + 1 + w * 0;

/// Format unsigned decimal integer into output buffer at position.
effect(mmap) fn emit_u(out:int, pos:int, n:int) -> int =
  n >= 1000 ? emit_b(out, emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 1000) % 10)), 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 100 ? emit_b(out, emit_b(out, emit_b(out, pos, 48 + ((n / 100) % 10)), 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  n >= 10 ? emit_b(out, emit_b(out, pos, 48 + ((n / 10) % 10)), 48 + (n % 10)) :
  emit_b(out, pos, 48 + (n <= 0 ? 0 : n));

/// Parse CLI argument count ac into the spec generator operating mode.
fn flag_mode(ac:int) -> int =
  ac < 2 ? 0 :
  let p = cli_argv_ptr(1) in
  (buf_u64(p, 0) == 30227109702217005) ? 1 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 106 &&
   buf_byte(p, 3) == 115 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 110 &&
   buf_byte(p, 6) == 0) ? 2 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 108 &&
   buf_byte(p, 3) == 108 && buf_byte(p, 4) == 109 && buf_byte(p, 5) == 0) ? 3 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 101 &&
   buf_byte(p, 3) == 114 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 111 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 115 && buf_byte(p, 8) == 0) ? 5 :
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 121 && buf_byte(p, 4) == 115 && buf_byte(p, 5) == 99 &&
   buf_byte(p, 6) == 97 && buf_byte(p, 7) == 108 && buf_byte(p, 8) == 108 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 0) ? 6 :
  (buf_byte(p, 0) == 45 ? 4 : 0);

/// Check whether buffer b at offset i matches the tier directive prefix.
fn is_tier_at(b:int, i:int, d:int) -> int =
  (buf_byte(b, i) == 116 && buf_byte(b, i + 1) == 105 &&
   buf_byte(b, i + 2) == 101 && buf_byte(b, i + 3) == 114 &&
   buf_byte(b, i + 4) == d) ? 1 : 0;

/// Scan manifest input buffer bytes and count catalog entries.
effect(mmap) fn scan_manifest(st:int, i:int, inbuf:int) -> int =
  let c = buf_byte(inbuf, i) in
  let lstart = k_get_u64_le(st, 32) in
  let is_c = lstart == 1 ? ((c == 35 || c == 10) ? 1 : 0) : k_get_u64_le(st, 40) in
  let col = lstart == 1 ? 0 : k_get_u64_le(st, 48) in
  let u0 = (lstart == 1 && is_c == 0) ? k_put_u64_le(st, 0, k_get_u64_le(st, 0) + 1) : 0 in
  let t0 = (is_c == 0 && col == 6) ? is_tier_at(inbuf, i, 48) : 0 in
  let t1 = (is_c == 0 && col == 6) ? is_tier_at(inbuf, i, 49) : 0 in
  let t2 = (is_c == 0 && col == 6) ? is_tier_at(inbuf, i, 50) : 0 in
  let u1 = t0 == 1 ? k_put_u64_le(st, 8, k_get_u64_le(st, 8) + 1) : 0 in
  let u2 = t1 == 1 ? k_put_u64_le(st, 16, k_get_u64_le(st, 16) + 1) : 0 in
  let u3 = t2 == 1 ? k_put_u64_le(st, 24, k_get_u64_le(st, 24) + 1) : 0 in
  let nl = c == 10 ? 1 : 0 in
  let u4 = k_put_u64_le(st, 32, nl) in
  let u5 = k_put_u64_le(st, 40, is_c) in
  let u6 = k_put_u64_le(st, 48, nl == 1 ? 0 : (c == 9 ? col + 1 : col)) in
  st + (u0 + u1 + u2 + u3 + u4 + u5 + u6) * 0;

// Check pure-GS "fn EF_" declaration at start of line i (skipping "EF_MAX_*")
/// Check whether buffer b at offset i matches the default effect directive.
fn is_ef_def_at(b:int, i:int) -> int =
  (buf_byte(b, i) == 102 && buf_byte(b, i + 1) == 110 && buf_byte(b, i + 2) == 32 &&
   buf_byte(b, i + 3) == 69 && buf_byte(b, i + 4) == 70 && buf_byte(b, i + 5) == 95) ? 1 : 0;

/// Check whether buffer b at offset i matches the maximum effect directive.
fn is_ef_max_at(b:int, i:int) -> int =
  (buf_byte(b, i + 6) == 77 && buf_byte(b, i + 7) == 65 && buf_byte(b, i + 8) == 88) ? 1 : 0;

// State offsets in st: 64=ef_lstart 72=ef_mode 80=ef_count 88=ef_emitted 96=ef_pos 104=ef_buf_ptr 112=ef_skip
/// Append one byte into the effect-token staging buffer.
effect(mmap) fn ef_put(st:int, ch:int) -> int =
  let pos = k_get_u64_le(st, 96) in
  pos >= 500 ? 0 :
  let eb = k_get_u64_le(st, 104) in
  let w = buf_set_byte(eb, pos, ch) in
  k_put_u64_le(st, 96, pos + 1 + w * 0);

/// Iteration step scanning source bytes for effect declarations.
effect(mmap) fn scan_ef_step(st:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) in
  let mode = k_get_u64_le(st, 72) in
  let ls = k_get_u64_le(st, 64) in
  let u_ls = k_put_u64_le(st, 64, c == 10 ? 1 : 0) in
  let _hit = (ls == 1 && c == 35) ? k_put_u64_le(st, 280, k_get_u64_le(st, 280) + 1) : 0 in
  mode == 0 ? (
    ((i == 0 || ls == 1) && is_ef_def_at(src, i) == 1 && is_ef_max_at(src, i) == 0) ? (
      let cnt = k_get_u64_le(st, 80) in
      let u_sep = cnt > 0 ? (ef_put(st, 44) + ef_put(st, 32)) : 0 in
      let u_cnt = k_put_u64_le(st, 80, cnt + 1) in
      let u_f = (k_get_u64_le(st, 96) < 490) ? k_put_u64_le(st, 88, k_get_u64_le(st, 88) + 1) : 0 in
      let u_w = ef_put(st, 69) in
      let u_m = k_put_u64_le(st, 72, 1) in
      let u_skip = k_put_u64_le(st, 112, i + 3) in
      st + (_hit + u_ls + u_sep + u_cnt + u_f + u_w + u_m + u_skip) * 0
    ) : st + (_hit + u_ls) * 0
  ) :
  let sk = k_get_u64_le(st, 112) in
  i <= sk ? st + (_hit + u_ls) * 0 :
  mode == 1 ? (
    (c == 40 || c == 32 || c == 9) ? (
      let u_eq = ef_put(st, 61) in
      let u_m = k_put_u64_le(st, 72, 2) in
      st + (_hit + u_ls + u_eq + u_m) * 0
    ) : (
      let u_w = ef_put(st, c) in
      st + (_hit + u_ls + u_w) * 0
    )
  ) :
  mode == 2 ? (
    (c == 10 || c == 13) ? (let u_m = k_put_u64_le(st, 72, 0) in st + (_hit + u_ls + u_m) * 0) :
    (c >= 48 && c <= 57) ? (let u_w = ef_put(st, c) in let u_m = k_put_u64_le(st, 72, 3) in st + (_hit + u_ls + u_w + u_m) * 0) :
    st + (_hit + u_ls) * 0
  ) : (
    (c >= 48 && c <= 57) ? (let u_w = ef_put(st, c) in st + (_hit + u_ls + u_w) * 0) :
    (let u_m = k_put_u64_le(st, 72, 0) in st + (_hit + u_ls + u_m) * 0)
  );

// Live E_* diagnostic code scanner & deduplicator.
// State offsets in st:
//   200=d_count 208=d_pos 216=dbuf_ptr 224=d_mode 232=d_hash_ptr
//   240=d_start 248=d_hash 256=d_len 264=d_emitted 272=d_seen
/// Check whether byte c is a valid effect identifier character.
fn is_e_ch(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

/// Append one byte into the diagnostic-code staging buffer.
effect(mmap) fn d_put(st:int, ch:int) -> int =
  let pos = k_get_u64_le(st, 208) in
  pos >= 2000 ? 0 :
  let db = k_get_u64_le(st, 216) in
  let w = buf_set_byte(db, pos, ch) in
  k_put_u64_le(st, 208, pos + 1 + w * 0);

/// Iteration step checking whether diagnostic code was already seen.
effect(mmap) fn d_seen_step(st:int, k:int, ctx:int) -> int =
  let ht = k_get_u64_le(st, 232) in
  let h = k_get_u64_le(st, 248) in
  k_get_u64_le(ht, k * 8) == h ? (let u = k_put_u64_le(st, 272, 1) in st + (u + ctx) * 0) : st + ctx * 0;

/// Iteration step copying diagnostic code bytes into table slot.
effect(mmap) fn d_copy_step(st:int, k:int, src:int) -> int =
  let ds = k_get_u64_le(st, 240) in
  let u = d_put(st, buf_byte(src, ds + k)) in
  st + u * 0;

/// Deduplicate and commit staged diagnostic code into table.
effect(mmap) fn d_commit(st:int, src:int) -> int =
  let cnt = k_get_u64_le(st, 200) in
  let dlen = k_get_u64_le(st, 256) in
  let u0 = k_put_u64_le(st, 272, 0) in
  let s1 = iterate(d_seen_step, cnt + u0 * 0, st, 0) in
  let seen = k_get_u64_le(s1, 272) in
  (seen == 1 || cnt >= 128) ? s1 :
  let ht = k_get_u64_le(s1, 232) in
  let h = k_get_u64_le(s1, 248) in
  let uh = k_put_u64_le(ht, cnt * 8, h) in
  let usep = cnt > 0 ? (d_put(s1, 44) + d_put(s1, 32)) : 0 in
  let s2 = iterate(d_copy_step, dlen + (uh + usep) * 0, s1, src) in
  let uc = k_put_u64_le(s2, 200, cnt + 1) in
  let ue = k_get_u64_le(s2, 208) < 1990 ? k_put_u64_le(s2, 264, k_get_u64_le(s2, 264) + 1) : 0 in
  s2 + (uc + ue) * 0;

/// Iteration step scanning source bytes for diagnostic code literals.
effect(mmap) fn scan_diag_step(st:int, i:int, src:int) -> int =
  let c = buf_byte(src, i) in
  let dm = k_get_u64_le(st, 224) in
  dm == 0 ? (
    (c == 34 && buf_byte(src, i + 1) == 69 && buf_byte(src, i + 2) == 95 && is_e_ch(buf_byte(src, i + 3)) == 1) ? (
      let u1 = k_put_u64_le(st, 224, 1) in
      let u2 = k_put_u64_le(st, 240, i + 1) in
      let u3 = k_put_u64_le(st, 248, 5381) in
      let u4 = k_put_u64_le(st, 256, 0) in
      st + (u1 + u2 + u3 + u4) * 0
    ) : st
  ) : (
    (is_e_ch(c) == 1 && k_get_u64_le(st, 256) < 40) ? (
      let nh = ((k_get_u64_le(st, 248) * 33) + c) & 281474976710655 in
      let u1 = k_put_u64_le(st, 248, nh) in
      let u2 = k_put_u64_le(st, 256, k_get_u64_le(st, 256) + 1) in
      st + (u1 + u2) * 0
    ) : (
      let s1 = (c == 34 && k_get_u64_le(st, 256) >= 4) ? d_commit(st, src) : st in
      let ur = k_put_u64_le(s1, 224, 0) in
      s1 + ur * 0
    )
  );

/// Iteration step reading input specification bytes from stdin.
effect(read, mmap) fn read_all_step(st:int, k:int, ctx:int) -> int =
  let done = k_get_u64_le(st, 128) in
  done == 1 ? st :
  let fd = k_get_u64_le(st, 120) in
  let pos = k_get_u64_le(st, 136) in
  let rem = 524280 - pos in
  rem <= 0 ? (let u = k_put_u64_le(st, 128, 1) in st + u * 0) :
  let chunk = rem > 65535 ? 65535 : rem in
  let n = sys_read(fd, ctx + pos, chunk) in
  n <= 0 ? (let u = k_put_u64_le(st, 128, 1) in st + u * 0) :
  n > chunk ? (let u = k_put_u64_le(st, 128, 1) in st + u * 0) :
  let u = k_put_u64_le(st, 136, pos + n) in
  st + u * 0;

/// Match the eight-byte "fn infix" prefix and the exact short operator name.
fn grammar_name_kind(b:int, i:int) -> int =
  let k = k_get_u32_le(b,i+8) in
  k==1819635039 ? 1 : k==1986618463 ? 2 : k==1835364959 ? 3 :
  k==1684300127 ? 4 : k==1651864415 ? 5 :
  (k&16777215)==7431519 ? 6 : (k&16777215)==6647391 ? 7 :
  k==1702128735 ? 9 : k==1702127455 ? 11 :
  (k&16777215)==7629919 ? 8 : (k&16777215)==7628639 ? 10 :
  (k&16777215)==7499615 ? 12 : k==1684955487 ? 13 : 0;

/// A canonical declaration or body line ends at LF, CRLF or EOF.
fn grammar_line_end(b:int, i:int, n:int) -> int =
  (i==n || (i<n && (buf_byte(b,i)==10 ||
    (buf_byte(b,i)==13 && i+1<n && buf_byte(b,i+1)==10)))) ? 1 : 0;

/// Recognize old tuple declarations (1..13) and native field declarations (17..29).
fn grammar_infix_name(b:int, i:int, n:int) -> int =
  n-i<21 || buf_u64(b,i)!=8676578781502140006 ? 0 :
  let kind = grammar_name_kind(b,i) in
  kind==0 ? 0 :
  let p = i+(kind<=5 || kind==9 || kind==11 || kind==13 ? 12 : 11) in
  (p+10<=n && buf_u64(b,p)==7955925668143835432 &&
    buf_byte(b,p+8)==116 && buf_byte(b,p+9)==115 &&
    grammar_line_end(b,p+10,n)==1) ? kind :
  (p+24<=n && buf_u64(b,p)==7361244007657727583 &&
    buf_u64(b,p+8)==8389758855351657833 && buf_u64(b,p+16)==8389758743040827433 &&
    grammar_line_end(b,p+24,n)==1) ? kind+16 : 0;


/// Return whether a byte is an unsigned decimal digit.
fn grammar_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Read one to three decimal digits; pack value*4+length (zero means no digits).
fn grammar_uint(b:int, i:int, n:int) -> int =
  i>=n || grammar_digit(buf_byte(b,i))==0 ? 0 :
  let a = buf_byte(b,i)-48 in
  i+1>=n || grammar_digit(buf_byte(b,i+1))==0 ? a*4+1 :
  let ab = a*10+buf_byte(b,i+1)-48 in
  i+2>=n || grammar_digit(buf_byte(b,i+2))==0 ? ab*4+2 :
  (ab*10+buf_byte(b,i+2)-48)*4+3;

/// Scan state: source length@280, pending@288, invalid@296.
/// Descriptor rows@304, 48 bytes each (form, first token, second token, prec, bind, chain flag).
/// form=0 missing, 1 old tuple, 2 native scalar projection.
fn grammar_row(kind:int) -> int = 304+(kind-1)*48;
/// Return the first token unit of an extracted grammar descriptor.
fn grammar_first(st:int,kind:int) -> int = k_get_u64_le(st,grammar_row(kind)+8);
/// Return the second token unit of an extracted grammar descriptor.
fn grammar_second(st:int,kind:int) -> int = k_get_u64_le(st,grammar_row(kind)+16);
/// Return the binding precedence stored in an extracted descriptor.
fn grammar_prec(st:int,kind:int) -> int = k_get_u64_le(st,grammar_row(kind)+24);
/// Return the right-side binding power stored in an extracted descriptor.
fn grammar_binding(st:int,kind:int) -> int = k_get_u64_le(st,grammar_row(kind)+32);

/// Return the optional chain flag of an extracted ordered descriptor (zero for others).
fn grammar_chain(st:int,kind:int) -> int = k_get_u64_le(st,grammar_row(kind)+40);

/// Extract an exact four- or five-field literal in either canonical source representation.
effect(mmap) fn grammar_infix_tuple(st:int, b:int, i:int, n:int, decl:int) -> int =
  let kind = decl%16 in let form = decl>16 ? 2 : 1 in
  let p1 = i+9 in let u1 = grammar_uint(b,p1,n) in
  let c1 = p1+u1%4 in let p2 = c1+1 in
  let minus = (p2+1<n && buf_byte(b,p2)==45 && buf_byte(b,p2+1)==49) ? 1 : 0 in
  let u2 = minus==1 ? 2 : grammar_uint(b,p2,n) in
  let c2 = p2+u2%4 in let p3 = c2+1 in
  let u3 = grammar_uint(b,p3,n) in
  let c3 = p3+u3%4 in let p4 = c3+1 in
  let u4 = grammar_uint(b,p4,n) in let c4 = p4+u4%4 in
  let rel = kind>=8 && kind<=11 ? 1 : 0 in let p5 = c4+1 in
  let u5 = rel==1 ? grammar_uint(b,p5,n) : 0 in
  let e = rel==1 ? p5+u5%4 : c4 in
  let slot = grammar_row(kind) in
  let tail = form==1 ?
    ((e+1<n && buf_byte(b,e)==41 && buf_byte(b,e+1)==59 &&
      grammar_line_end(b,e+2,n)==1) ? 1 : 0) :
    ((e+11<n && buf_u64(b,e)==3198800818155695145 &&
      k_get_u32_le(b,e+8)==992555565 && grammar_line_end(b,e+12,n)==1) ? 1 : 0) in
  let ok = (tail==1 && u1%4>0 && u2%4>0 && u3%4>0 && u4%4>0 &&
    (kind<=5 || kind==8 || kind==10 ? minus==1 : minus==0) &&
    (rel==0 || (buf_byte(b,c4)==44 && u5%4>0)) &&
    buf_byte(b,c1)==44 && buf_byte(b,c2)==44 && buf_byte(b,c3)==44 &&
    k_get_u64_le(st,slot)==0) ? 1 : 0 in
  let u = ok==1 ? k_put_u64_le(st,slot,form)+k_put_u64_le(st,slot+8,u1/4)+
    k_put_u64_le(st,slot+16,minus==1 ? -1 : u2/4)+
    k_put_u64_le(st,slot+24,u3/4)+k_put_u64_le(st,slot+32,u4/4)+k_put_u64_le(st,slot+40,u5/4) : k_put_u64_le(st,296,1) in
  let clear = k_put_u64_le(st,288,0) in st+(u+clear)*0;


/// A projected literal must directly follow the canonical '  = ints_get(' line.
fn grammar_field_head(b:int,i:int) -> int =
  i<14 ? 0 :
  let e = buf_byte(b,i-2)==13 ? i-2 : i-1 in
  let p = e-13 in
  (p>=0 && (p==0 || buf_byte(b,p-1)==10) &&
   buf_u64(b,p)==8319395809451647008 &&
   (buf_u64(b,p+8)&1099511627775)==173751494495) ? 1 : 0;

/// Extract source literals; legacy wrappers after a native field are not descriptors.
effect(mmap) fn grammar_infix_scan(st:int, i:int, b:int) -> int =
  let n = k_get_u64_le(st,280) in
  let start = i==0 ? 1 : (buf_byte(b,i-1)==10 ? 1 : 0) in
  start==0 ? st : (
    let decl = grammar_infix_name(b,i,n) in let pending = k_get_u64_le(st,288) in
    decl>0 ? (
      let bad = pending!=0 ? k_put_u64_le(st,296,1) : 0 in
      let wrapper = (decl<16 && k_get_u64_le(st,grammar_row(decl))==2) ? 1 : 0 in
      let u = k_put_u64_le(st,288,wrapper==1 ? 0 : decl) in st+(bad+u)*0
    ) : pending==0 ? st :
    (n-i>=9 && buf_byte(b,i+8)==40 &&
      (pending<16 ? buf_u64(b,i)==8319395809451647008 :
       (buf_u64(b,i)==8319395809449746464 && grammar_field_head(b,i)==1))) ?
      grammar_infix_tuple(st,b,i,n,pending) :
    (n-i>=3 && buf_byte(b,i)==102 && buf_byte(b,i+1)==110 && buf_byte(b,i+2)==32) ?
      (let u = k_put_u64_le(st,296,1)+k_put_u64_le(st,288,0) in st+u*0) : st
  );


/// Match one infix rule against both token units, precedence and left binding power.
fn grammar_rule_ok(st:int, kind:int, op1:int, op2:int, prec:int) -> int =
  (k_get_u64_le(st,grammar_row(kind))>0 &&
   grammar_first(st,kind)==op1 && grammar_second(st,kind)==op2 &&
   grammar_prec(st,kind)==prec && grammar_binding(st,kind)==prec+1) ? 1 : 0;

/// The covered families have positive ordered precedence and right operand binding.
/// The chain flag is a source descriptor property, not a native execution guarantee.
fn grammar_infix_ok(st:int) -> int =
  let m = grammar_prec(st,1) in let a = grammar_prec(st,4) in let e = grammar_prec(st,6) in
  let r = grammar_prec(st,8) in
  let o = grammar_prec(st,12) in let d = grammar_prec(st,13) in
  (k_get_u64_le(st,296)==0 && k_get_u64_le(st,288)==0 && o>0 && o<d && d<e && e<r && r<a && a<m &&
   grammar_rule_ok(st,12,124,124,o)==1 && grammar_rule_ok(st,13,38,38,d)==1 &&
   grammar_rule_ok(st,1,42,-1,m)==1 && grammar_rule_ok(st,2,47,-1,m)==1 &&
   grammar_rule_ok(st,3,37,-1,m)==1 && grammar_rule_ok(st,4,43,-1,a)==1 &&
   grammar_rule_ok(st,5,45,-1,a)==1 && grammar_rule_ok(st,6,61,61,e)==1 &&
   grammar_rule_ok(st,7,33,61,e)==1 &&
   grammar_rule_ok(st,8,60,-1,r)==1 && grammar_rule_ok(st,9,60,61,r)==1 &&
   grammar_rule_ok(st,10,62,-1,r)==1 && grammar_rule_ok(st,11,62,61,r)==1 &&
   grammar_chain(st,8)==1 && grammar_chain(st,9)==1 &&
   grammar_chain(st,10)==1 && grammar_chain(st,11)==1) ? 1 : 0;

/// Use a printable placeholder for malformed source, keeping FAIL-mode JSON parseable.
fn grammar_op_byte(c:int) -> int =
  (c==42 || c==47 || c==37 || c==43 || c==45 || c==61 || c==33 || c==60 || c==62 || c==124 || c==38) ? c : 63;


/// Append a source-derived two-unit operator and its precedence/binding as op:p/b.
effect(mmap) fn emit_spec_rule(b:int, pos:int, st:int, kind:int) -> int =
  let a = emit_b(b,pos,grammar_op_byte(grammar_first(st,kind))) in
  let z = emit_b(b,a,grammar_op_byte(grammar_second(st,kind))) in
  let pp = emit_u(b,emit_b(b,z,58),grammar_prec(st,kind)) in
  emit_u(b,emit_b(b,pp,47),grammar_binding(st,kind));

/// Write spec generation mode and section counts to stdout.
effect(write, mmap) fn wr_summary(st:int, mode:int, nhead:int, nmid:int, ntail:int) -> int =
  let tot = k_get_u64_le(st, 0) in
  let t0 = k_get_u64_le(st, 8) in
  let t1 = k_get_u64_le(st, 16) in
  let t2 = k_get_u64_le(st, 24) in
  let efc = k_get_u64_le(st, 80) in
  let efe = k_get_u64_le(st, 88) in
  let efl = k_get_u64_le(st, 96) in
  let eb = k_get_u64_le(st, 104) in
  let dc = k_get_u64_le(st, 200) in
  let dl = k_get_u64_le(st, 208) in
  let db = k_get_u64_le(st, 216) in
  let de = k_get_u64_le(st, 264) in
  let b = sys_mmap_rw(384) in
  let p0 = emit_u(b, 0, tot) in
  let p1 = emit_u(b, 16, t0) - 16 in
  let p2 = emit_u(b, 32, t1) - 32 in
  let p3 = emit_u(b, 48, t2) - 48 in
  let p4 = emit_u(b, 64, efc) - 64 in
  let p7 = emit_u(b, 112, dc) - 112 in
  let gp = emit_u(b,128,grammar_prec(st,1))-128 in
  let gb = emit_u(b,144,grammar_binding(st,1))-144 in
  let go = emit_b(b,160,grammar_op_byte(grammar_first(st,1))) in
  let go2 = emit_b(b,go,32) in
  let go3 = emit_b(b,go2,grammar_op_byte(grammar_first(st,2))) in
  let go4 = emit_b(b,go3,32) in
  let gl = emit_b(b,go4,grammar_op_byte(grammar_first(st,3)))-160 in
  let ap = emit_u(b,176,grammar_prec(st,4))-176 in
  let ab = emit_u(b,192,grammar_binding(st,4))-192 in
  let ao = emit_b(b,208,grammar_op_byte(grammar_first(st,4))) in
  let ao2 = emit_b(b,ao,32) in
  let al = emit_b(b,ao2,grammar_op_byte(grammar_first(st,5)))-208 in
  let ep = emit_u(b,224,grammar_prec(st,6))-224 in
  let ed = emit_u(b,240,grammar_binding(st,6))-240 in
  let eo = emit_b(b,256,grammar_op_byte(grammar_first(st,6))) in
  let eo2 = emit_b(b,eo,grammar_op_byte(grammar_second(st,6))) in
  let eo3 = emit_b(b,eo2,32) in
  let eo4 = emit_b(b,eo3,grammar_op_byte(grammar_first(st,7))) in
  let el = emit_b(b,eo4,grammar_op_byte(grammar_second(st,7)))-256 in
  let rp = emit_u(b,272,grammar_prec(st,8))-272 in
  let rb = emit_u(b,288,grammar_binding(st,8))-288 in
  let ro0 = emit_b(b,304,grammar_op_byte(grammar_first(st,8))) in
  let ro1 = emit_b(b,ro0,32) in
  let ro2 = emit_b(b,ro1,grammar_op_byte(grammar_first(st,9))) in
  let ro3 = emit_b(b,ro2,grammar_op_byte(grammar_second(st,9))) in
  let ro4 = emit_b(b,ro3,32) in
  let ro5 = emit_b(b,ro4,grammar_op_byte(grammar_first(st,10))) in
  let ro6 = emit_b(b,ro5,32) in
  let ro7 = emit_b(b,ro6,grammar_op_byte(grammar_first(st,11))) in
  let rl = emit_b(b,ro7,grammar_op_byte(grammar_second(st,11)))-304 in
  let rf = emit_u(b,320,grammar_chain(st,8))-320 in
  let op_end = emit_spec_rule(b,336,st,12) in
  let ll = emit_spec_rule(b,emit_b(b,op_end,32),st,13)-336 in
  let tot_bytes = nhead + efl + nmid + 29 + p0 + p1 + p2 + p3 + ntail + 33 + gp + gb + gl + 27 + ap + ab + al + 27 + ep + ed + el + 50 + rp + rb + rl + rf + 25 + ll in
  let tok_est = (tot_bytes + 3) / 4 in
  let ok = (tot > 0 && efc > 0 && efe == efc && dc > 0 && de == dc && tok_est < 2000 && grammar_infix_ok(st)==1) ? 1 : 0 in
  mode == 1 ? (
    ok == 0 ? (
      let w = sys_write(2, "GS_SPEC=FAIL reason=completeness_or_budget\n", 43) in
      1 + w * 0
    ) : (
      let w0 = sys_write(1, "GS_SPEC=PASS modules=", 21) in
      let w1 = sys_write(1, b, p0) in
      let w2 = sys_write(1, " tier0=", 7) in
      let w3 = sys_write(1, b + 16, p1) in
      let w4 = sys_write(1, " tier1=", 7) in
      let w5 = sys_write(1, b + 32, p2) in
      let w6 = sys_write(1, " tier2=", 7) in
      let w7 = sys_write(1, b + 48, p3) in
      let w8 = sys_write(1, " effects=", 9) in
      let w9 = sys_write(1, b + 64, p4) in
      let w9b = sys_write(1, " diags=", 7) in
      let w9c = sys_write(1, b + 112, p7) in
      let w10 = sys_write(1, " tokens_est=", 12) in
      let p5 = emit_u(b, 80, tok_est) - 80 in
      let w11 = sys_write(1, b + 80, p5) in
      let w12 = sys_write(1, " bytes=", 7) in
      let p6 = emit_u(b, 96, tot_bytes) - 96 in
      let w13 = sys_write(1, b + 96, p6) in
      let w14 = sys_write(1, " zero_libc=1\n", 13) in
      (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w9b + w9c + w10 + w11 + w12 + w13 + w14) * 0
    )
  ) :
  mode == 2 ? (
    let p5 = emit_u(b, 80, tok_est) - 80 in
    let p6 = emit_u(b, 96, tot_bytes) - 96 in
    let w0 = sys_write(1, "{\"status\":\"", 11) in
    let w1 = sys_write(1, ok == 1 ? "PASS" : "FAIL", 4) in
    let w2 = sys_write(1, "\",\"modules\":", 12) in
    let w3 = sys_write(1, b, p0) in
    let w4 = sys_write(1, ",\"tier0\":", 9) in
    let w5 = sys_write(1, b + 16, p1) in
    let w6 = sys_write(1, ",\"tier1\":", 9) in
    let w7 = sys_write(1, b + 32, p2) in
    let w8 = sys_write(1, ",\"tier2\":", 9) in
    let w9 = sys_write(1, b + 48, p3) in
    let w10 = sys_write(1, ",\"effects\":", 11) in
    let w11 = sys_write(1, b + 64, p4) in
    let w11b = sys_write(1, ",\"diags\":", 9) in
    let w11c = sys_write(1, b + 112, p7) in
    let w12 = sys_write(1, ",\"tokens_est\":", 14) in
    let w13 = sys_write(1, b + 80, p5) in
    let w14 = sys_write(1, ",\"bytes\":", 9) in
    let w15 = sys_write(1, b + 96, p6) in
    let w16 = sys_write(1, ",\"effect_list\":\"", 16) in
    let w17 = sys_write(1, eb, efl) in
    let w17b = sys_write(1, "\",\"diag_list\":\"", 15) in
    let w17c = sys_write(1, db, dl) in
    let wg0 = sys_write(1, "\",\"multiplicative_prec\":", 24) in
    let wg1 = sys_write(1, b+128, gp) in
    let wg2 = sys_write(1, ",\"multiplicative_bind\":", 23) in
    let wg3 = sys_write(1, b+144, gb) in
    let wg4 = sys_write(1, ",\"multiplicative_ops\":\"", 23) in
    let wg5 = sys_write(1, b+160, gl) in
    let wa0 = sys_write(1, "\",\"additive_prec\":", 18) in
    let wa1 = sys_write(1, b+176, ap) in
    let wa2 = sys_write(1, ",\"additive_bind\":", 17) in
    let wa3 = sys_write(1, b+192, ab) in
    let wa4 = sys_write(1, ",\"additive_ops\":\"", 17) in
    let wa5 = sys_write(1, b+208, al) in
    let we0 = sys_write(1, "\",\"equality_prec\":", 18) in
    let we1 = sys_write(1, b+224, ep) in
    let we2 = sys_write(1, ",\"equality_bind\":", 17) in
    let we3 = sys_write(1, b+240, ed) in
    let we4 = sys_write(1, ",\"equality_ops\":\"", 17) in
    let we5 = sys_write(1, b+256, el) in
    let wr0 = sys_write(1, "\",\"ordering_prec\":", 18) in
    let wr1 = sys_write(1, b+272, rp) in
    let wr2 = sys_write(1, ",\"ordering_bind\":", 17) in
    let wr3 = sys_write(1, b+288, rb) in
    let wr4 = sys_write(1, ",\"ordering_chain_flag\":", 23) in
    let wr5 = sys_write(1, b+320, rf) in
    let wr6 = sys_write(1, ",\"ordering_ops\":\"", 17) in
    let wr7 = sys_write(1, b+304, rl) in
    let wl0 = sys_write(1, "\",\"logical_rules\":\"", 19) in
    let wl1 = sys_write(1,b+336,ll) in
    let w18 = sys_write(1, "\",\"zero_libc\":1}\n", 17) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w11b + w11c + w12 + w13 + w14 + w15 + w16 + w17 + w17b + w17c + wg0 + wg1 + wg2 + wg3 + wg4 + wg5 + wa0 + wa1 + wa2 + wa3 + wa4 + wa5 + we0 + we1 + we2 + we3 + we4 + we5 + wr0 + wr1 + wr2 + wr3 + wr4 + wr5 + wr6 + wr7 + wl0 + wl1 + w18) * 0 + (ok == 1 ? 0 : 1)
  ) :
  mode == 5 ? (
    let w0 = sys_write(1, db, dl) in
    let w1 = sys_write(1, "\n", 1) in
    (w0 + w1) * 0
  ) :
  mode == 6 ? (
    let w0 = sys_write(1, "sys_openat, sys_read, sys_write, sys_close, sys_mmap_rw, sys_mkdir, sys_getdents64, sys_socket, sys_connect, sys_poll, sys_accept, sys_vfork, sys_execve, sys_wait4, sys_pipe2, sys_fsync, sys_statfs, sys_exit\n", 208) in
    w0 * 0
  ) : (
    let w0 = sys_write(1, "# GS Spec (<2K tok, live)\nPure-fn, zero-libc, DET=2/2 ELF64.\nSyntax: `fn f(a:int)->int=e;` | `let x=e1 in e2` | `c?t:f` | `int`(i64), `sys_mmap_rw(n)`, `(ptr,len)` | `iterate(step,n,acc,ctx)`.\nADTs: `record P{x:int,y:int}` | `enum S{A,B(int)}` | exhaustive `match s{A=>0,B(v)=>v}`.\nEffects: `effect(cap..) fn` (pure omits); `law` pre/post invariants; `effect-bpf` seccomp-BPF; `fs_ro` `0x20643`, `SOCK_STREAM`, `pipe2` `0x80800`.\nEF_*: ", 436) in
    let w1 = sys_write(1, eb, efl) in
    let wg0 = sys_write(1, "\nMultiplicative: prec=", 22) in
    let wg1 = sys_write(1, b+128, gp) in
    let wg2 = sys_write(1, " bind=", 6) in
    let wg3 = sys_write(1, b+144, gb) in
    let wg4 = sys_write(1, " ops=", 5) in
    let wg5 = sys_write(1, b+160, gl) in
    let wa0 = sys_write(1, "\nAdditive: prec=", 16) in
    let wa1 = sys_write(1, b+176, ap) in
    let wa2 = sys_write(1, " bind=", 6) in
    let wa3 = sys_write(1, b+192, ab) in
    let wa4 = sys_write(1, " ops=", 5) in
    let wa5 = sys_write(1, b+208, al) in
    let we0 = sys_write(1, "\nEquality: prec=", 16) in
    let we1 = sys_write(1, b+224, ep) in
    let we2 = sys_write(1, " bind=", 6) in
    let we3 = sys_write(1, b+240, ed) in
    let we4 = sys_write(1, " ops=", 5) in
    let we5 = sys_write(1, b+256, el) in
    let wr0 = sys_write(1, "\nOrdering descriptor: prec=", 27) in
    let wr1 = sys_write(1, b+272, rp) in
    let wr2 = sys_write(1, " bind=", 6) in
    let wr3 = sys_write(1, b+288, rb) in
    let wr4 = sys_write(1, " ops=", 5) in
    let wr5 = sys_write(1, b+304, rl) in
    let wr6 = sys_write(1, " chain_flag=", 12) in
    let wr7 = sys_write(1, b+320, rf) in
    let wl0 = sys_write(1, "\nLogical (op:prec/bind): ", 25) in
    let wl1 = sys_write(1,b+336,ll) in
    let w2 = sys_write(1, "\nSyscalls(18): `gs-spec --syscalls`.\nABI/Arena(`--dep std/arena.gs`): `k_{get,put}_{u32,u64}_le`, `buf_byte`/`buf_set_byte`, `cli_argc()`/`cli_argv_ptr(i)`.\nBuild: `--det-compile <src> <out> --no-isolate --cli --regions 0 --scalars 0 [--dep f]`; ABI `--regions R --scalars S [--scalar-result|--region-result] [--geo N]`.\nCLI: `gs brief|status|doctor|build|run|test|check|verify|land|query|patch|graph|replay|spec|help`; `gs-spec [--llm|--check|--json|--errors|--syscalls]`; targets `x86_64|aarch64|wasm32`.\nTraps:\n- String lits NOT NUL-term for `sys_openat`; copy to `mmap`+`0`, `AT_FDCWD=0-100`.\n- Verify `env -i PATH=\"\"` 2-run SHA-256 parity (`DET=2/2`).\n- No hardcoded `/srv/projects/...`; no tracked `.elf`/`.wasm` or new `.py/.sh/.mjs/.c` (use `.gs-cache/cas/`); FF push, no `--no-verify`.\n- Tie unused effect bindings with `x*0` against DCE.\n- Never pass string lits to user fns (`E_S2_RESOLVE`); use direct `sys_write` or `mmap`+`(ptr,len)`.\n- Standalone `fn main` needs `effect(...)` + `--cli` (else 8B stdin filter exits `2` on EOF).\nKit: keep stream state in `st` (`k_{get,put}_u64_le`+`iterate`); `import \"std/kit\"` sets `--cli --regions 0 --scalars 0 --no-isolate --scalar-result`.\nstd/manifest.tsv: ", 1212) in
    let w3 = sys_write(1, "manifest_modules=", 17) in
    let w4 = sys_write(1, b, p0) in
    let w5 = sys_write(1, " t0=", 4) in
    let w6 = sys_write(1, b + 16, p1) in
    let w7 = sys_write(1, " t1=", 4) in
    let w8 = sys_write(1, b + 32, p2) in
    let w9 = sys_write(1, " t2=", 4) in
    let w10 = sys_write(1, b + 48, p3) in
    let w11 = sys_write(1, " | core_tier0: math,checksum,binary,utf8,base64,cli,path,arena.\nDiag: `GS_ERR|<code>|<file>:<line>:<col>|<hint>` | flags: `--isolate|--no-isolate|--sys-fs-dir|--effect-mask` | `E_*`: `gs-spec --errors`.\n", 203) in
    (w0 + w1 + wg0 + wg1 + wg2 + wg3 + wg4 + wg5 + wa0 + wa1 + wa2 + wa3 + wa4 + wa5 + we0 + we1 + we2 + we3 + we4 + we5 + wr0 + wr1 + wr2 + wr3 + wr4 + wr5 + wr6 + wr7 + wl0 + wl1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11) * 0 + (ok == 1 ? 0 : 1)
  );

effect(openat, read, write, close, mmap, exit_group)
/// Entry point for generating GS compiler specification declarations.
fn main(x:int) -> int =
  let mode = flag_mode(cli_argc()) in
  mode == 4 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=unknown_flag usage=[--llm|--check|--json|--errors|--syscalls]\n", 80) in sys_exit(2 + e * 0)) :
  let st = sys_mmap_rw(4096) in
  let mbuf = sys_mmap_rw(65536) in
  let cbuf = sys_mmap_rw(524288) in
  let eb = sys_mmap_rw(1024) in
  let db = sys_mmap_rw(2048) in
  let dht = sys_mmap_rw(2048) in
  let pm_1024_0 = k_put_u64_le(st, 1024, 7597116742995047539) in
  let pm_1024_1 = k_put_u64_le(st, 1032, 8535293461668259174) in
  let pm_1024_2 = buf_set_byte(st, 1040, 0) in
  let fd1 = sys_openat(0 - 100, st + 1024 + (pm_1024_0 + pm_1024_1 + pm_1024_2) * 0, 655360, 0) in
  fd1 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_std_manifest (run from repo root)\n", 62) in sys_exit(1 + e * 0)) :
  let nr1 = sys_read(fd1, mbuf, 65535) in
  let cl1 = sys_close(fd1) in
  nr1 <= 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=empty_std_manifest\n", 39) in sys_exit(1 + (e + cl1) * 0)) :
  let um0 = k_put_u64_le(st, 32, 1) in
  let sr1 = iterate(scan_manifest, nr1, st + um0 * 0, mbuf) in
  let pm_1152_0 = k_put_u64_le(sr1, 1152, 8315667409749897076) in
  let pm_1152_1 = k_put_u64_le(sr1, 1160, 7306858825358799661) in
  let pm_1152_2 = k_put_u64_le(sr1, 1168, 7885630734158212974) in
  let pm_1152_3 = k_put_u64_le(sr1, 1176, 7306069440434301296) in
  let pm_1152_4 = k_put_u64_le(sr1, 1184, 495652334691) in
  let fd2 = sys_openat(0 - 100, sr1 + 1152 + (pm_1152_0 + pm_1152_1 + pm_1152_2 + pm_1152_3 + pm_1152_4) * 0, 655360, 0) in
  fd2 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_compiler_src\n", 41) in sys_exit(1 + (e + sr1) * 0)) :
  let nr2 = sys_read(fd2, cbuf, 65535) in
  let cl2 = sys_close(fd2) in
  nr2 <= 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=empty_compiler_src\n", 39) in sys_exit(1 + (e + cl2 + sr1) * 0)) :
  let ue0 = k_put_u64_le(sr1, 64, 1) in
  let ue1 = k_put_u64_le(sr1, 72, 0) in
  let ue2 = k_put_u64_le(sr1, 104, eb) in
  let sr2 = iterate(scan_ef_step, nr2, sr1 + (cl2 + ue0 + ue1 + ue2) * 0, cbuf) in
  let ud0 = k_put_u64_le(sr2, 200, 0) in
  let ud1 = k_put_u64_le(sr2, 208, 0) in
  let ud2 = k_put_u64_le(sr2, 216, db) in
  let ud3 = k_put_u64_le(sr2, 224, 0) in
  let ud4 = k_put_u64_le(sr2, 232, dht) in
  let ud5 = k_put_u64_le(sr2, 264, 0) in
  let sr3 = iterate(scan_diag_step, nr2, sr2 + (ud0 + ud1 + ud2 + ud3 + ud4 + ud5) * 0, cbuf) in
  let sbuf = sys_mmap_rw(65536) in
  let ps0 = k_put_u64_le(sr3, 1280, 7380385434744091251) in
  let ps1 = k_put_u64_le(sr3, 1288, 7960520464008441704) in
  let ps2 = k_put_u64_le(sr3, 1296, 126886998466932) in
  let fd3 = sys_openat(0 - 100, sr3 + 1280 + (ps0+ps1+ps2)*0, 655360, 0) in
  fd3 < 0 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=missing_canonical_syntax\n", 45) in sys_exit(1+e*0)) :
  let nr3 = sys_read(fd3,sbuf,65535) in
  let cl3 = sys_close(fd3) in
  nr3 <= 0 || nr3 == 65535 ? (let e = sys_write(2, "GS_SPEC=FAIL reason=invalid_canonical_syntax\n", 45) in sys_exit(1+(e+cl3)*0)) :
  let us = k_put_u64_le(sr3,280,nr3) in
  let sr4 = iterate(grammar_infix_scan,nr3,sr3+(us+cl3)*0,sbuf) in
  let rc = wr_summary(sr4, mode, 436, 1212, 203) in
  sys_exit(rc);
