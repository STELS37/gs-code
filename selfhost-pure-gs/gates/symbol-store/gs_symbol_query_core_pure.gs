// Pure-GS Zero-Libc Port of gs_cap_effect_gate.c
// DET=true, zero libc, zero heap, lstat + O_NOFOLLOW, in-process FIPS 180-4 SHA-256

// --- Low-level byte & integer helpers ---
fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off+1) << 8);

fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off+1) << 8) | (ub(p, off+2) << 16) | (ub(p, off+3) << 24);

fn rd64(p:int, off:int) -> int =
  rd32(p, off) | (rd32(p, off+4) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in
  let b2 = wr_b(b1, off+1, v >> 8) in
  let b3 = wr_b(b2, off+2, v >> 16) in
  wr_b(b3, off+3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in
  wr32(b1, off+4, (v >> 32) & 4294967295);

fn rd32_be(p:int, off:int) -> int =
  (ub(p, off) << 24) | (ub(p, off+1) << 16) | (ub(p, off+2) << 8) | ub(p, off+3);

fn wr32_be(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v >> 24) in
  let b2 = wr_b(b1, off+1, v >> 16) in
  let b3 = wr_b(b2, off+2, v >> 8) in
  wr_b(b3, off+3, v);

fn cstr_len_step(st:int, i:int) -> int =
  let p = rd64(st, 0) in
  let done = rd64(st, 8) in
  (done != 0) ? st :
  (ub(p, i) == 0 ? wr64(wr64(st, 16, i), 8, 1) : st);

fn cstr_len(p:int, scratch:int, maxl:int) -> int =
  let s1 = wr64(scratch, 0, p) in
  let s2 = wr64(s1, 8, 0) in
  let s3 = wr64(s2, 16, maxl) in
  let s4 = iterate(cstr_len_step, maxl, s3) in
  rd64(s4, 16);

fn rotr32(x:int, n:int) -> int =
  ((x >> n) | (x << (32 - n))) & 4294967295;

// --- Syscall wrappers (isolated for effect ordering) ---
effect(openat)
fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(openat)
fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 133120, 0);
effect(read)
fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close)
fn fx_close(fd:int) -> int = sys_close(fd);

// --- FIPS 180-4 SHA-256 layout inside `sha` (4096 B mmap) ---
// [0..255]     : K[0..63] (u32 LE)
// [256..511]   : W[0..63] (u32 LE)
// [512..543]   : H[0..7]  (u32 LE)
// [544..575]   : working a..h (u32 LE)
// [576..639]   : 64-byte block buffer
// [640..703]   : hex64 output (ASCII)
// [704..711]   : src_ptr (u64)
// [712..719]   : src_len (u64)
// [720..727]   : cur_off (u64)

fn sha_init_k(m:int) -> int =
  let m = wr32(m, 0, 1116352408) in
  let m = wr32(m, 4, 1899447441) in
  let m = wr32(m, 8, 3049323471) in
  let m = wr32(m, 12, 3921009573) in
  let m = wr32(m, 16, 961987163) in
  let m = wr32(m, 20, 1508970993) in
  let m = wr32(m, 24, 2453635748) in
  let m = wr32(m, 28, 2870763221) in
  let m = wr32(m, 32, 3624381080) in
  let m = wr32(m, 36, 310598401) in
  let m = wr32(m, 40, 607225278) in
  let m = wr32(m, 44, 1426881987) in
  let m = wr32(m, 48, 1925078388) in
  let m = wr32(m, 52, 2162078206) in
  let m = wr32(m, 56, 2614888103) in
  let m = wr32(m, 60, 3248222580) in
  let m = wr32(m, 64, 3835390401) in
  let m = wr32(m, 68, 4022224774) in
  let m = wr32(m, 72, 264347078) in
  let m = wr32(m, 76, 604807628) in
  let m = wr32(m, 80, 770255983) in
  let m = wr32(m, 84, 1249150122) in
  let m = wr32(m, 88, 1555081692) in
  let m = wr32(m, 92, 1996064986) in
  let m = wr32(m, 96, 2554220882) in
  let m = wr32(m, 100, 2821834349) in
  let m = wr32(m, 104, 2952996808) in
  let m = wr32(m, 108, 3210313671) in
  let m = wr32(m, 112, 3336571891) in
  let m = wr32(m, 116, 3584528711) in
  let m = wr32(m, 120, 113926993) in
  let m = wr32(m, 124, 338241895) in
  let m = wr32(m, 128, 666307205) in
  let m = wr32(m, 132, 773529912) in
  let m = wr32(m, 136, 1294757372) in
  let m = wr32(m, 140, 1396182291) in
  let m = wr32(m, 144, 1695183700) in
  let m = wr32(m, 148, 1986661051) in
  let m = wr32(m, 152, 2177026350) in
  let m = wr32(m, 156, 2456956037) in
  let m = wr32(m, 160, 2730485921) in
  let m = wr32(m, 164, 2820302411) in
  let m = wr32(m, 168, 3259730800) in
  let m = wr32(m, 172, 3345764771) in
  let m = wr32(m, 176, 3516065817) in
  let m = wr32(m, 180, 3600352804) in
  let m = wr32(m, 184, 4094571909) in
  let m = wr32(m, 188, 275423344) in
  let m = wr32(m, 192, 430227734) in
  let m = wr32(m, 196, 506948616) in
  let m = wr32(m, 200, 659060556) in
  let m = wr32(m, 204, 883997877) in
  let m = wr32(m, 208, 958139571) in
  let m = wr32(m, 212, 1322822218) in
  let m = wr32(m, 216, 1537002063) in
  let m = wr32(m, 220, 1747873779) in
  let m = wr32(m, 224, 1955562222) in
  let m = wr32(m, 228, 2024104815) in
  let m = wr32(m, 232, 2227730452) in
  let m = wr32(m, 236, 2361852424) in
  let m = wr32(m, 240, 2428436474) in
  let m = wr32(m, 244, 2756734187) in
  let m = wr32(m, 248, 3204031479) in
  let m = wr32(m, 252, 3329325298) in
  m;

fn sha_init_h(m:int) -> int =
  let m = wr32(m, 512+0, 1779033703) in
  let m = wr32(m, 512+4, 3144134277) in
  let m = wr32(m, 512+8, 1013904242) in
  let m = wr32(m, 512+12, 2773480762) in
  let m = wr32(m, 512+16, 1359893119) in
  let m = wr32(m, 512+20, 2600822924) in
  let m = wr32(m, 512+24, 528734635) in
  let m = wr32(m, 512+28, 1541459225) in
  m;

fn sha_load_w_step(m:int, i:int) -> int =
  (i < 16) ? wr32(m, 256 + i*4, rd32_be(m, 576 + i*4)) :
  let w15 = rd32(m, 256 + (i-15)*4) in
  let w2  = rd32(m, 256 + (i-2)*4) in
  let w16 = rd32(m, 256 + (i-16)*4) in
  let w7  = rd32(m, 256 + (i-7)*4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  wr32(m, 256 + i*4, (w16 + s0 + w7 + s1) & 4294967295);

fn sha_round_step(m:int, i:int) -> int =
  let a = rd32(m, 544) in
  let b = rd32(m, 548) in
  let c = rd32(m, 552) in
  let d = rd32(m, 556) in
  let e = rd32(m, 560) in
  let f = rd32(m, 564) in
  let g = rd32(m, 568) in
  let h = rd32(m, 572) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ (((e ^ 4294967295) & g) & 4294967295) in
  let ki = rd32(m, i*4) in
  let wi = rd32(m, 256 + i*4) in
  let t1 = (h + S1 + ch + ki + wi) & 4294967295 in
  let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  let t2 = (S0 + maj) & 4294967295 in
  let m1 = wr32(m, 572, g) in
  let m2 = wr32(m1, 568, f) in
  let m3 = wr32(m2, 564, e) in
  let m4 = wr32(m3, 560, (d + t1) & 4294967295) in
  let m5 = wr32(m4, 556, c) in
  let m6 = wr32(m5, 552, b) in
  let m7 = wr32(m6, 548, a) in
  wr32(m7, 544, (t1 + t2) & 4294967295);

fn sha_copy_h_to_w(m:int, i:int) -> int =
  wr32(m, 544 + i*4, rd32(m, 512 + i*4));

fn sha_add_w_to_h(m:int, i:int) -> int =
  wr32(m, 512 + i*4, (rd32(m, 512 + i*4) + rd32(m, 544 + i*4)) & 4294967295);

fn sha_compress(m:int) -> int =
  let m1 = iterate(sha_load_w_step, 64, m) in
  let m2 = iterate(sha_copy_h_to_w, 8, m1) in
  let m3 = iterate(sha_round_step, 64, m2) in
  iterate(sha_add_w_to_h, 8, m3);

fn sha_zero_blk(m:int, i:int) -> int =
  wr_b(m, 576 + i, 0);

fn sha_fill_blk_byte(m:int, i:int) -> int =
  let src = rd64(m, 704) in
  let slen = rd64(m, 712) in
  let off = rd64(m, 720) in
  let pos = off + i in
  let bv = (pos < slen) ? ub(src, pos) : ((pos == slen) ? 128 : 0) in
  wr_b(m, 576 + i, bv);

fn sha_block_step(m:int, blk_idx:int) -> int =
  let off = rd64(m, 720) in
  let slen = rd64(m, 712) in
  let total_blks = (slen + 9 + 63) / 64 in
  (blk_idx >= total_blks) ? m :
  let m1 = iterate(sha_fill_blk_byte, 64, m) in
  let m2 = (blk_idx == total_blks - 1) ?
    let bits = slen * 8 in
    let m2a = wr32_be(m1, 576 + 56, (bits >> 32) & 4294967295) in
    wr32_be(m2a, 576 + 60, bits & 4294967295)
    : m1 in
  let m3 = sha_compress(m2) in
  wr64(m3, 720, off + 64);

fn hex_nib(n:int) -> int = (n < 10) ? (48 + n) : (87 + n);

fn sha_hex_step(m:int, i:int) -> int =
  let w = rd32(m, 512 + i*4) in
  let b0 = (w >> 24) & 255 in
  let b1 = (w >> 16) & 255 in
  let b2 = (w >> 8) & 255 in
  let b3 = w & 255 in
  let o = 640 + i*8 in
  let m1 = wr_b(m, o,   hex_nib(b0 >> 4)) in
  let m2 = wr_b(m1, o+1, hex_nib(b0 & 15)) in
  let m3 = wr_b(m2, o+2, hex_nib(b1 >> 4)) in
  let m4 = wr_b(m3, o+3, hex_nib(b1 & 15)) in
  let m5 = wr_b(m4, o+4, hex_nib(b2 >> 4)) in
  let m6 = wr_b(m5, o+5, hex_nib(b2 & 15)) in
  let m7 = wr_b(m6, o+6, hex_nib(b3 >> 4)) in
  wr_b(m7, o+7, hex_nib(b3 & 15));

// Compute SHA-256 of src[0..slen-1], output 64 ASCII hex bytes at sha+640
fn sha256_hex(sha:int, src:int, slen:int) -> int =
  let m1 = sha_init_k(sha) in
  let m2 = sha_init_h(m1) in
  let m3 = wr64(wr64(wr64(m2, 704, src), 712, slen), 720, 0) in
  let nblks = (slen + 9 + 63) / 64 in
  let m4 = iterate(sha_block_step, nblks, m3) in
  iterate(sha_hex_step, 8, m4);

effect(read)
fn rd_loop_step(st:int, i:int) -> int =
  let done = rd64(st, 32) in
  (done != 0) ? st :
  let fd = rd64(st, 0) in
  let buf = rd64(st, 8) in
  let cap = rd64(st, 16) in
  let total = rd64(st, 24) in
  (total >= cap) ?
    let pr = fx_read(fd, st + 48, 1) in
    (pr > 0) ? wr64(wr64(st, 40, 0 - 5), 32, 1) :
    (pr < 0) ? wr64(wr64(st, 40, 0 - 6), 32, 1) :
    wr64(st, 32, 1)
  :
  let r = fx_read(fd, buf + total, cap - total) in
  (r < 0) ? wr64(wr64(st, 40, 0 - 6), 32, 1) :
  (r == 0) ? wr64(st, 32, 1) :
  wr64(st, 24, total + r);

effect(openat, read, close)
fn load_file(path:int, buf:int, cap:int, stbuf:int, scratch:int) -> int =
  let fd = fx_open_ro(path) in
  (fd == 0 - 2 || fd == 0 - 20) ? (0 - 1) :
  (fd == 0 - 40) ? (0 - 2) :
  (fd < 0) ? (0 - 4) :
  let fs = fx_fstat(fd, stbuf) in
  let mode = rd32(stbuf, 24) in
  let fmt = mode & 61440 in
  (fs < 0 || fmt != 32768) ? (let cl0 = fx_close(fd) in (cl0 >= 0) ? (0 - 3) : (0 - 3)) :
  let s0 = wr64(wr64(wr64(wr64(scratch, 0, fd), 8, buf), 16, cap), 24, 0) in
  let s1 = wr64(wr64(s0, 32, 0), 40, 0) in
  let s2 = iterate(rd_loop_step, 1024, s1) in
  let cl = fx_close(fd) in
  let err = rd64(s2, 40) in
  (cl >= 0 && err != 0) ? err : rd64(s2, 24);


effect(mmap)
fn buf_alloc(n:int) -> int = sys_mmap_rw(n);

effect(exit_group)
fn fail_exit(code:int) -> int = sys_exit(code);

effect(write)
fn write_u64_rev_step(st:int, i:int) -> int =
  let fd = rd64(st, 0) in
  let b = rd64(st, 8) in
  let n = rd64(st, 16) in
  let _w = sys_write_byte(fd, ub(b, n - 1 - i)) in
  (_w >= 0) ? st : st;

fn u64_to_rev_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  let n = rd64(st, 8) in
  let b = rd64(st, 16) in
  (v == 0) ? st :
  let b1 = wr_b(b, n, 48 + (v % 10)) in
  wr64(wr64(wr64(st, 16, b1), 0, v / 10), 8, n + 1);

effect(write, mmap)
fn emit_u64(fd:int, v:int, scr:int) -> int =
  (v == 0) ? sys_write_byte(fd, 48) :
  let b = buf_alloc(32) in
  let s1 = wr64(wr64(wr64(scr, 0, v), 8, 0), 16, b) in
  let s2 = iterate(u64_to_rev_step, 24, s1) in
  let n = rd64(s2, 8) in
  let r1 = wr64(wr64(wr64(scr, 0, fd), 8, b), 16, n) in
  let r2 = iterate(write_u64_rev_step, n, r1) in
  (rd64(r2, 16) >= 0) ? 0 : 0;

effect(write)
fn write_cstr_step(st:int, i:int) -> int =
  let done = rd64(st, 16) in
  (done != 0) ? st :
  let fd = rd64(st, 0) in
  let p = rd64(st, 8) in
  let c = ub(p, i) in
  (c == 0) ? wr64(st, 16, 1) :
  let _w = sys_write_byte(fd, c) in
  (_w >= 0) ? st : st;

effect(write)
fn emit_cstr(fd:int, p:int, scr:int, maxl:int) -> int =
  let s1 = wr64(wr64(wr64(scr, 0, fd), 8, p), 16, 0) in
  let s2 = iterate(write_cstr_step, maxl, s1) in
  (rd64(s2, 16) >= 0) ? 0 : 0;

effect(write)
fn write_span_step(st:int, i:int) -> int =
  let fd = rd64(st, 0) in
  let p = rd64(st, 8) in
  let _w = sys_write_byte(fd, ub(p, i)) in
  (_w >= 0) ? st : st;

effect(write)
fn emit_span(fd:int, p:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  let s1 = wr64(wr64(scr, 0, fd), 8, p) in
  let s2 = iterate(write_span_step, n, s1) in
  (rd64(s2, 8) >= 0) ? 0 : 0;

effect(write)
fn emit_sha256_span(fd:int, sha:int, src:int, slen:int) -> int =
  let s1 = sha256_hex(sha, src, slen) in
  let hex = rd64(s1, 0) in
  let w = sys_write(fd, s1 + 640, 64) in
  (w >= 0 && hex >= 0) ? 0 : 0;

// --- Character / string helpers ---
fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn cstr_eq_step(st:int, i:int) -> int =
  let done = rd64(st, 16) in
  (done != 0) ? st :
  let a = rd64(st, 0) in
  let b = rd64(st, 8) in
  let ca = ub(a, i) in
  let cb = ub(b, i) in
  (ca != cb) ? wr64(wr64(st, 16, 1), 24, 0) :
  (ca == 0) ? wr64(wr64(st, 16, 1), 24, 1) : st;

fn cstr_eq(a:int, b:int, scr:int, maxl:int) -> int =
  let s1 = wr64(wr64(wr64(wr64(scr, 0, a), 8, b), 16, 0), 24, 0) in
  let s2 = iterate(cstr_eq_step, maxl, s1) in
  rd64(s2, 24);

fn span_eq_cstr_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let sp = rd64(st, 0) in
  let cs = rd64(st, 8) in
  let sl = rd64(st, 16) in
  (i >= sl) ? wr64(wr64(st, 24, 1), 32, (ub(cs, i) == 0) ? 1 : 0) :
  (ub(sp, i) != ub(cs, i)) ? wr64(wr64(st, 24, 1), 32, 0) : st;

fn span_eq_cstr(sp:int, sl:int, cs:int, scr:int) -> int =
  let s1 = wr64(wr64(wr64(wr64(wr64(scr, 0, sp), 8, cs), 16, sl), 24, 0), 32, 0) in
  let s2 = iterate(span_eq_cstr_step, sl + 1, s1) in
  rd64(s2, 32);

// --- Parse all `fn <ident>(` declarations ---
// fn_entry layout (48 bytes each, max 1024 entries = 49152 bytes):
//   0:  name_off
//   8:  name_len
//   16: start
//   24: end
//   32: sig_end
//   40: line
fn find_nl_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let buf = rd64(st, 0) in
  let pos = rd64(st, 8) in
  let flen = rd64(st, 16) in
  let p = pos + i in
  (p >= flen || ub(buf, p) == 10) ? wr64(wr64(st, 24, 1), 32, p) : st;

fn find_ident_end_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let buf = rd64(st, 0) in
  let pos = rd64(st, 8) in
  let le = rd64(st, 16) in
  let p = pos + i in
  (p >= le || is_ident(ub(buf, p)) == 0) ? wr64(wr64(st, 24, 1), 32, p) : st;

fn skip_ws_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let buf = rd64(st, 0) in
  let pos = rd64(st, 8) in
  let le = rd64(st, 16) in
  let p = pos + i in
  (p >= le) ? wr64(wr64(st, 24, 1), 32, p) :
  let c = ub(buf, p) in
  (c == 32 || c == 9) ? st : wr64(wr64(st, 24, 1), 32, p);

fn parse_line_step(st:int, iter_i:int) -> int =
  let buf = rd64(st, 0) in
  let flen = rd64(st, 8) in
  let pos = rd64(st, 16) in
  (pos >= flen) ? st :
  let line = rd64(st, 24) in
  let fns = rd64(st, 32) in
  let cnt = rd64(st, 40) in
  let sub = rd64(st, 48) in
  let nl0 = wr64(wr64(wr64(wr64(wr64(sub, 0, buf), 8, pos), 16, flen), 24, 0), 32, flen) in
  let nl1 = iterate(find_nl_step, 4096, nl0) in
  let le = rd64(nl1, 32) in
  let new_cnt =
    ((le - pos) >= 4 && ub(buf, pos) == 102 && ub(buf, pos + 1) == 110 && ub(buf, pos + 2) == 32 && is_ident_start(ub(buf, pos + 3)) == 1) ?
    (
      let ns = pos + 3 in
      let ie0 = wr64(wr64(wr64(wr64(wr64(sub, 0, buf), 8, ns), 16, le), 24, 0), 32, le) in
      let ie1 = iterate(find_ident_end_step, 128, ie0) in
      let ne = rd64(ie1, 32) in
      let ws0 = wr64(wr64(wr64(wr64(wr64(sub, 0, buf), 8, ne), 16, le), 24, 0), 32, le) in
      let ws1 = iterate(skip_ws_step, 128, ws0) in
      let p = rd64(ws1, 32) in
      (p < le && ub(buf, p) == 40 && ne > ns && (ne - ns) < 96 && cnt < 1024) ?
      (
        let prev = (cnt > 0) ? wr64(fns + (cnt - 1) * 48, 24, pos) : fns in
        let e = fns + cnt * 48 in
        let e0 = wr64(e, 0, ns) in
        let e1 = wr64(e0, 8, ne - ns) in
        let e2 = wr64(e1, 16, pos) in
        let e3 = wr64(e2, 24, flen) in
        let e4 = wr64(e3, 32, le) in
        let e5 = wr64(e4, 40, line) in
        (prev >= 0 && e5 >= 0) ? (cnt + 1) : (cnt + 1)
      ) : cnt
    ) : cnt in
  let next_pos = (le < flen) ? (le + 1) : le in
  wr64(wr64(wr64(st, 16, next_pos), 24, line + 1), 40, new_cnt);

fn find_fn_step(st:int, i:int) -> int =
  let res = rd64(st, 32) in
  (res >= 0) ? st :
  let buf = rd64(st, 0) in
  let fns = rd64(st, 8) in
  let name = rd64(st, 16) in
  let sub = rd64(st, 24) in
  let e = fns + i * 48 in
  let eq = span_eq_cstr(buf + rd64(e, 0), rd64(e, 8), name, sub) in
  (eq == 1) ? wr64(st, 32, i) : st;

fn find_fn(buf:int, fns:int, cnt:int, name:int, scr:int, sub:int) -> int =
  (cnt <= 0) ? (0 - 1) :
  let s1 = wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, fns), 16, name), 24, sub), 32, 0 - 1) in
  let s2 = iterate(find_fn_step, cnt, s1) in
  rd64(s2, 32);

fn find_fn_span_step(st:int, i:int) -> int =
  let res = rd64(st, 40) in
  (res >= 0) ? st :
  let buf = rd64(st, 0) in
  let fns = rd64(st, 8) in
  let sp = rd64(st, 16) in
  let sl = rd64(st, 24) in
  let sub = rd64(st, 32) in
  let e = fns + i * 48 in
  let el = rd64(e, 8) in
  (el != sl) ? st :
  let eq = span_eq_span(buf + rd64(e, 0), sp, sl, sub) in
  (eq == 1) ? wr64(st, 40, i) : st;

fn span_eq_span_step(st:int, i:int) -> int =
  let ok = rd64(st, 16) in
  (ok == 0) ? st :
  let a = rd64(st, 0) in
  let b = rd64(st, 8) in
  (ub(a, i) != ub(b, i)) ? wr64(st, 16, 0) : st;

fn span_eq_span(a:int, b:int, n:int, scr:int) -> int =
  let s1 = wr64(wr64(wr64(scr, 0, a), 8, b), 16, 1) in
  let s2 = iterate(span_eq_span_step, n, s1) in
  rd64(s2, 16);

fn find_fn_span(buf:int, fns:int, cnt:int, sp:int, sl:int, scr:int, sub:int) -> int =
  (cnt <= 0) ? (0 - 1) :
  let s1 = wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, fns), 16, sp), 24, sl), 32, sub), 40, 0 - 1) in
  let s2 = iterate(find_fn_span_step, cnt, s1) in
  rd64(s2, 40);

fn dep_seen_step(st:int, k:int) -> int =
  let found = rd64(st, 16) in
  (found != 0) ? st :
  let deps = rd64(st, 0) in
  let tgt = rd64(st, 8) in
  (rd32(deps, k * 4) == tgt) ? wr64(st, 16, 1) : st;

fn collect_deps_step(st:int, iter_i:int) -> int =
  let p = rd64(st, 16) in
  let endp = rd64(st, 24) in
  (p >= endp) ? st :
  let buf = rd64(st, 0) in
  let fns = rd64(st, 8) in
  let cnt = rd64(st, 32) in
  let idx = rd64(st, 40) in
  let deps = rd64(st, 48) in
  let dcnt = rd64(st, 56) in
  let sub = rd64(st, 64) in
  let sub2 = rd64(st, 72) in
  (is_ident_start(ub(buf, p)) == 0) ? wr64(st, 16, p + 1) :
  (
    let ns = p in
    let ie0 = wr64(wr64(wr64(wr64(wr64(sub, 0, buf), 8, p), 16, endp), 24, 0), 32, endp) in
    let ie1 = iterate(find_ident_end_step, 128, ie0) in
    let p2 = rd64(ie1, 32) in
    let nl = p2 - ns in
    let ws0 = wr64(wr64(wr64(wr64(wr64(sub, 0, buf), 8, p2), 16, endp), 24, 0), 32, endp) in
    let ws1 = iterate(skip_ws_step, 128, ws0) in
    let q = rd64(ws1, 32) in
    let new_dcnt =
      (q < endp && ub(buf, q) == 40 && nl > 0 && nl < 96) ?
      (
        let tgt = find_fn_span(buf, fns, cnt, buf + ns, nl, sub, sub2) in
        (tgt >= 0 && tgt != idx) ?
        (
          let ds0 = wr64(wr64(wr64(sub, 0, deps), 8, tgt), 16, 0) in
          let ds1 = (dcnt > 0) ? iterate(dep_seen_step, dcnt, ds0) : ds0 in
          (rd64(ds1, 16) == 0 && dcnt < 256) ?
          (
            let wd = wr32(deps, dcnt * 4, tgt) in
            (wd >= 0) ? (dcnt + 1) : (dcnt + 1)
          ) : dcnt
        ) : dcnt
      ) : dcnt in
    wr64(wr64(st, 16, p2), 56, new_dcnt)
  );

fn collect_deps(buf:int, fns:int, cnt:int, idx:int, deps:int, st:int, sub:int, sub2:int) -> int =
  let e = fns + idx * 48 in
  let start = rd64(e, 16) in
  let endp = rd64(e, 24) in
  let s0 = wr64(st, 0, buf) in
  let s1 = wr64(s0, 8, fns) in
  let s2 = wr64(s1, 16, start) in
  let s3 = wr64(s2, 24, endp) in
  let s4 = wr64(s3, 32, cnt) in
  let s5 = wr64(s4, 40, idx) in
  let s6 = wr64(s5, 48, deps) in
  let s7 = wr64(s6, 56, 0) in
  let s8 = wr64(s7, 64, sub) in
  let s9 = wr64(s8, 72, sub2) in
  let s10 = iterate(collect_deps_step, (endp - start) + 1, s9) in
  rd64(s10, 56);

fn qbytes_step(st:int, k:int) -> int =
  let fns = rd64(st, 0) in
  let deps = rd64(st, 8) in
  let q = rd64(st, 16) in
  let di = rd32(deps, k * 4) in
  let de = fns + di * 48 in
  let add = (rd64(de, 32) - rd64(de, 16)) + 1 in
  wr64(st, 16, q + add);

fn compute_query_bytes(fns:int, idx:int, deps:int, dcnt:int, scr:int) -> int =
  let e = fns + idx * 48 in
  let q0 = rd64(e, 24) - rd64(e, 16) in
  (dcnt <= 0) ? q0 :
  let s1 = wr64(wr64(wr64(scr, 0, fns), 8, deps), 16, q0) in
  let s2 = iterate(qbytes_step, dcnt, s1) in
  rd64(s2, 16);

effect(write, mmap)
fn list_item_step(st:int, i:int) -> int =
  let buf = rd64(st, 0) in
  let fns = rd64(st, 8) in
  let cnt = rd64(st, 16) in
  let deps = rd64(st, 24) in
  let scr = rd64(st, 32) in
  let d_st = rd64(st, 40) in
  let sub = rd64(st, 48) in
  let sub2 = rd64(st, 56) in
  let dcnt = collect_deps(buf, fns, cnt, i, deps, d_st, sub, sub2) in
  let e = fns + i * 48 in
  let w0 = emit_span(1, buf + rd64(e, 0), rd64(e, 8), scr) in
  let w1 = (w0 >= 0) ? sys_write(1, " line=", 6) : 0 in
  let w2 = (w1 >= 0) ? emit_u64(1, rd64(e, 40), scr) : 0 in
  let w3 = (w2 >= 0) ? sys_write(1, " bytes=", 7) : 0 in
  let w4 = (w3 >= 0) ? emit_u64(1, rd64(e, 24) - rd64(e, 16), scr) : 0 in
  let w5 = (w4 >= 0) ? sys_write(1, " deps=", 6) : 0 in
  let w6 = (w5 >= 0) ? emit_u64(1, dcnt, scr) : 0 in
  let w7 = (w6 >= 0) ? sys_write_byte(1, 10) : 0 in
  (w7 >= 0) ? st : st;

effect(write)
fn emit_dep_lines_step(st:int, k:int) -> int =
  let buf = rd64(st, 0) in
  let fns = rd64(st, 8) in
  let deps = rd64(st, 16) in
  let scr = rd64(st, 24) in
  let di = rd32(deps, k * 4) in
  let de = fns + di * 48 in
  let w0 = sys_write(1, "# dep: ", 7) in
  let w1 = (w0 >= 0) ? emit_span(1, buf + rd64(de, 16), rd64(de, 32) - rd64(de, 16), scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write_byte(1, 10) : 0 in
  (w2 >= 0) ? st : st;

effect(write, exit_group)
fn fail_load(err:int) -> int =
  let w =
    (err == (0 - 1)) ? sys_write(2, "FAIL ERR_FILE_MISSING", 21) :
    (err == (0 - 2)) ? sys_write(2, "FAIL ERR_SYMLINK", 16) :
    (err == (0 - 3)) ? sys_write(2, "FAIL ERR_NOT_REG", 16) :
    (err == (0 - 4)) ? sys_write(2, "FAIL ERR_OPEN_NOFOLLOW", 22) :
    (err == (0 - 6)) ? sys_write(2, "FAIL ERR_FILE_TOO_LARGE", 23) :
    sys_write(2, "FAIL ERR_READ", 13) in
  let w2 = (w >= 0) ? sys_write_byte(2, 10) : 0 in
  let code = (err == (0 - 1) || err == (0 - 3)) ? 3 : (err == (0 - 2) || err == (0 - 4)) ? 4 : 6 in
  (w2 >= 0) ? fail_exit(code) : fail_exit(code);

fn is_list(p:int) -> int = (ub(p,0)==108 && ub(p,1)==105 && ub(p,2)==115 && ub(p,3)==116 && ub(p,4)==0) ? 1 : 0;
fn is_stats(p:int) -> int = (ub(p,0)==115 && ub(p,1)==116 && ub(p,2)==97 && ub(p,3)==116 && ub(p,4)==115 && ub(p,5)==0) ? 1 : 0;
fn is_query(p:int) -> int = (ub(p,0)==113 && ub(p,1)==117 && ub(p,2)==101 && ub(p,3)==114 && ub(p,4)==121 && ub(p,5)==0) ? 1 : 0;

effect(write, exit_group)
fn fail_msg(code:int, kind:int) -> int =
  let a =
    (kind == 1) ? sys_write(2, "FAIL ERR_USAGE", 14) :
    (kind == 2) ? sys_write(2, "FAIL ERR_SYMBOL_NOT_FOUND", 25) :
    sys_write(2, "FAIL ERR_UNKNOWN_CMD", 20) in
  let b = (a >= 0) ? sys_write_byte(2, 10) : 0 in
  (b >= 0) ? fail_exit(code) : fail_exit(code);

effect(write, mmap, exit_group)
fn cmd_list(ac:int, ctx:int) -> int =
  (ac != 3) ? fail_msg(2, 1) :
  let fbuf = rd64(ctx, 0) in
  let flen = rd64(ctx, 8) in
  let fns = rd64(ctx, 16) in
  let cnt = rd64(ctx, 24) in
  let deps = rd64(ctx, 32) in
  let scr = rd64(ctx, 40) in
  let d_st = rd64(ctx, 48) in
  let sub = rd64(ctx, 56) in
  let sub2 = rd64(ctx, 64) in
  let w0 = sys_write(1, "fn_count=", 9) in
  let w1 = (w0 >= 0) ? emit_u64(1, cnt, scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write(1, " file_bytes=", 12) : 0 in
  let w3 = (w2 >= 0) ? emit_u64(1, flen, scr) : 0 in
  let w4 = (w3 >= 0) ? sys_write_byte(1, 10) : 0 in
  let lst = buf_alloc(64) in
  let l0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(lst, 0, fbuf), 8, fns), 16, cnt), 24, deps), 32, scr), 40, d_st), 48, sub), 56, sub2) in
  let l1 = (w4 >= 0 && cnt > 0) ? iterate(list_item_step, cnt, l0) : l0 in
  (rd64(l1, 16) >= 0) ? 0 : 0;

effect(write, mmap)
fn cmd_stats(ctx:int, e:int, qbytes:int, saved:int, pct:int, dcnt:int, sha:int) -> int =
  let fbuf = rd64(ctx, 0) in
  let flen = rd64(ctx, 8) in
  let scr = rd64(ctx, 40) in
  let w0 = sys_write(1, "SYMBOL_QUERY=PASS symbol=", 25) in
  let w1 = (w0 >= 0) ? emit_span(1, fbuf + rd64(e, 0), rd64(e, 8), scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write(1, " line=", 6) : 0 in
  let w3 = (w2 >= 0) ? emit_u64(1, rd64(e, 40), scr) : 0 in
  let w4 = (w3 >= 0) ? sys_write(1, " file_bytes=", 12) : 0 in
  let w5 = (w4 >= 0) ? emit_u64(1, flen, scr) : 0 in
  let w6 = (w5 >= 0) ? sys_write(1, " query_bytes=", 13) : 0 in
  let w7 = (w6 >= 0) ? emit_u64(1, qbytes, scr) : 0 in
  let w8 = (w7 >= 0) ? sys_write(1, " saved_bytes=", 13) : 0 in
  let w9 = (w8 >= 0) ? emit_u64(1, saved, scr) : 0 in
  let w10 = (w9 >= 0) ? sys_write(1, " saved_pct=", 11) : 0 in
  let w11 = (w10 >= 0) ? emit_u64(1, pct, scr) : 0 in
  let w12 = (w11 >= 0) ? sys_write(1, " deps=", 6) : 0 in
  let w13 = (w12 >= 0) ? emit_u64(1, dcnt, scr) : 0 in
  let w14 = (w13 >= 0) ? sys_write(1, " symbol_sha256=", 15) : 0 in
  let w15 = (w14 >= 0) ? emit_sha256_span(1, sha, fbuf + rd64(e, 16), rd64(e, 24) - rd64(e, 16)) : 0 in
  let w16 = (w15 >= 0) ? sys_write_byte(1, 10) : 0 in
  (w16 >= 0) ? 0 : 0;

effect(write, mmap)
fn cmd_query(ctx:int, e:int, dcnt:int, qbytes:int, pct:int, sha:int) -> int =
  let fbuf = rd64(ctx, 0) in
  let flen = rd64(ctx, 8) in
  let fns = rd64(ctx, 16) in
  let deps = rd64(ctx, 32) in
  let scr = rd64(ctx, 40) in
  let w0 = sys_write(1, "# symbol=", 9) in
  let w1 = (w0 >= 0) ? emit_span(1, fbuf + rd64(e, 0), rd64(e, 8), scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write(1, " line=", 6) : 0 in
  let w3 = (w2 >= 0) ? emit_u64(1, rd64(e, 40), scr) : 0 in
  let w4 = (w3 >= 0) ? sys_write(1, " query_bytes=", 13) : 0 in
  let w5 = (w4 >= 0) ? emit_u64(1, qbytes, scr) : 0 in
  let w6 = (w5 >= 0) ? sys_write(1, " file_bytes=", 12) : 0 in
  let w7 = (w6 >= 0) ? emit_u64(1, flen, scr) : 0 in
  let w8 = (w7 >= 0) ? sys_write(1, " saved_pct=", 11) : 0 in
  let w9 = (w8 >= 0) ? emit_u64(1, pct, scr) : 0 in
  let w10 = (w9 >= 0) ? sys_write(1, " sha256=", 8) : 0 in
  let w11 = (w10 >= 0) ? emit_sha256_span(1, sha, fbuf + rd64(e, 16), rd64(e, 24) - rd64(e, 16)) : 0 in
  let w12 = (w11 >= 0) ? sys_write_byte(1, 10) : 0 in
  let dst = buf_alloc(32) in
  let d0 = wr64(wr64(wr64(wr64(dst, 0, fbuf), 8, fns), 16, deps), 24, scr) in
  let d1 = (w12 >= 0 && dcnt > 0) ? iterate(emit_dep_lines_step, dcnt, d0) : d0 in
  let body = (rd64(d1, 24) >= 0) ? emit_span(1, fbuf + rd64(e, 16), rd64(e, 24) - rd64(e, 16), scr) : 0 in
  (body >= 0) ? 0 : 0;

effect(write, mmap, exit_group)
fn run_sq(ac:int, a1:int, a3:int, ctx:int) -> int =
  let fbuf = rd64(ctx, 0) in
  let flen = rd64(ctx, 8) in
  let fns = rd64(ctx, 16) in
  let cnt = rd64(ctx, 24) in
  let deps = rd64(ctx, 32) in
  let scr = rd64(ctx, 40) in
  let d_st = rd64(ctx, 48) in
  let sub = rd64(ctx, 56) in
  let sub2 = rd64(ctx, 64) in
  (is_list(a1) == 1) ? cmd_list(ac, ctx) :
  (is_stats(a1) == 1 || is_query(a1) == 1) ?
  (
    (ac != 4 || a3 == 0 || ub(a3, 0) == 0) ? fail_msg(2, 1) :
    let idx = find_fn(fbuf, fns, cnt, a3, scr, sub) in
    (idx < 0) ? fail_msg(5, 2) :
    let dcnt = collect_deps(fbuf, fns, cnt, idx, deps, d_st, sub, sub2) in
    let qbytes = compute_query_bytes(fns, idx, deps, dcnt, scr) in
    let saved = (flen > qbytes) ? (flen - qbytes) : 0 in
    let pct = (flen > 0) ? ((saved * 100) / flen) : 0 in
    let e = fns + idx * 48 in
    let sha = buf_alloc(4096) in
    (is_stats(a1) == 1) ? cmd_stats(ctx, e, qbytes, saved, pct, dcnt, sha) :
    cmd_query(ctx, e, dcnt, qbytes, pct, sha)
  ) :
  fail_msg(2, 3);

effect(openat, read, write, close, mmap, exit_group)
fn run_query(ac:int, a1:int, a2:int, a3:int) -> int =
  let scr = buf_alloc(64) in
  let stbuf = buf_alloc(160) in
  let fbuf = buf_alloc(1048576) in
  let flen = load_file(a2, fbuf, 1048576, stbuf, scr) in
  (flen < 0) ? fail_load(flen) :
  let fns = buf_alloc(49152) in
  let sub = buf_alloc(64) in
  let sub2 = buf_alloc(64) in
  let d_st = buf_alloc(96) in
  let p_st = buf_alloc(64) in
  let p0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(p_st, 0, fbuf), 8, flen), 16, 0), 24, 1), 32, fns), 40, 0), 48, sub) in
  let p1 = iterate(parse_line_step, flen + 1, p0) in
  let cnt = rd64(p1, 40) in
  let deps = buf_alloc(1024) in
  let ctx = buf_alloc(80) in
  let c0 = wr64(ctx, 0, fbuf) in
  let c1 = wr64(c0, 8, flen) in
  let c2 = wr64(c1, 16, fns) in
  let c3 = wr64(c2, 24, cnt) in
  let c4 = wr64(c3, 32, deps) in
  let c5 = wr64(c4, 40, scr) in
  let c6 = wr64(c5, 48, d_st) in
  let c7 = wr64(c6, 56, sub) in
  let c8 = wr64(c7, 64, sub2) in
  run_sq(ac, a1, a3, c8);

effect(openat, read, write, close, mmap, exit_group)
fn main() -> int =
  let ac = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  let a2 = cli_argv_ptr(2) in
  let a3 = cli_argv_ptr(3) in
  (ac < 3 || a1 == 0 || a2 == 0 || ub(a2, 0) == 0) ? fail_msg(2, 1) :
  sys_exit(run_query(ac, a1, a2, a3));
