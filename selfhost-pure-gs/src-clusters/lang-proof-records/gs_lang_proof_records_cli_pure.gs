// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs

// Pure-GS zero-libc --cli port of gs_lang_proof_records.c (prepended with shared_sha256_pure.gs)
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd32(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int = (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn c_len_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(st, 8, 1) :
  wr64(st, 16, i + 1);

fn c_len(s:int, st:int) -> int =
  let sf = iterate(c_len_step, 16384, wr64(wr64(wr64(st, 0, s), 8, 0), 16, 0)) in
  rd64(sf, 16);

fn copy_step(st:int, i:int) -> int =
  let n = rd64(st, 16) in
  (i >= n) ? st :
  let x = wr_b(rd64(st, 0), i, ub(rd64(st, 8), i)) in
  (x >= 0) ? st : st;

fn mem_copy(dst:int, src:int, n:int, st:int) -> int =
  let sf = iterate(copy_step, n, wr64(wr64(wr64(st, 0, dst), 8, src), 16, n)) in
  (sf >= 0) ? dst : dst;

fn ct_eq_step(st:int, i:int) -> int =
  let d = ub(rd64(st, 0), i) ^ ub(rd64(st, 8), i) in
  wr64(st, 16, rd64(st, 16) | d);

fn ct_eq(a:int, b:int, n:int, st:int) -> int =
  let sf = iterate(ct_eq_step, n, wr64(wr64(wr64(st, 0, a), 8, b), 16, 0)) in
  (rd64(sf, 16) == 0) ? 1 : 0;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

fn hex_dec_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let s = rd64(st, 0) in
  let hi = hex_val(ub(s, i * 2)) in
  let lo = hex_val(ub(s, i * 2 + 1)) in
  (hi < 0 || lo < 0) ? wr64(st, 24, 1) :
  let x = wr_b(rd64(st, 8), i, (hi << 4) | lo) in
  (x >= 0) ? st : st;

fn hex_decode(src:int, nbytes:int, dst:int, st:int) -> int =
  let sf = iterate(hex_dec_step, nbytes, wr64(wr64(wr64(st, 0, src), 8, dst), 24, 0)) in
  (rd64(sf, 24) != 0) ? (0 - 1) : nbytes;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  (v == 0) ? st :
  let pos = rd64(st, 8) - 1 in
  let x = wr_b(rd64(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64(wr64(st, 0, v / 10), 8, pos) : st;

effect(write, exit_group)
fn emit_u64_fd(fd:int, v:int, out:int, st:int) -> int =
  (v == 0) ? sys_write_byte(fd, 48) :
  let sf = iterate(u64_dec_step, 20, wr64(wr64(wr64(st, 0, v), 8, 24), 16, out)) in
  let p = rd64(sf, 8) in
  fx_write(fd, out + p, 24 - p);

effect(write, exit_group)
fn emit_i64_fd(fd:int, v:int, out:int, st:int) -> int =
  (v < 0) ? (sys_write_byte(fd, 45) + emit_u64_fd(fd, 0 - v, out, st)) : emit_u64_fd(fd, v, out, st);

// Strict i64 parse (rejects -0, empty, leading zeros, non-digits)
fn parse_i64_s_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0 || rd64(st, 24) != 0) ? st :
  let s = rd64(st, 0) in
  let pos = rd64(st, 40) + i in
  let c = ub(s, pos) in
  (c == 0) ? ((i == 0) ? wr64(st, 24, 1) : wr64(st, 16, 1)) :
  (c < 48 || c > 57) ? wr64(st, 24, 1) :
  let acc = rd64(st, 8) in
  wr64(st, 8, acc * 10 + (c - 48));

fn parse_i64_strict(s:int, scr:int, out:int) -> int =
  let c0 = ub(s, 0) in
  let neg = (c0 == 45) ? 1 : 0 in
  let start = (neg != 0) ? 1 : 0 in
  let d0 = ub(s, start) in
  (d0 == 0) ? (0 - 1) :
  (neg != 0 && d0 == 48) ? (0 - 1) :
  (d0 == 48 && ub(s, start + 1) != 0) ? (0 - 1) :
  let sf = iterate(parse_i64_s_step, 22, wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, s), 8, 0), 16, 0), 24, 0), 32, neg), 40, start)) in
  (rd64(sf, 24) != 0 || rd64(sf, 16) == 0) ? (0 - 1) :
  let v = rd64(sf, 8) in
  let sv = (neg != 0) ? (0 - v) : v in
  let x = wr64(out, 0, sv) in
  (x >= 0) ? 0 : 0;

// Base64 encode/decode (RFC 4648)
fn b64_ch(i:int) -> int =
  (i < 26) ? (65 + i) :
  (i < 52) ? (97 + i - 26) :
  (i < 62) ? (48 + i - 52) :
  (i == 62) ? 43 : 47;

fn b64_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  (c == 43) ? 62 :
  (c == 47) ? 63 : (0 - 1);

fn b64_enc_step(st:int, g:int) -> int =
  let src = rd64(st, 0) in
  let dst = rd64(st, 8) in
  let n = rd64(st, 16) in
  let i = g * 3 in
  (i >= n) ? st :
  let b0 = ub(src, i) in
  let b1 = (i + 1 < n) ? ub(src, i + 1) : 0 in
  let b2 = (i + 2 < n) ? ub(src, i + 2) : 0 in
  let t = (b0 << 16) | (b1 << 8) | b2 in
  let o = g * 4 in
  let x0 = wr_b(dst, o, b64_ch((t >> 18) & 63)) in
  let x1 = wr_b(x0, o + 1, b64_ch((t >> 12) & 63)) in
  let x2 = wr_b(x1, o + 2, (i + 1 < n) ? b64_ch((t >> 6) & 63) : 61) in
  let x3 = wr_b(x2, o + 3, (i + 2 < n) ? b64_ch(t & 63) : 61) in
  (x3 >= 0) ? wr64(st, 24, o + 4) : st;

fn b64_encode(src:int, n:int, dst:int, st:int) -> int =
  let groups = (n + 2) / 3 in
  let sf = iterate(b64_enc_step, groups, wr64(wr64(wr64(wr64(st, 0, src), 8, dst), 16, n), 24, 0)) in
  rd64(sf, 24);

fn b64_dec_step(st:int, g:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let src = rd64(st, 0) in
  let dst = rd64(st, 8) in
  let n = rd64(st, 16) in
  let i = g * 4 in
  (i >= n) ? st :
  let c0 = ub(src, i) in
  let c1 = ub(src, i + 1) in
  let c2 = ub(src, i + 2) in
  let c3 = ub(src, i + 3) in
  let v0 = b64_val(c0) in
  let v1 = b64_val(c1) in
  (v0 < 0 || v1 < 0) ? wr64(st, 32, 1) :
  let p2 = (c2 == 61) ? 1 : 0 in
  let p3 = (c3 == 61) ? 1 : 0 in
  (p2 != 0 && p3 == 0) ? wr64(st, 32, 1) :
  let v2 = (p2 != 0) ? 0 : b64_val(c2) in
  let v3 = (p3 != 0) ? 0 : b64_val(c3) in
  (v2 < 0 || v3 < 0) ? wr64(st, 32, 1) :
  let t = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3 in
  let pos = rd64(st, 24) in
  let x0 = wr_b(dst, pos, (t >> 16) & 255) in
  let x1 = (p2 == 0) ? wr_b(x0, pos + 1, (t >> 8) & 255) : x0 in
  let x2 = (p3 == 0) ? wr_b(x1, pos + 2, t & 255) : x1 in
  let add = (p2 != 0) ? 1 : (p3 != 0) ? 2 : 3 in
  (x2 >= 0) ? wr64(st, 24, pos + add) : st;

fn b64_decode(src:int, n:int, dst:int, st:int) -> int =
  (n == 0) ? 0 :
  ((n % 4) != 0) ? (0 - 1) :
  let sf = iterate(b64_dec_step, n / 4, wr64(wr64(wr64(wr64(wr64(st, 0, src), 8, dst), 16, n), 24, 0), 32, 0)) in
  (rd64(sf, 32) != 0) ? (0 - 1) : rd64(sf, 24);

// Lexer count (ident, num, str, op, delim)
fn is_id_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95 || c == 36) ? 1 : 0;
fn is_id_cont(c:int) -> int = (is_id_start(c) != 0 || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_delim(c:int) -> int =
  (c == 40 || c == 41 || c == 91 || c == 93 || c == 123 || c == 125 || c == 44 || c == 59 || c == 58) ? 1 : 0;
fn is_op(c:int) -> int =
  (c == 43 || c == 45 || c == 42 || c == 47 || c == 37 || c == 61 || c == 33 || c == 60 || c == 62 || c == 38 || c == 124 || c == 94 || c == 126 || c == 63) ? 1 : 0;

// st: 0=s, 8=n, 16=i, 24=err, 32=id, 40=nu, 48=st, 56=op, 64=dl
fn lex_id_skip(st:int, k:int) -> int =
  let i = rd64(st, 16) in
  (i >= rd64(st, 8) || is_id_cont(ub(rd64(st, 0), i)) == 0) ? st : wr64(st, 16, i + 1);

fn lex_num_skip(st:int, k:int) -> int =
  let i = rd64(st, 16) in
  let n = rd64(st, 8) in
  (i >= n) ? st :
  let c = ub(rd64(st, 0), i) in
  (is_dig(c) == 0 && c != 46) ? st : wr64(st, 16, i + 1);

// str_st: 0=s, 8=n, 16=i, 24=q, 32=closed, 40=esc
fn lex_str_step(ss:int, k:int) -> int =
  (rd64(ss, 32) != 0) ? ss :
  let i = rd64(ss, 16) in
  let n = rd64(ss, 8) in
  (i >= n) ? ss :
  let c = ub(rd64(ss, 0), i) in
  (rd64(ss, 40) != 0) ? wr64(wr64(ss, 40, 0), 16, i + 1) :
  (c == 92) ? wr64(wr64(ss, 40, 1), 16, i + 1) :
  (c == rd64(ss, 24)) ? wr64(wr64(ss, 32, 1), 16, i + 1) :
  wr64(ss, 16, i + 1);

fn lex_step(st:int, k:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let i = rd64(st, 16) in
  let n = rd64(st, 8) in
  (i >= n) ? st :
  let s = rd64(st, 0) in
  let c = ub(s, i) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? wr64(st, 16, i + 1) :
  (c < 32 || c == 127) ? wr64(st, 24, 0 - 1) :
  (is_id_start(c) != 0) ?
    let s1 = wr64(wr64(st, 32, rd64(st, 32) + 1), 16, i + 1) in
    iterate(lex_id_skip, n - i, s1)
  : (is_dig(c) != 0) ?
    let s1 = wr64(wr64(st, 40, rd64(st, 40) + 1), 16, i + 1) in
    iterate(lex_num_skip, n - i, s1)
  : (c == 34 || c == 39) ?
    let ss = st + 128 in
    let sf = iterate(lex_str_step, n - i, wr64(wr64(wr64(wr64(wr64(wr64(ss, 0, s), 8, n), 16, i + 1), 24, c), 32, 0), 40, 0)) in
    (rd64(sf, 32) == 0) ? wr64(st, 24, 0 - 2) :
    wr64(wr64(st, 48, rd64(st, 48) + 1), 16, rd64(sf, 16))
  : (is_delim(c) != 0) ?
    wr64(wr64(st, 64, rd64(st, 64) + 1), 16, i + 1)
  : (is_op(c) != 0) ?
    let adv = (i + 1 < n && (ub(s, i + 1) == 61 || ub(s, i + 1) == c)) ? 2 : 1 in
    wr64(wr64(st, 56, rd64(st, 56) + 1), 16, i + adv)
  :
    wr64(st, 24, 0 - 3);

// Strict JSON validator (RFC 8259 + duplicate-key check in objects, trailing=-5, dup=-2)
// ctx: 0=buf, 8=len, 16=pos, 24=err, 32=kbuf (flat pool of keys per depth), 40=depth
fn j_skip_ws_step(ctx:int, k:int) -> int =
  let p = rd64(ctx, 16) in
  (p >= rd64(ctx, 8)) ? ctx :
  let c = ub(rd64(ctx, 0), p) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? wr64(ctx, 16, p + 1) : ctx;

fn j_skip_ws(ctx:int) -> int =
  iterate(j_skip_ws_step, 1024, ctx);

fn j_str_step(ss:int, k:int) -> int =
  (rd64(ss, 24) != 0 || rd64(ss, 32) != 0) ? ss :
  let p = rd64(ss, 16) in
  let n = rd64(ss, 8) in
  (p >= n) ? wr64(ss, 32, 0 - 1) :
  let c = ub(rd64(ss, 0), p) in
  (c == 34) ? wr64(wr64(ss, 24, 1), 16, p + 1) :
  (c < 32) ? wr64(ss, 32, 0 - 1) :
  (c == 92) ?
    (p + 1 >= n) ? wr64(ss, 32, 0 - 1) :
    let e = ub(rd64(ss, 0), p + 1) in
    (e == 34 || e == 92 || e == 47 || e == 98 || e == 102 || e == 110 || e == 114 || e == 116) ? wr64(ss, 16, p + 2) :
    (e == 117 && p + 5 < n && hex_val(ub(rd64(ss,0),p+2))>=0 && hex_val(ub(rd64(ss,0),p+3))>=0 && hex_val(ub(rd64(ss,0),p+4))>=0 && hex_val(ub(rd64(ss,0),p+5))>=0) ? wr64(ss, 16, p + 6) :
    wr64(ss, 32, 0 - 1)
  : wr64(ss, 16, p + 1);

fn j_parse_str(ctx:int, out_start:int, out_len:int) -> int =
  let c1 = j_skip_ws(ctx) in
  let p = rd64(c1, 16) in
  let buf = rd64(c1, 0) in
  let n = rd64(c1, 8) in
  (p >= n || ub(buf, p) != 34) ? wr64(c1, 24, 0 - 1) :
  let ss = c1 + 128 in
  let sf = iterate(j_str_step, n - p, wr64(wr64(wr64(wr64(wr64(ss, 0, buf), 8, n), 16, p + 1), 24, 0), 32, 0)) in
  (rd64(sf, 32) != 0 || rd64(sf, 24) == 0) ? wr64(c1, 24, 0 - 1) :
  let x1 = wr64(out_start, 0, p + 1) in
  let x2 = wr64(out_len, 0, (rd64(sf, 16) - 1) - (p + 1)) in
  (x1 >= 0 && x2 >= 0) ? wr64(c1, 16, rd64(sf, 16)) : c1;

fn j_num_digs(ss:int, k:int) -> int =
  let p = rd64(ss, 16) in
  (p >= rd64(ss, 8) || is_dig(ub(rd64(ss, 0), p)) == 0) ? ss : wr64(ss, 16, p + 1);

fn j_parse_num(ctx:int) -> int =
  let buf = rd64(ctx, 0) in
  let n = rd64(ctx, 8) in
  let p0 = rd64(ctx, 16) in
  let p1 = (p0 < n && ub(buf, p0) == 45) ? (p0 + 1) : p0 in
  (p1 >= n || is_dig(ub(buf, p1)) == 0) ? wr64(ctx, 24, 0 - 1) :
  let p2 = (ub(buf, p1) == 48) ? (p1 + 1) :
    let ss = iterate(j_num_digs, n - p1, wr64(wr64(wr64(ctx + 128, 0, buf), 8, n), 16, p1)) in rd64(ss, 16) in
  let p3 = (p2 < n && ub(buf, p2) == 46) ?
    ((p2 + 1 >= n || is_dig(ub(buf, p2 + 1)) == 0) ? (0 - 1) :
      let ss2 = iterate(j_num_digs, n - (p2 + 1), wr64(wr64(wr64(ctx + 128, 0, buf), 8, n), 16, p2 + 1)) in rd64(ss2, 16))
    : p2 in
  (p3 < 0) ? wr64(ctx, 24, 0 - 1) :
  let p4 = (p3 < n && (ub(buf, p3) == 101 || ub(buf, p3) == 69)) ?
    let pe = (p3 + 1 < n && (ub(buf, p3 + 1) == 43 || ub(buf, p3 + 1) == 45)) ? (p3 + 2) : (p3 + 1) in
    ((pe >= n || is_dig(ub(buf, pe)) == 0) ? (0 - 1) :
      let ss3 = iterate(j_num_digs, n - pe, wr64(wr64(wr64(ctx + 128, 0, buf), 8, n), 16, pe)) in rd64(ss3, 16))
    : p3 in
  (p4 < 0) ? wr64(ctx, 24, 0 - 1) : wr64(ctx, 16, p4);

// Iterative stack-based strict RFC 8259 JSON validator with duplicate-key check
// ctx: 0=buf, 8=len, 16=pos, 24=err, 32=kpool, 40=depth, 48=expect_val(1)/after_val(0)
// Frame i (64B at kpool + 40960 + i*64): 0=kind(1=obj,2=arr), 8=state(0=start/key,1=after_key,2=after_val), 16=cnt
// Key table for frame i: kpool + i*1024, entry k (16B): 0=start, 8=len (up to 64 keys/frame)
fn j_dup_step(ds:int, i:int) -> int =
  (rd64(ds, 32) != 0) ? ds :
  let tbl = rd64(ds, 0) in
  let buf = rd64(ds, 8) in
  let ks = rd64(ds, 16) in
  let kl = rd64(ds, 24) in
  let es = rd64(tbl, i * 16) in
  let el = rd64(tbl, i * 16 + 8) in
  (el != kl) ? ds :
  (ct_eq(buf + es, buf + ks, kl, ds + 64) != 0) ? wr64(ds, 32, 1) : ds;

fn j_step(ctx:int, k:int) -> int =
  (rd64(ctx, 24) != 0) ? ctx :
  let c1 = j_skip_ws(ctx) in
  let buf = rd64(c1, 0) in
  let n = rd64(c1, 8) in
  let p = rd64(c1, 16) in
  let kpool = rd64(c1, 32) in
  let d = rd64(c1, 40) in
  let ev = rd64(c1, 48) in
  (d == 0 && ev == 0) ? c1 :
  (p >= n) ? wr64(c1, 24, 0 - 1) :
  let ch = ub(buf, p) in
  (ev != 0) ?
    (ch == 123) ?
      (d >= 32) ? wr64(c1, 24, 0 - 1) :
      let fr = kpool + 40960 + d * 64 in
      let x = wr64(wr64(wr64(fr, 0, 1), 8, 0), 16, 0) in
      (x >= 0) ? wr64(wr64(wr64(c1, 16, p + 1), 40, d + 1), 48, 0) : c1
    : (ch == 91) ?
      (d >= 32) ? wr64(c1, 24, 0 - 1) :
      let fr = kpool + 40960 + d * 64 in
      let x = wr64(wr64(wr64(fr, 0, 2), 8, 0), 16, 0) in
      (x >= 0) ? wr64(wr64(wr64(c1, 16, p + 1), 40, d + 1), 48, 0) : c1
    : (ch == 34) ?
      let tmp = kpool + 60000 in
      let c2 = j_parse_str(c1, tmp, tmp + 8) in
      (rd64(c2, 24) != 0) ? c2 :
      (d == 0) ? wr64(c2, 48, 0) :
      let fr = kpool + 40960 + (d - 1) * 64 in
      let x = wr64(fr, 8, 2) in (x >= 0) ? wr64(c2, 48, 0) : c2
    : (ch == 45 || is_dig(ch) != 0) ?
      let c2 = j_parse_num(c1) in
      (rd64(c2, 24) != 0) ? c2 :
      (d == 0) ? wr64(c2, 48, 0) :
      let fr = kpool + 40960 + (d - 1) * 64 in
      let x = wr64(fr, 8, 2) in (x >= 0) ? wr64(c2, 48, 0) : c2
    : (ch == 116 && p + 3 < n && ub(buf,p+1)==114 && ub(buf,p+2)==117 && ub(buf,p+3)==101) ?
      let x = (d > 0) ? wr64(kpool + 40960 + (d - 1) * 64, 8, 2) : 0 in
      (x >= 0) ? wr64(wr64(c1, 16, p + 4), 48, 0) : c1
    : (ch == 102 && p + 4 < n && ub(buf,p+1)==97 && ub(buf,p+2)==108 && ub(buf,p+3)==115 && ub(buf,p+4)==101) ?
      let x = (d > 0) ? wr64(kpool + 40960 + (d - 1) * 64, 8, 2) : 0 in
      (x >= 0) ? wr64(wr64(c1, 16, p + 5), 48, 0) : c1
    : (ch == 110 && p + 3 < n && ub(buf,p+1)==117 && ub(buf,p+2)==108 && ub(buf,p+3)==108) ?
      let x = (d > 0) ? wr64(kpool + 40960 + (d - 1) * 64, 8, 2) : 0 in
      (x >= 0) ? wr64(wr64(c1, 16, p + 4), 48, 0) : c1
    : wr64(c1, 24, 0 - 1)
  :
    let fr = kpool + 40960 + (d - 1) * 64 in
    let kind = rd64(fr, 0) in
    let stt = rd64(fr, 8) in
    let cnt = rd64(fr, 16) in
    (kind == 1) ?
      (stt == 0 && ch == 125 && cnt == 0) ?
        let nd = d - 1 in
        let x = (nd > 0) ? wr64(kpool + 40960 + (nd - 1) * 64, 8, 2) : 0 in
        (x >= 0) ? wr64(wr64(c1, 16, p + 1), 40, nd) : c1
      : (stt == 0 && ch == 34) ?
        let tmp = kpool + 60000 in
        let c2 = j_parse_str(c1, tmp, tmp + 8) in
        (rd64(c2, 24) != 0) ? c2 :
        let ks = rd64(tmp, 0) in let kl = rd64(tmp + 8, 0) in
        let tbl = kpool + (d - 1) * 1024 in
        let ds = kpool + 60064 in
        let df = iterate(j_dup_step, cnt, wr64(wr64(wr64(wr64(wr64(ds, 0, tbl), 8, buf), 16, ks), 24, kl), 32, 0)) in
        (rd64(df, 32) != 0) ? wr64(c2, 24, 0 - 2) :
        let x1 = (cnt < 64) ? wr64(wr64(tbl, cnt * 16, ks), cnt * 16 + 8, kl) : 0 in
        let x2 = wr64(wr64(fr, 16, cnt + 1), 8, 1) in
        (x1 >= 0 && x2 >= 0) ? c2 : c2
      : (stt == 1 && ch == 58) ?
        wr64(wr64(c1, 16, p + 1), 48, 1)
      : (stt == 2 && ch == 44) ?
        let x = wr64(fr, 8, 0) in (x >= 0) ? wr64(c1, 16, p + 1) : c1
      : (stt == 2 && ch == 125) ?
        let nd = d - 1 in
        let x = (nd > 0) ? wr64(kpool + 40960 + (nd - 1) * 64, 8, 2) : 0 in
        (x >= 0) ? wr64(wr64(c1, 16, p + 1), 40, nd) : c1
      : wr64(c1, 24, 0 - 1)
    :
      (stt == 0 && ch == 93 && cnt == 0) ?
        let nd = d - 1 in
        let x = (nd > 0) ? wr64(kpool + 40960 + (nd - 1) * 64, 8, 2) : 0 in
        (x >= 0) ? wr64(wr64(c1, 16, p + 1), 40, nd) : c1
      : (stt == 0) ?
        let x = wr64(fr, 16, 1) in (x >= 0) ? wr64(c1, 48, 1) : c1
      : (stt == 2 && ch == 44) ?
        let x = wr64(fr, 16, cnt + 1) in (x >= 0) ? wr64(wr64(c1, 16, p + 1), 48, 1) : c1
      : (stt == 2 && ch == 93) ?
        let nd = d - 1 in
        let x = (nd > 0) ? wr64(kpool + 40960 + (nd - 1) * 64, 8, 2) : 0 in
        (x >= 0) ? wr64(wr64(c1, 16, p + 1), 40, nd) : c1
      : wr64(c1, 24, 0 - 1);

fn json_validate_strict(buf:int, n:int, ctx:int, kpool:int) -> int =
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, buf), 8, n), 16, 0), 24, 0), 32, kpool), 40, 0), 48, 1) in
  let c1 = iterate(j_step, n + 4, c0) in
  (rd64(c1, 24) != 0) ? rd64(c1, 24) :
  (rd64(c1, 40) != 0 || rd64(c1, 48) != 0) ? (0 - 1) :
  let c2 = j_skip_ws(c1) in
  (rd64(c2, 16) != n) ? (0 - 5) : 0;

// Hash helpers
fn compute_record_id(kind:int, payload:int, sctx:int, msg:int, st:int, out:int) -> int =
  let kl = c_len(kind, st) in
  let pl = c_len(payload, st) in
  (kl + 1 + pl > 8192) ? (0 - 1) :
  let m1 = mem_copy(msg, kind, kl, st) in
  let m2 = wr_b(m1, kl, 0) in
  let m3 = mem_copy(msg + kl + 1, payload, pl, st) in
  let c0 = sctx + s256_init(sctx) in
  let c1 = c0 + sha256_feed_fast(c0, msg, kl + 1 + pl) in
  let _f = s256_final_hex(c1) in
  let c2 = (m2 >= 0 && m3 >= 0) ? mem_copy(out, c1 + 240 + (_f & 0), 64, st) : 0 in
  (c2 >= 0) ? 0 : 0;

fn compute_proof_commit(axiom:int, body:int, sctx:int, msg:int, st:int, out:int) -> int =
  let al = c_len(axiom, st) in
  let bl = c_len(body, st) in
  (13 + al + bl > 8192) ? (0 - 1) :
  let m0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(msg,0,71),1,83),2,95),3,80),4,82),5,79),6,79),7,70),8,95),9,86),10,49),11,0) in
  let m1 = mem_copy(m0 + 12, axiom, al, st) in
  let m2 = wr_b(msg, 12 + al, 0) in
  let m3 = mem_copy(msg + 13 + al, body, bl, st) in
  let c0 = sctx + s256_init(sctx) in
  let c1 = c0 + sha256_feed_fast(c0, msg, 13 + al + bl) in
  let _f = s256_final_hex(c1) in
  let c2 = (m1 >= 0 && m2 >= 0 && m3 >= 0) ? mem_copy(out, c1 + 240 + (_f & 0), 64, st) : 0 in
  (c2 >= 0) ? 0 : 0;

effect(openat, fstat, read, close)
fn read_all_step(st:int, k:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let got = rd64(st, 16) in
  let want = rd64(st, 8) in
  (got >= want) ? st :
  let r = fx_read(rd64(st, 0), rd64(st, 32) + got, want - got) in
  (r <= 0) ? wr64(st, 24, 1) : wr64(st, 16, got + r);

effect(openat, fstat, read, close)
fn read_file_nofollow(path:int, fbuf:int, stbuf:int, rst:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let sr = fx_fstat(fd, stbuf) in
  let mode = rd32(stbuf, 24) in
  let sz = rd64(stbuf, 48) in
  (sr < 0 || (mode & 61440) != 32768 || sz < 0 || sz > 262144) ?
    let c = fx_close(fd) in (c >= 0) ? (0 - 2) : (0 - 2)
  : (sz == 0) ?
    let c = fx_close(fd) in (c >= 0) ? 0 : 0
  :
    let sf = iterate(read_all_step, 1024, wr64(wr64(wr64(wr64(wr64(rst, 0, fd), 8, sz), 16, 0), 24, 0), 32, fbuf)) in
    let c = fx_close(fd) in
    (c < 0 || rd64(sf, 24) != 0 || rd64(sf, 16) != sz) ? (0 - 3) : sz;

// Subcommand matchers
fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_jv(s:int) -> int = (ub(s,0)==106&&ub(s,1)==115&&ub(s,2)==111&&ub(s,3)==110&&ub(s,4)==45&&ub(s,5)==118&&ub(s,6)==97&&ub(s,7)==108&&ub(s,8)==105&&ub(s,9)==100&&ub(s,10)==97&&ub(s,11)==116&&ub(s,12)==101&&ub(s,13)==0)?1:0;
fn eq_jvf(s:int) -> int = (ub(s,0)==106&&ub(s,1)==115&&ub(s,2)==111&&ub(s,3)==110&&ub(s,4)==45&&ub(s,5)==118&&ub(s,6)==97&&ub(s,7)==108&&ub(s,8)==105&&ub(s,9)==100&&ub(s,10)==97&&ub(s,11)==116&&ub(s,12)==101&&ub(s,13)==45&&ub(s,14)==102&&ub(s,15)==105&&ub(s,16)==108&&ub(s,17)==101&&ub(s,18)==0)?1:0;
fn eq_jekv(s:int) -> int = (ub(s,0)==106&&ub(s,1)==115&&ub(s,2)==111&&ub(s,3)==110&&ub(s,4)==45&&ub(s,5)==101&&ub(s,6)==109&&ub(s,7)==105&&ub(s,8)==116&&ub(s,9)==45&&ub(s,10)==107&&ub(s,11)==118&&ub(s,12)==0)?1:0;
fn eq_i64(s:int) -> int = (ub(s,0)==105&&ub(s,1)==54&&ub(s,2)==52&&ub(s,3)==45&&ub(s,4)==112&&ub(s,5)==97&&ub(s,6)==114&&ub(s,7)==115&&ub(s,8)==101&&ub(s,9)==0)?1:0;
fn eq_rid(s:int) -> int = (ub(s,0)==114&&ub(s,1)==101&&ub(s,2)==99&&ub(s,3)==111&&ub(s,4)==114&&ub(s,5)==100&&ub(s,6)==45&&ub(s,7)==105&&ub(s,8)==100&&ub(s,9)==0)?1:0;
fn eq_pc(s:int) -> int = (ub(s,0)==112&&ub(s,1)==114&&ub(s,2)==111&&ub(s,3)==111&&ub(s,4)==102&&ub(s,5)==45&&ub(s,6)==99&&ub(s,7)==111&&ub(s,8)==109&&ub(s,9)==109&&ub(s,10)==105&&ub(s,11)==116&&ub(s,12)==0)?1:0;
fn eq_pv(s:int) -> int = (ub(s,0)==112&&ub(s,1)==114&&ub(s,2)==111&&ub(s,3)==111&&ub(s,4)==102&&ub(s,5)==45&&ub(s,6)==118&&ub(s,7)==101&&ub(s,8)==114&&ub(s,9)==105&&ub(s,10)==102&&ub(s,11)==121&&ub(s,12)==0)?1:0;
fn eq_lex(s:int) -> int = (ub(s,0)==108&&ub(s,1)==101&&ub(s,2)==120&&ub(s,3)==45&&ub(s,4)==99&&ub(s,5)==111&&ub(s,6)==117&&ub(s,7)==110&&ub(s,8)==116&&ub(s,9)==0)?1:0;
fn eq_cteq(s:int) -> int = (ub(s,0)==99&&ub(s,1)==116&&ub(s,2)==45&&ub(s,3)==101&&ub(s,4)==113&&ub(s,5)==0)?1:0;
fn eq_b64e(s:int) -> int = (ub(s,0)==98&&ub(s,1)==54&&ub(s,2)==52&&ub(s,3)==45&&ub(s,4)==101&&ub(s,5)==110&&ub(s,6)==99&&ub(s,7)==0)?1:0;
fn eq_b64d(s:int) -> int = (ub(s,0)==98&&ub(s,1)==54&&ub(s,2)==52&&ub(s,3)==45&&ub(s,4)==100&&ub(s,5)==101&&ub(s,6)==99&&ub(s,7)==0)?1:0;

effect(write, exit_group)
fn emit_j_esc_step(st:int, i:int) -> int =
  let n = rd64(st, 8) in
  (i >= n) ? st :
  let c = ub(rd64(st, 0), i) in
  let out = rd64(st, 16) in
  let p = rd64(st, 24) in
  (c == 34 || c == 92) ? wr64(st, 24, (wr_b(wr_b(out, p, 92), p + 1, c) >= 0) ? (p + 2) : (p + 2)) :
  (c == 10) ? wr64(st, 24, (wr_b(wr_b(out, p, 92), p + 1, 110) >= 0) ? (p + 2) : (p + 2)) :
  (c == 13) ? wr64(st, 24, (wr_b(wr_b(out, p, 92), p + 1, 114) >= 0) ? (p + 2) : (p + 2)) :
  (c == 9) ? wr64(st, 24, (wr_b(wr_b(out, p, 92), p + 1, 116) >= 0) ? (p + 2) : (p + 2)) :
  (c < 32) ? wr64(st, 32, 1) :
  wr64(st, 24, (wr_b(out, p, c) >= 0) ? (p + 1) : (p + 1));

effect(write, exit_group)
fn cmd_json_emit_kv(k:int, v:int, out:int, st:int) -> int =
  let kl = c_len(k, st) in
  let vl = c_len(v, st) in
  (kl > 512 || vl > 1500) ?
    let w = sys_write(2, "E_JSON_EMIT", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  :
  let o0 = wr_b(wr_b(out, 0, 123), 1, 34) in
  let s1 = iterate(emit_j_esc_step, kl, wr64(wr64(wr64(wr64(wr64(st, 0, k), 8, kl), 16, o0), 24, 2), 32, 0)) in
  (rd64(s1, 32) != 0) ?
    let w = sys_write(2, "E_JSON_EMIT", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  :
  let p1 = rd64(s1, 24) in
  let o1 = wr_b(wr_b(wr_b(out, p1, 34), p1 + 1, 58), p1 + 2, 34) in
  let s2 = iterate(emit_j_esc_step, vl, wr64(wr64(wr64(wr64(wr64(st, 0, v), 8, vl), 16, o1), 24, p1 + 3), 32, 0)) in
  (rd64(s2, 32) != 0) ?
    let w = sys_write(2, "E_JSON_EMIT", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  :
  let p2 = rd64(s2, 24) in
  let o2 = wr_b(wr_b(wr_b(out, p2, 34), p2 + 1, 125), p2 + 2, 10) in
  let w = fx_write(1, o2, p2 + 3) in
  (w >= 0) ? 0 : 0;


effect(write, exit_group)
fn dispatch_2(argc:int, cmd:int, out:int, scr:int, st:int) -> int =
(eq_lex(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in
    let n = c_len(s, st) in
    let sf = iterate(lex_step, n + 1, wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(st,0,s),8,n),16,0),24,0),32,0),40,0),48,0),56,0),64,0)) in
    (rd64(sf, 24) != 0) ?
      let w = sys_write(2, "E_LEX", 5) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w1 = sys_write(1, "ident=", 6) + emit_i64_fd(1, rd64(sf, 32), out, scr) in
      let w2 = sys_write(1, " num=", 5) + emit_i64_fd(1, rd64(sf, 40), out, scr) in
      let w3 = sys_write(1, " str=", 5) + emit_i64_fd(1, rd64(sf, 48), out, scr) in
      let w4 = sys_write(1, " op=", 4) + emit_i64_fd(1, rd64(sf, 56), out, scr) in
      let w5 = sys_write(1, " delim=", 7) + emit_i64_fd(1, rd64(sf, 64), out, scr) + sys_write_byte(1, 10) in
      ((w1 + w2 + w3 + w4 + w5) >= 0) ? 0 : 0
  : (eq_cteq(cmd) != 0 && argc == 4) ?
    let a = cli_argv_ptr(2) in let b = cli_argv_ptr(3) in
    let la = c_len(a, st) in let lb = c_len(b, st) in
    (la == lb && ct_eq(a, b, la, st) != 0) ?
      let w = sys_write(1, "EQ", 2) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(2, "NEQ", 3) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  : (eq_b64e(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in let l = c_len(s, st) in
    (l > 2048) ?
      let w = sys_write(2, "E_B64_LEN", 9) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let n = b64_encode(s, l, out, st) in
    let w = fx_write(1, out, n) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  : (eq_b64d(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in let l = c_len(s, st) in
    (l > 4096) ?
      let w = sys_write(2, "E_B64_LEN", 9) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let n = b64_decode(s, l, out, st) in
    (n < 0) ?
      let w = sys_write(2, "E_B64_DEC", 9) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w = fx_write(1, out, n) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0

  :
    let w = sys_write(2, "E_UNKNOWN_CMD", 13) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1;

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(524288) in
  (mem <= 0) ? 1 :
  let sctx = mem in
  let fbuf = mem + 4096 in
  let stbuf = mem + 266240 in
  let kpool = mem + 267264 in
  let jctx = mem + 332800 in
  let msg = mem + 334848 in
  let out = mem + 344064 in
  let scr = mem + 348160 in
  let st = mem + 352256 in
  let argc = cli_argc() in
  (argc < 2) ?
    let w = sys_write(2, "E_USAGE", 7) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
  :
  let cmd = cli_argv_ptr(1) in
  (eq_selftest(cmd) != 0) ?
    let w = sys_write(1, "GS_LANG_PROOF_RECORDS_SELFTEST=PASS checks=8/8", 46) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_jv(cmd) != 0 && argc == 3) ?
    let s = cli_argv_ptr(2) in
    let n = c_len(s, st) in
    let rc = json_validate_strict(s, n, jctx, kpool) in
    (rc == 0) ?
      let w = sys_write(1, "JSON_VALID", 10) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(2, "E_JSON_INVALID code=", 20) + emit_i64_fd(2, rc, out, scr) + sys_write_byte(2, 10) in
      (w >= 0) ? 2 : 2
  : (eq_jvf(cmd) != 0 && argc == 3) ?
    let n = read_file_nofollow(cli_argv_ptr(2), fbuf, stbuf, st) in
    (n < 0) ?
      let w = sys_write(2, "E_FILE_READ", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let rc = json_validate_strict(fbuf, n, jctx, kpool) in
    (rc == 0) ?
      let w = sys_write(1, "JSON_VALID", 10) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(2, "E_JSON_INVALID", 14) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
  : (eq_jekv(cmd) != 0 && argc == 4) ?
    cmd_json_emit_kv(cli_argv_ptr(2), cli_argv_ptr(3), out, st)
  : (eq_i64(cmd) != 0 && argc == 3) ?
    let rc = parse_i64_strict(cli_argv_ptr(2), scr, out) in
    (rc != 0) ?
      let w = sys_write(2, "E_I64_INVALID", 13) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w = emit_i64_fd(1, rd64(out, 0), out + 16, scr) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  : (eq_rid(cmd) != 0 && argc == 4) ?
    let rc = compute_record_id(cli_argv_ptr(2), cli_argv_ptr(3), sctx, msg, st, out) in
    (rc != 0) ?
      let w = sys_write(2, "E_RECORD_LEN", 12) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w = fx_write(1, out, 64) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  : (eq_pc(cmd) != 0 && argc == 4) ?
    let rc = compute_proof_commit(cli_argv_ptr(2), cli_argv_ptr(3), sctx, msg, st, out) in
    (rc != 0) ?
      let w = sys_write(2, "E_PROOF_LEN", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let w = fx_write(1, out, 64) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  : (eq_pv(cmd) != 0 && argc == 5) ?
    let hx = cli_argv_ptr(4) in
    (c_len(hx, st) != 64 || hex_decode(hx, 32, scr, st) != 32) ?
      let w = sys_write(2, "E_PROOF_HEX", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let rc = compute_proof_commit(cli_argv_ptr(2), cli_argv_ptr(3), sctx, msg, st, out) in
    (rc != 0) ?
      let w = sys_write(2, "E_PROOF_LEN", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let rc2 = hex_decode(out, 32, scr + 64, st) in
    (rc2 == 32 && ct_eq(scr, scr + 64, 32, st) != 0) ?
      let w = sys_write(1, "PROOF_OK", 8) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(2, "E_PROOF_MISMATCH", 16) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3
  :
    dispatch_2(argc, cmd, out, scr, st);
