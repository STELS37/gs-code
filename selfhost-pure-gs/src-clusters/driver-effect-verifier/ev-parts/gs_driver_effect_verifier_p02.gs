fn ef_intrinsic_req_g7_1(b:int, p:int, len:int) -> int =
  ((len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 107 && buf_byte(b, p + 5) == 105 && buf_byte(b, p + 6) == 108 && buf_byte(b, p + 7) == 108) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 103 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 112 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 100) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 103 && buf_byte(b, p + 5) == 101 && buf_byte(b, p + 6) == 116 && buf_byte(b, p + 7) == 117 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 100) || (len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 100 && buf_byte(b, p + 5) == 117 && buf_byte(b, p + 6) == 112 && buf_byte(b, p + 7) == 50) || (len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 112 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 108 && buf_byte(b, p + 7) == 108) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 99 && buf_byte(b, p + 5) == 104 && buf_byte(b, p + 6) == 100 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114)) ? 256 : 0;

effect(mmap)
fn ef_intrinsic_req_g1_2(b:int, p:int, len:int) -> int =
  ((len == 8 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 97 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 99 && buf_byte(b, p + 7) == 101 && buf_byte(b, p + 8) == 115 && buf_byte(b, p + 9) == 115) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 116 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 116 && buf_byte(b, p + 8) == 102 && buf_byte(b, p + 9) == 115)) ? 48 : 0;

effect(mmap)
fn ef_intrinsic_req_g2_3(b:int, p:int, len:int) -> int =
  ((len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 102 && buf_byte(b, p + 5) == 97 && buf_byte(b, p + 6) == 108 && buf_byte(b, p + 7) == 108 && buf_byte(b, p + 8) == 111 && buf_byte(b, p + 9) == 99 && buf_byte(b, p + 10) == 97 && buf_byte(b, p + 11) == 116 && buf_byte(b, p + 12) == 101) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 108 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 104 && buf_byte(b, p + 7) == 111 && buf_byte(b, p + 8) == 119 && buf_byte(b, p + 9) == 110) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 114 && buf_byte(b, p + 5) == 109 && buf_byte(b, p + 6) == 100 && buf_byte(b, p + 7) == 105 && buf_byte(b, p + 8) == 114) || (len == 13 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 121 && buf_byte(b, p + 6) == 109 && buf_byte(b, p + 7) == 108 && buf_byte(b, p + 8) == 105 && buf_byte(b, p + 9) == 110 && buf_byte(b, p + 10) == 107 && buf_byte(b, p + 11) == 97 && buf_byte(b, p + 12) == 116) || (len == 10 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 115 && buf_byte(b, p + 5) == 121 && buf_byte(b, p + 6) == 110 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 102 && buf_byte(b, p + 9) == 115) || (len == 12 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 116 && buf_byte(b, p + 5) == 114 && buf_byte(b, p + 6) == 117 && buf_byte(b, p + 7) == 110 && buf_byte(b, p + 8) == 99 && buf_byte(b, p + 9) == 97 && buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101) || (len == 9 && buf_byte(b, p + 0) == 115 && buf_byte(b, p + 1) == 121 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 95 && buf_byte(b, p + 4) == 117 && buf_byte(b, p + 5) == 109 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 115 && buf_byte(b, p + 8) == 107)) ? 32 : 0;

effect(mmap)
fn ef_intrinsic_req(b:int, p:int, len:int) -> int =
  (let _r = ef_intrinsic_req_g0_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g1_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g1_1(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g1_2(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g2_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g2_1(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g2_2(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g2_3(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g3_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g4_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g5_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g5_1(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g6_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g7_0(b, p, len) in _r != 0 ? _r : ((let _r = ef_intrinsic_req_g7_1(b, p, len) in _r != 0 ? _r : (0))))))))))))))))))))))))))))));

// ---- arena layout (m = 16 MiB) ----
effect(mmap)
fn o_tmp(m:int) -> int = m;
effect(mmap)
fn o_out(m:int) -> int = m + 8192;
effect(mmap)
fn o_hint(m:int) -> int = m + 16384;
effect(mmap)
fn o_stat(m:int) -> int = m + 24576;
effect(mmap)
fn o_hdr(m:int) -> int = m + 28672;
// hdr offsets:
//  0: fn_cnt
//  8: pending_mask
// 16: err_flag
// 24: total_mask
// 32: line
// 40: pos
effect(mmap)
fn o_fns(m:int) -> int = m + 65536;     // 512 * 48 = 24576 B
// fn record layout (48 B):
//  0: name_off (offset in fbuf)
//  8: nlen
// 16: line
// 24: decl_mask
// 32: body_start
// 40: body_end
effect(mmap)
fn o_fbuf(m:int) -> int = m + 2097152;  // 4 MiB file buffer
fn fbuf_cap() -> int = 4194304;

// ---- primitive LE/u64 helpers ----
effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);
effect(mmap)
fn rd_u64_le(b:int, o:int) -> int =
  rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);
effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- cstr/buf helpers ----
effect(mmap)
fn cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);
effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  iterate(cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

effect(mmap)
fn mem_zero_step(acc:int, i:int, d:int) -> int =
  acc + (buf_set_byte(d, i, 0) & 0);
effect(mmap)
fn mem_zero(d:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_zero_step, n, 0, d);

effect(mmap)
fn mem_copy_step(acc:int, i:int, d:int, s:int) -> int =
  acc + (buf_set_byte(d, i, buf_byte(s, i)) & 0);
effect(mmap)
fn mem_copy(d:int, s:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, d, s);

effect(mmap)
fn sbuf_byte(dst:int, pos:int, v:int) -> int =
  pos + 1 + (buf_set_byte(dst, pos, v) & 0);

effect(mmap)
fn sbuf_cstr_step(st:int, i:int, dst:int, src:int) -> int =
  st < 0 ? st :
  let c = buf_byte(src, i) in
  c == 0 ? (-1 - st) : sbuf_byte(dst, st, c);
effect(mmap)
fn sbuf_cstr(dst:int, pos:int, src:int) -> int =
  let st = iterate(sbuf_cstr_step, 512, pos, dst, src) in
  st < 0 ? (-1 - st) : st;

effect(mmap)
fn sbuf_span(dst:int, pos:int, src:int, off:int, n:int) -> int =
  n <= 0 ? pos : (pos + n + (mem_copy(dst + pos, src + off, n) & 0));

effect(mmap)
fn fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));
effect(mmap)
fn fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);
effect(mmap)
fn sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(mmap)
fn parse_u64_step(st:int, i:int, s:int) -> int =
  st < 0 ? st :
  let c = buf_byte(s, i) in
  c == 0 ? (st | (1 << 56)) :
  (st & (1 << 56)) != 0 ? st :
  (c >= 48 && c <= 57) ? (st * 10 + (c - 48)) : -1;
effect(mmap)
fn parse_u64_dec(s:int) -> int =
  buf_byte(s, 0) == 0 ? -1 :
  let st = iterate(parse_u64_step, 20, 0, s) in
  st < 0 ? -1 : (st & 4294967295);

effect(write)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- file I/O (O_NOFOLLOW) ----
effect(mmap, openat, read, close, fstat)
fn read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
fn read_file_raw(m:int, path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > cap ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(read_loop_step, 1024, 0, fd, buf, sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  sz + (_cl & 0);

// ---- lexer helpers ----
fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
fn is_idstart(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eff_sep(c:int) -> int = (c == 32 || c == 9 || c == 44 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
fn ef_bit_name_wr(b:int, mask:int) -> int =
  (mask & 8) != 0 ? lit_bn_time(b) :
  (mask & 16) != 0 ? lit_bn_fs_ro(b) :
  (mask & 32) != 0 ? lit_bn_fs_rw(b) :
  (mask & 64) != 0 ? lit_bn_net_tcp(b) :
  (mask & 128) != 0 ? lit_bn_mem(b) :
  (mask & 256) != 0 ? lit_bn_proc(b) :
  lit_bn_unk(b);

effect(mmap, write)
fn emit_gs_err_hint(m:int, code_kind:int, src:int, line:int, hint_p:int) -> int =
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let p0 = lit_gs_err(b) in
  let p1 = code_kind == 1 ? (p0 + lit_e_unknown(b + p0)) :
           code_kind == 2 ? (p0 + lit_e_viol(b + p0)) :
           code_kind == 3 ? (p0 + lit_e_miss_file(b + p0)) :
           (p0 + lit_e_ioread(b + p0)) in
  let p2 = sbuf_byte(b, p1, 124) in
  let p3 = sbuf_cstr(b, p2, src) in
  let p4 = sbuf_byte(b, p3, 58) in
  let p5 = sbuf_u64(b, p4, line > 0 ? line : 1, tmp) in
  let p6 = sbuf_byte(b, p5, 58) in
  let p7 = sbuf_byte(b, p6, 49) in
  let p8 = sbuf_byte(b, p7, 124) in
  let p9 = sbuf_cstr(b, p8, hint_p) in
  let p10 = sbuf_byte(b, p9, 10) in
  let _w = write_all(2, b, p10) in
  let _ef = wr_u64_le(o_hdr(m), 16, 1) in
  -1 + ((_w + _ef) & 0);

// ---- BPF info emitter ----
fn ef_bpf_insns_for_mask(mask:int) -> int =
  let t  = (mask & 8) != 0 ? 1 : 0 in
  let ro = (mask & 16) != 0 ? 1 : 0 in
  let rw = (mask & 32) != 0 ? 1 : 0 in
  let nt = (mask & 64) != 0 ? 1 : 0 in
  let mm = (mask & 128) != 0 ? 1 : 0 in
  let pr = (mask & 256) != 0 ? 1 : 0 in
  let any_rd = (ro != 0 || rw != 0 || nt != 0) ? 1 : 0 in
  let any_wr = (rw != 0 || nt != 0) ? 1 : 0 in
  let any_fs = (ro != 0 || rw != 0) ? 1 : 0 in
  57 + 2 * any_rd - 3 * any_wr + 15 * t + 32 * any_fs + 36 * rw + 26 * nt + 4 * mm + 32 * pr;

effect(mmap, write)
fn ef_emit_bpf_info(m:int, mask:int) -> int =
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let insns = ef_bpf_insns_for_mask(mask) in
  let p0 = lit_bi_0(b) in
  let p1 = sbuf_u64(b, p0, mask, tmp) in
  let p2 = p1 + lit_bi_1(b + p1) in
  let p3 = sbuf_u64(b, p2, insns, tmp) in
  let p4 = p3 + lit_bi_2(b + p3) in
  let p5 = sbuf_u64(b, p4, insns * 8, tmp) in
  let p6 = p5 + lit_bi_3(b + p5) in
  let p7 = (mask & 8) != 0 ? (p6 + lit_bn_time(b + p6)) : p6 in
  let any1 = p7 > p6 ? 1 : 0 in
  let p8 = (mask & 16) != 0 ? (let _c = any1 == 1 ? sbuf_byte(b, p7, 44) : p7 in _c + lit_bn_fs_ro(b + _c)) : p7 in
  let any2 = p8 > p6 ? 1 : 0 in
  let p9 = (mask & 32) != 0 ? (let _c = any2 == 1 ? sbuf_byte(b, p8, 44) : p8 in _c + lit_bn_fs_rw(b + _c)) : p8 in
  let any3 = p9 > p6 ? 1 : 0 in
  let p10 = (mask & 64) != 0 ? (let _c = any3 == 1 ? sbuf_byte(b, p9, 44) : p9 in _c + lit_bn_net_tcp(b + _c)) : p9 in
  let any4 = p10 > p6 ? 1 : 0 in
  let p11 = (mask & 128) != 0 ? (let _c = any4 == 1 ? sbuf_byte(b, p10, 44) : p10 in _c + lit_bn_mem(b + _c)) : p10 in
  let any5 = p11 > p6 ? 1 : 0 in
  let p12 = (mask & 256) != 0 ? (let _c = any5 == 1 ? sbuf_byte(b, p11, 44) : p11 in _c + lit_bn_proc(b + _c)) : p11 in
  let p13 = p12 == p6 ? (p12 + lit_bn_none(b + p12)) : p12 in
  let p14 = sbuf_byte(b, p13, 10) in
  let _w = write_all(1, b, p14) in
  0 + (_w & 0);

// ---- scanning helpers ----
effect(mmap)
fn skip_nl_comment_step(pos:int, _i:int, fb:int, end:int) -> int =
  pos >= end ? end : (buf_byte(fb, pos) == 10 ? pos : pos + 1);

effect(mmap)
fn skip_str_step(st:int, _i:int, fb:int, end:int) -> int =
  // st: pos (0..31) | line (32..59) | done (60)
  (st & (1 << 60)) != 0 ? st :
  let pos = st & 4294967295 in
  let ln = (st >> 32) & 268435455 in
  pos >= end ? (pos | (ln << 32) | (1 << 60)) :
  let c = buf_byte(fb, pos) in
  (c == 92 && pos + 1 < end) ?
    (let c2 = buf_byte(fb, pos + 1) in ((pos + 2) | ((ln + (c2 == 10 ? 1 : 0)) << 32))) :
  c == 34 ? ((pos + 1) | (ln << 32) | (1 << 60)) :
  ((pos + 1) | ((ln + (c == 10 ? 1 : 0)) << 32));

effect(mmap)
fn skip_ws_step(pos:int, _i:int, fb:int, end:int) -> int =
  pos >= end ? end : (is_ws(buf_byte(fb, pos)) == 1 ? pos + 1 : pos);

effect(mmap)
fn skip_eff_sep_step(st:int, _i:int, fb:int, end:int) -> int =
  let pos = st & 4294967295 in
  let ln = (st >> 32) & 268435455 in
  pos >= end ? st :
  let c = buf_byte(fb, pos) in
  is_eff_sep(c) == 1 ? ((pos + 1) | ((ln + (c == 10 ? 1 : 0)) << 32)) : st;

effect(mmap)
fn scan_ident_step(pos:int, _i:int, fb:int, end:int) -> int =
  pos >= end ? end : (is_ident(buf_byte(fb, pos)) == 1 ? pos + 1 : pos);

effect(mmap)
fn skip_to_paren_step(pos:int, _i:int, fb:int, end:int) -> int =
  pos >= end ? end :
  let c = buf_byte(fb, pos) in
  (c == 40 || c == 10 || c == 59) ? pos : pos + 1;

effect(mmap)
fn skip_bal_paren_step(st:int, _i:int, fb:int, end:int) -> int =
  // st: pos (0..27) | ln (28..51) | depth (52..61) | done (62)
  (st & (1 << 62)) != 0 ? st :
  let pos = st & 268435455 in
  let ln = (st >> 28) & 16777215 in
  let pd = (st >> 52) & 1023 in
  pos >= end ? (st | (1 << 62)) :
  let c = buf_byte(fb, pos) in
  let nln = ln + (c == 10 ? 1 : 0) in
  let npd = c == 40 ? pd + 1 : (c == 41 ? pd - 1 : pd) in
  ((pos + 1) | (nln << 28) | (npd << 52) | (npd == 0 ? (1 << 62) : 0));

effect(mmap)
fn skip_to_eq_step(st:int, _i:int, fb:int, end:int) -> int =
  let pos = st & 4294967295 in
  let ln = (st >> 32) & 268435455 in
  pos >= end ? st :
  let c = buf_byte(fb, pos) in
  (c == 61 || c == 59) ? st : ((pos + 1) | ((ln + (c == 10 ? 1 : 0)) << 32));

effect(mmap)
fn skip_body_step(st:int, _i:int, fb:int, end:int) -> int =
  // st: pos (0..27) | ln (28..51) | in_str (52) | done (53)
  (st & (1 << 53)) != 0 ? st :
  let pos = st & 268435455 in
  let ln = (st >> 28) & 16777215 in
  let ins = (st >> 52) & 1 in
  pos >= end ? (st | (1 << 53)) :
  let c = buf_byte(fb, pos) in
  (ins == 0 && c == 47 && pos + 1 < end && buf_byte(fb, pos + 1) == 47) ?
    (let np = iterate(skip_nl_comment_step, 4096, pos, fb, end) in (np | (ln << 28))) :
  let nln = ln + (c == 10 ? 1 : 0) in
  (c == 34 && (pos == 0 || buf_byte(fb, pos - 1) != 92)) ?
    ((pos + 1) | (nln << 28) | ((1 - ins) << 52)) :
  (ins == 0 && c == 59) ?
    (pos | (nln << 28) | (1 << 53)) :
    ((pos + 1) | (nln << 28) | (ins << 52));

// ---- effect(...) list parser ----
effect(mmap, write)
fn parse_eff_list_step(st:int, _i:int, m:int, fb:int, end:int, src:int, is_inline:int, fn_line:int) -> int =
  // st: pos (0..27) | ln (28..47) | mask (48..59) | done (60)
  (st & (1 << 60)) != 0 ? st :
  let pos0 = st & 268435455 in
  let ln0 = (st >> 28) & 1048575 in
  let mask = (st >> 48) & 4095 in
  let ss = iterate(skip_eff_sep_step, 256, pos0 | (ln0 << 32), fb, end) in
  let pos = ss & 4294967295 in
  let ln = (ss >> 32) & 1048575 in
  (pos >= end || buf_byte(fb, pos) == 41) ?
    (pos | (ln << 28) | (mask << 48) | (1 << 60)) :
  let es = pos in
  let ee = iterate(scan_ident_step, 64, es, fb, end) in
  let elen = ee - es in
  let bit = ef_name_to_bit(fb, es, elen) in
  bit < 0 ?
    (let hp = o_hint(m) in
     let _hl = is_inline == 0 ?
       (let _l = lit_h_unk_eff(hp) in buf_set_byte(hp, _l, 0) & 0) :
       (let _l = lit_h_unk_eff_p(hp) in
        let _p1 = sbuf_span(hp, _l, fb, es, elen < 64 ? elen : 64) in
        buf_set_byte(hp, _p1, 0) & 0) in
     let _er = emit_gs_err_hint(m, 1, src, is_inline == 0 ? ln : fn_line, hp + (_hl & 0)) in
     (ee | (ln << 28) | (mask << 48) | (1 << 60) + (_er & 0))) :
  (ee | (ln << 28) | ((mask | bit) << 48));

// ---- fn lookup ----
effect(mmap)
fn span_eq_span(fb:int, p1:int, l1:int, p2:int, l2:int) -> int =
  l1 != l2 ? 0 :
  (l1 == 0 ? 1 :
   let ok = iterate(cstr_span_eq_step, l1, 1, fb, p1, p2) in ok);
effect(mmap)
fn cstr_span_eq_step(ok:int, i:int, fb:int, p1:int, p2:int) -> int =
  ok != 1 ? 0 : (buf_byte(fb, p1 + i) == buf_byte(fb, p2 + i) ? 1 : 0);

effect(mmap)
fn ef_find_fn_step(found:int, i:int, m:int, fb:int, ids:int, idl:int) -> int =
  found >= 0 ? found :
  let rec = o_fns(m) + i * 48 in
  (rd_u64_le(rec, 8) == idl && span_eq_span(fb, rd_u64_le(rec, 0), idl, ids, idl) == 1) ? i : -1;

effect(mmap)
fn ef_find_fn(m:int, fb:int, ids:int, idl:int) -> int =
  let cnt = rd_u64_le(o_hdr(m), 0) in
  cnt <= 0 ? -1 : iterate(ef_find_fn_step, cnt, -1, m, fb, ids, idl);

// ---- pass 1: collect functions & strip/validate effect(...) ----
effect(mmap, write)
fn scan_top_step(acc:int, _i:int, m:int, fb:int, flen:int, src:int) -> int =
  let h = o_hdr(m) in
  rd_u64_le(h, 16) != 0 ? flen :
  let pos = rd_u64_le(h, 40) in
  pos >= flen ? flen :
  let ln = rd_u64_le(h, 32) in
  let c = buf_byte(fb, pos) in
  // line comment
  (c == 47 && pos + 1 < flen && buf_byte(fb, pos + 1) == 47) ?
    (let np = iterate(skip_nl_comment_step, 4096, pos, fb, flen) in
     let _wp = wr_u64_le(h, 40, np) in acc + (_wp & 0)) :
  // string literal
  c == 34 ?
    (let st = iterate(skip_str_step, 4096, (pos + 1) | (ln << 32), fb, flen) in
     let _wp = wr_u64_le(h, 40, st & 4294967295) in
     let _wl = wr_u64_le(h, 32, (st >> 32) & 268435455) in
     acc + ((_wp + _wl) & 0)) :
  // leading effect(...)
  (c == 101 && pos + 6 < flen &&
   buf_byte(fb, pos + 1) == 102 && buf_byte(fb, pos + 2) == 102 &&
   buf_byte(fb, pos + 3) == 101 && buf_byte(fb, pos + 4) == 99 && buf_byte(fb, pos + 5) == 116 &&
   (pos == 0 || is_ident(buf_byte(fb, pos - 1)) == 0)) ?
    (let j0 = iterate(skip_ws_step, 64, pos + 6, fb, flen) in
     (j0 < flen && buf_byte(fb, j0) == 40) ?
       (let ps = iterate(parse_eff_list_step, 64, (j0 + 1) | (ln << 28), m, fb, flen, src, 0, ln) in
        let j1 = ps & 268435455 in
        let ln1 = (ps >> 28) & 1048575 in
        let hm = (ps >> 48) & 4095 in
        let j2 = (j1 < flen && buf_byte(fb, j1) == 41) ? j1 + 1 : j1 in
        let j3 = iterate(skip_ws_step, 64, j2, fb, flen) in
        let j4 = (j3 < flen && buf_byte(fb, j3) == 10) ? j3 + 1 : j3 in
        let ln2 = ln1 + ((j3 < flen && buf_byte(fb, j3) == 10) ? 1 : 0) in
        let _wm = wr_u64_le(h, 8, rd_u64_le(h, 8) | hm) in
        let _wp = wr_u64_le(h, 40, j4) in
        let _wl = wr_u64_le(h, 32, ln2) in
        acc + ((_wm + _wp + _wl) & 0)) :
       (let _wp = wr_u64_le(h, 40, pos + 1) in acc + (_wp & 0))) :
  // top-level fn <name>(...) [effect(...)] ... = ... ;
  (c == 102 && pos + 2 < flen && buf_byte(fb, pos + 1) == 110 && is_ws(buf_byte(fb, pos + 2)) == 1 &&
   (pos == 0 || is_ident(buf_byte(fb, pos - 1)) == 0)) ?
    (let fn_line = ln in
     let ns = iterate(skip_ws_step, 64, pos + 2, fb, flen) in
     let ne = iterate(scan_ident_step, 128, ns, fb, flen) in
     let p_op = iterate(skip_to_paren_step, 128, ne, fb, flen) in
     let bp = (p_op < flen && buf_byte(fb, p_op) == 40) ?
       iterate(skip_bal_paren_step, 1024, (p_op + 1) | (ln << 28) | (1 << 52), fb, flen) :
       (p_op | (ln << 28)) in
     let after_p = bp & 268435455 in
     let ln_p = (bp >> 28) & 16777215 in
     let w0 = iterate(skip_ws_step, 64, after_p, fb, flen) in
     let pm = rd_u64_le(h, 8) in
     let _cp = wr_u64_le(h, 8, 0) in
     let has_inl = (w0 + 6 < flen &&
       buf_byte(fb, w0) == 101 && buf_byte(fb, w0 + 1) == 102 && buf_byte(fb, w0 + 2) == 102 &&
       buf_byte(fb, w0 + 3) == 101 && buf_byte(fb, w0 + 4) == 99 && buf_byte(fb, w0 + 5) == 116) ?
       (let j0 = iterate(skip_ws_step, 64, w0 + 6, fb, flen) in (j0 < flen && buf_byte(fb, j0) == 40) ? 1 : 0) : 0 in
     let inl_res = has_inl == 1 ?
       (let j0 = iterate(skip_ws_step, 64, w0 + 6, fb, flen) in
        iterate(parse_eff_list_step, 64, (j0 + 1) | (ln_p << 28) | (pm << 48), m, fb, flen, src, 1, fn_line)) :
       (w0 | (ln_p << 28) | (pm << 48)) in
     let i_eq0 = inl_res & 268435455 in
     let i_eq1 = (has_inl == 1 && i_eq0 < flen && buf_byte(fb, i_eq0) == 41) ? i_eq0 + 1 : i_eq0 in
     let ln_e = (inl_res >> 28) & 1048575 in
     let dm = (inl_res >> 48) & 4095 in
     let eqs = iterate(skip_to_eq_step, 256, i_eq1 | (ln_e << 32), fb, flen) in
     let eqp = eqs & 4294967295 in
     let ln_q = (eqs >> 32) & 16777215 in
     let bstart = (eqp < flen && buf_byte(fb, eqp) == 61) ? eqp + 1 : eqp in
     let bs = (eqp < flen && buf_byte(fb, eqp) == 61) ?
       iterate(skip_body_step, 8192, bstart | (ln_q << 28), fb, flen) :
       (eqp | (ln_q << 28)) in
     let bend = bs & 268435455 in
     let ln_b = (bs >> 28) & 16777215 in
     let fcnt = rd_u64_le(h, 0) in
     let _add = (ne > ns && fcnt < 512 && rd_u64_le(h, 16) == 0) ?
       (let rec = o_fns(m) + fcnt * 48 in
        let _0 = wr_u64_le(rec, 0, ns) in
        let _1 = wr_u64_le(rec, 8, ne - ns) in
        let _2 = wr_u64_le(rec, 16, fn_line) in
        let _3 = wr_u64_le(rec, 24, dm) in
        let _4 = wr_u64_le(rec, 32, bstart) in
        let _5 = wr_u64_le(rec, 40, bend) in
        let _6 = wr_u64_le(h, 0, fcnt + 1) in
        (_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0) : 0 in
     let _wp = wr_u64_le(h, 40, bend) in
     let _wl = wr_u64_le(h, 32, ln_b) in
     acc + ((_cp + _add + _wp + _wl) & 0)) :
  (let _wp = wr_u64_le(h, 40, pos + 1) in
   let _wl = c == 10 ? wr_u64_le(h, 32, ln + 1) : 0 in
   acc + ((_wp + _wl) & 0));

// ---- pass 2: verify intrinsic & call-graph effects ----
effect(mmap, write)
fn check_body_step(st:int, _i:int, m:int, fb:int, fidx:int, dm:int, end:int, src:int) -> int =
  // st: pos (0..31) | line (32..59)
  rd_u64_le(o_hdr(m), 16) != 0 ? st :
  let pos = st & 4294967295 in
  let ln = (st >> 32) & 268435455 in
  pos >= end ? st :
  let c = buf_byte(fb, pos) in
  c == 10 ? ((pos + 1) | ((ln + 1) << 32)) :
  (c == 47 && pos + 1 < end && buf_byte(fb, pos + 1) == 47) ?
    (let np = iterate(skip_nl_comment_step, 4096, pos, fb, end) in (np | (ln << 32))) :
  c == 34 ?
    (let sr = iterate(skip_str_step, 4096, (pos + 1) | (ln << 32), fb, end) in
     ((sr & 4294967295) | (((sr >> 32) & 268435455) << 32))) :
  is_idstart(c) == 1 ?
    (let ids = pos in
     let ide = iterate(scan_ident_step, 128, ids, fb, end) in
     let idl = ide - ids in
     let q = iterate(skip_ws_step, 64, ide, fb, end) in
     (q < end && buf_byte(fb, q) == 40) ?
       (let req = ef_intrinsic_req(fb, ids, idl) in
        req != 0 ?
          ((dm & req) == 0 ?
            (let hp = o_hint(m) in
             let frec = o_fns(m) + fidx * 48 in
             let p0 = lit_h_fn_p(hp) in
             let p1 = sbuf_span(hp, p0, fb, rd_u64_le(frec, 0), rd_u64_le(frec, 8) < 64 ? rd_u64_le(frec, 8) : 64) in
             let p2 = p1 + lit_h_missing_p(hp + p1) in
             let p3 = p2 + ef_bit_name_wr(hp + p2, req) in
             let _z = buf_set_byte(hp, p3, 0) in
             let _er = emit_gs_err_hint(m, 2, src, ln, hp + (_z & 0)) in
             (ide | (ln << 32) + (_er & 0))) :
            (ide | (ln << 32))) :
          (let ci = ef_find_fn(m, fb, ids, idl) in
           (ci >= 0 && ci != fidx) ?
             (let crec = o_fns(m) + ci * 48 in
              let missing = rd_u64_le(crec, 24) & (dm ^ 4095) in
              missing != 0 ?
                (let hp = o_hint(m) in
                 let frec = o_fns(m) + fidx * 48 in
                 let p0 = lit_h_fn_p(hp) in
                 let p1 = sbuf_span(hp, p0, fb, rd_u64_le(frec, 0), rd_u64_le(frec, 8) < 48 ? rd_u64_le(frec, 8) : 48) in
                 let p2 = p1 + lit_h_calls_p(hp + p1) in
                 let p3 = sbuf_span(hp, p2, fb, rd_u64_le(crec, 0), rd_u64_le(crec, 8) < 48 ? rd_u64_le(crec, 8) : 48) in
                 let p4 = p3 + lit_h_missing_p(hp + p3) in
                 let p5 = p4 + ef_bit_name_wr(hp + p4, missing) in
                 let _z = buf_set_byte(hp, p5, 0) in
                 let _er = emit_gs_err_hint(m, 2, src, ln, hp + (_z & 0)) in
                 (ide | (ln << 32) + (_er & 0))) :
                (ide | (ln << 32))) :
             (ide | (ln << 32)))) :
       (ide | (ln << 32))) :
  ((pos + 1) | (ln << 32));

effect(mmap, write)
fn check_fn_step(acc:int, fidx:int, m:int, fb:int, src:int) -> int =
  let h = o_hdr(m) in
  rd_u64_le(h, 16) != 0 ? acc :
  let rec = o_fns(m) + fidx * 48 in
  let dm = rd_u64_le(rec, 24) in
  let _wt = wr_u64_le(h, 24, rd_u64_le(h, 24) | dm) in
  let bs = rd_u64_le(rec, 32) in
  let be = rd_u64_le(rec, 40) in
  let ln = rd_u64_le(rec, 16) in
  let _sc = be > bs ? iterate(check_body_step, 8192, bs | (ln << 32), m, fb, fidx, dm, be, src) : 0 in
  acc + ((_wt + _sc) & 0);

// ---- command ----
effect(mmap, openat, read, write, close, fstat)
fn cmd_check_effects(m:int, src:int) -> int =
  let h = o_hdr(m) in
  let _hz = mem_zero(h, 64) in
  let _wl = wr_u64_le(h + (_hz & 0), 32, 1) in
  let fb = o_fbuf(m) in
  let flen = read_file_raw(m, src, fb, fbuf_cap()) in
  flen == -2 ? (let hp = o_hint(m) in let _l = lit_h_miss_file(hp) in let _z = buf_set_byte(hp, _l, 0) in (emit_gs_err_hint(m, 3, src, 1, hp + (_z & 0)) & 0) + 1) :
  flen == -40 ? (let hp = o_hint(m) in let _l = lit_h_miss_file(hp) in let _z = buf_set_byte(hp, _l, 0) in (emit_gs_err_hint(m, 3, src, 1, hp + (_z & 0)) & 0) + 1) :
  flen < 0 ? (let hp = o_hint(m) in let _l = lit_h_ioread(hp) in let _z = buf_set_byte(hp, _l, 0) in (emit_gs_err_hint(m, 4, src, 1, hp + (_z & 0)) & 0) + 1) :
  let _p1 = flen > 0 ? iterate(scan_top_step, 32768, 0, m, fb, flen, src) : 0 in
  let err1 = rd_u64_le(h + (_p1 & 0) + (_wl & 0), 16) in
  err1 != 0 ? 1 :
  let fcnt = rd_u64_le(h, 0) in
  let _p2 = fcnt > 0 ? iterate(check_fn_step, fcnt, 0, m, fb, src) : 0 in
  let err2 = rd_u64_le(h + (_p2 & 0), 16) in
  err2 != 0 ? 1 :
  ef_emit_bpf_info(m, rd_u64_le(h, 24));

// ---- main ----
effect(mmap, openat, read, write, close, fstat, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = o_tmp(m) in
  argc < 2 ?
    (let _w = write_all(2, o_out(m), lit_usage(o_out(m))) in sys_exit(2 + (_w & 0))) :
  cstr_eq(cli_argv_ptr(1), t + (lit_cmd_check(t) & 0)) == 1 ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_check_effects(m, cli_argv_ptr(2)))) :
  cstr_eq(cli_argv_ptr(1), t + (lit_cmd_bpf(t) & 0)) == 1 ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage(o_out(m))) in sys_exit(2 + (_w & 0))) :
      let mv = parse_u64_dec(cli_argv_ptr(2)) in
      mv < 0 ? (let _w = write_all(2, o_out(m), lit_usage(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(ef_emit_bpf_info(m, mv))) :
  (let b = o_out(m) in
   let p0 = lit_unk_pfx(b) in
   let p1 = sbuf_cstr(b, p0, cli_argv_ptr(1)) in
   let p2 = p1 + lit_unk_sfx(b + p1) in
   let _w = write_all(2, b, p2) in sys_exit(2 + (_w & 0)));
