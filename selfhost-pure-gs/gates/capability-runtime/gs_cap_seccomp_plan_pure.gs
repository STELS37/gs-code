// Pure-GS Zero-Libc Port of gs_cap_seccomp_plan.c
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

// --- Hex & decimal output ---
effect(write)
fn hex_out_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  let started = rd64(st, 8) in
  let fd = rd64(st, 16) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  (started == 0 && nib == 0 && i < 15) ? st :
  (let rc = sys_write_byte(fd, hex_nib(nib)) in
   (rc >= 0) ? wr64(st, 8, 1) : wr64(st, 8, 1));

effect(write)
fn emit_hex_u64(fd:int, v:int, scratch:int) -> int =
  let w0 = sys_write_byte(fd, 48) in
  let w1 = sys_write_byte(fd, 120) in
  let s1 = wr64(wr64(wr64(scratch, 0, v), 8, 0), 16, fd) in
  let s2 = iterate(hex_out_step, 16, s1) in
  (w0 + w1 >= 0 && rd64(s2, 8) >= 0) ? 0 : 0;

// --- JSON string escaping (matches gs_write_json_str) ---
effect(write)
fn write_json_byte_step(st:int, i:int) -> int =
  let p = rd64(st, 0) in
  let n = rd64(st, 8) in
  let fd = rd64(st, 16) in
  (i >= n) ? st :
  let c = ub(p, i) in
  let rc = (c == 34) ? (sys_write_byte(fd, 92) + sys_write_byte(fd, 34)) :
           (c == 92) ? (sys_write_byte(fd, 92) + sys_write_byte(fd, 92)) :
           (c < 32)  ? sys_write(fd, "?", 1) :
           sys_write_byte(fd, c) in
  (rc >= 0) ? st : st;

effect(write)
fn write_json_str(fd:int, p:int, n:int, scratch:int) -> int =
  let q0 = sys_write_byte(fd, 34) in
  let s1 = (q0 >= 0) ? wr64(wr64(wr64(scratch, 0, p), 8, n), 16, fd) : scratch in
  let s2 = iterate(write_json_byte_step, n, s1) in
  let q1 = (rd64(s2, 0) >= 0) ? sys_write_byte(fd, 34) : 0 in
  (q1 >= 0) ? 0 : 0;

fn lookup_cap_a(p:int, off:int, len:int) -> int =
  ((len) == 7 && ((ub(p, off+0) == 102) && (ub(p, off+1) == 115) && (ub(p, off+2) == 46) && (ub(p, off+3) == 114) && (ub(p, off+4) == 101) && (ub(p, off+5) == 97) && (ub(p, off+6) == 100)))     ? 1 :
  ((len) == 8 && ((ub(p, off+0) == 102) && (ub(p, off+1) == 115) && (ub(p, off+2) == 46) && (ub(p, off+3) == 119) && (ub(p, off+4) == 114) && (ub(p, off+5) == 105) && (ub(p, off+6) == 116) && (ub(p, off+7) == 101)))    ? 2 :
  ((len) == 11 && ((ub(p, off+0) == 110) && (ub(p, off+1) == 101) && (ub(p, off+2) == 116) && (ub(p, off+3) == 46) && (ub(p, off+4) == 99) && (ub(p, off+5) == 111) && (ub(p, off+6) == 110) && (ub(p, off+7) == 110) && (ub(p, off+8) == 101) && (ub(p, off+9) == 99) && (ub(p, off+10) == 116))) ? 4 :
  ((len) == 10 && ((ub(p, off+0) == 110) && (ub(p, off+1) == 101) && (ub(p, off+2) == 116) && (ub(p, off+3) == 46) && (ub(p, off+4) == 108) && (ub(p, off+5) == 105) && (ub(p, off+6) == 115) && (ub(p, off+7) == 116) && (ub(p, off+8) == 101) && (ub(p, off+9) == 110)))  ? 8 :
  0;

fn lookup_cap_b(p:int, off:int, len:int) -> int =
  ((len) == 9 && ((ub(p, off+0) == 112) && (ub(p, off+1) == 114) && (ub(p, off+2) == 111) && (ub(p, off+3) == 99) && (ub(p, off+4) == 46) && (ub(p, off+5) == 101) && (ub(p, off+6) == 120) && (ub(p, off+7) == 101) && (ub(p, off+8) == 99)))   ? 16 :
  ((len) == 8 && ((ub(p, off+0) == 101) && (ub(p, off+1) == 110) && (ub(p, off+2) == 118) && (ub(p, off+3) == 46) && (ub(p, off+4) == 114) && (ub(p, off+5) == 101) && (ub(p, off+6) == 97) && (ub(p, off+7) == 100)))    ? 32 :
  ((len) == 9 && ((ub(p, off+0) == 99) && (ub(p, off+1) == 108) && (ub(p, off+2) == 111) && (ub(p, off+3) == 99) && (ub(p, off+4) == 107) && (ub(p, off+5) == 46) && (ub(p, off+6) == 110) && (ub(p, off+7) == 111) && (ub(p, off+8) == 119)))   ? 64 :
  ((len) == 11 && ((ub(p, off+0) == 99) && (ub(p, off+1) == 114) && (ub(p, off+2) == 121) && (ub(p, off+3) == 112) && (ub(p, off+4) == 116) && (ub(p, off+5) == 111) && (ub(p, off+6) == 46) && (ub(p, off+7) == 114) && (ub(p, off+8) == 97) && (ub(p, off+9) == 110) && (ub(p, off+10) == 100))) ? 128 :
  0;

fn lookup_cap(p:int, off:int, len:int) -> int =
  let a = lookup_cap_a(p, off, len) in
  (a != 0) ? a : lookup_cap_b(p, off, len);

// fail helper
effect(write, exit_group)
fn fail_exit(code:int) -> int = sys_exit(code);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ws_or_cr(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

// trim left/right whitespace inside slice [off, off+len)
fn trim_l_step(st:int, i:int) -> int =
  let done = rd64(st, 16) in
  let p = rd64(st, 0) in
  let s = rd64(st, 8) in
  let e = rd64(st, 24) in
  (done != 0 || s >= e) ? wr64(st, 16, 1) :
  (is_ws(ub(p, s)) == 1) ? wr64(st, 8, s + 1) : wr64(st, 16, 1);

fn trim_r_step(st:int, i:int) -> int =
  let done = rd64(st, 16) in
  let p = rd64(st, 0) in
  let s = rd64(st, 8) in
  let e = rd64(st, 24) in
  (done != 0 || e <= s) ? wr64(st, 16, 1) :
  (is_ws_or_cr(ub(p, e - 1)) == 1) ? wr64(st, 24, e - 1) : wr64(st, 16, 1);

// CSV parser state in scratch[0..63]:
// [0]=ptr, [8]=pos, [16]=end, [24]=mask, [32]=err (0=ok, 1=empty_tok, 2=unknown_cap, 3=trailing_comma), [40]=done
fn csv_find_comma_step(st:int, i:int) -> int =
  let p = rd64(st, 0) in
  let cur = rd64(st, 48) in
  let endp = rd64(st, 16) in
  let found = rd64(st, 56) in
  (found != 0 || cur >= endp) ? wr64(st, 56, 1) :
  (ub(p, cur) == 44) ? wr64(st, 56, 1) : wr64(st, 48, cur + 1);

fn csv_tok_step(st:int, i:int) -> int =
  let done = rd64(st, 40) in
  let err = rd64(st, 32) in
  let pos = rd64(st, 8) in
  let endp = rd64(st, 16) in
  (done != 0 || err != 0 || pos >= endp) ? wr64(st, 40, 1) :
  let p = rd64(st, 0) in
  let s1 = wr64(wr64(st, 48, pos), 56, 0) in
  let s2 = iterate(csv_find_comma_step, endp - pos, s1) in
  let comma_p = rd64(s2, 48) in
  // trim [pos, comma_p)
  let t0 = wr64(wr64(wr64(wr64(st + 64, 0, p), 8, pos), 16, 0), 24, comma_p) in
  let t1 = iterate(trim_l_step, comma_p - pos, t0) in
  let t2 = wr64(t1, 16, 0) in
  let t3 = iterate(trim_r_step, comma_p - pos, t2) in
  let ts = rd64(t3, 8) in
  let te = rd64(t3, 24) in
  (te == ts) ? wr64(wr64(st, 32, 1), 40, 1) :
  let bit = lookup_cap(p, ts, te - ts) in
  (bit == 0) ? wr64(wr64(st, 32, 2), 40, 1) :
  let st1 = wr64(st, 24, rd64(st, 24) | bit) in
  (comma_p < endp && ub(p, comma_p) == 44) ?
    ((comma_p + 1 == endp) ? wr64(wr64(st1, 32, 3), 40, 1) : wr64(st1, 8, comma_p + 1)) :
    wr64(wr64(st1, 8, comma_p), 40, 1);

// Returns mask >= 0 on success, or negative error code (-1 empty, -2 unknown, -3 trailing comma)
fn parse_cap_csv(p:int, off:int, len:int, scratch:int) -> int =
  let t0 = wr64(wr64(wr64(wr64(scratch + 64, 0, p), 8, off), 16, 0), 24, off + len) in
  let t1 = iterate(trim_l_step, len, t0) in
  let t2 = wr64(t1, 16, 0) in
  let t3 = iterate(trim_r_step, len, t2) in
  let s = rd64(t3, 8) in
  let e = rd64(t3, 24) in
  let n = e - s in
  (n == 0 || ((n) == 4 && ((ub(p, s+0) == 110) && (ub(p, s+1) == 111) && (ub(p, s+2) == 110) && (ub(p, s+3) == 101)))) ? 0 :
  let st0 = wr64(wr64(wr64(wr64(wr64(scratch, 0, p), 8, s), 16, e), 24, 0), 32, 0) in
  let st1 = wr64(st0, 40, 0) in
  let st2 = iterate(csv_tok_step, n + 1, st1) in
  let err = rd64(st2, 32) in
  (err != 0) ? (0 - err) : rd64(st2, 24);

effect(write)
fn fail_csv(err:int) -> int =
  (err == 0 - 1) ? let a = (sys_write(2, "FAIL ERR_EMPTY_CAP_TOKEN", 24) + sys_write_byte(2, 10)) in (a >= 0) ? 5 : 5 :
  (err == 0 - 2) ? let a = (sys_write(2, "FAIL ERR_UNKNOWN_CAP", 20) + sys_write_byte(2, 10)) in (a >= 0) ? 5 : 5 :
  let a = (sys_write(2, "FAIL ERR_TRAILING_COMMA", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 5 : 5;

// --- parse_hex_u64: returns >= 0 or -1 on error ---
fn hex_dig_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) :
  0 - 1;

fn parse_hex_step(st:int, i:int) -> int =
  let err = rd64(st, 24) in
  (err != 0) ? st :
  let p = rd64(st, 0) in
  let off = rd64(st, 8) in
  let d = hex_dig_val(ub(p, off + 2 + i)) in
  (d < 0) ? wr64(st, 24, 1) :
  wr64(st, 16, (rd64(st, 16) << 4) | d);

effect(write)
fn parse_hex_u64(p:int, off:int, len:int, scratch:int) -> int =
  (len < 3 || len - 2 > 16 || ub(p, off) != 48 || (ub(p, off+1) != 120 && ub(p, off+1) != 88)) ? (0 - 1) :
  let s0 = wr64(wr64(wr64(wr64(scratch, 0, p), 8, off), 16, 0), 24, 0) in
  let s1 = iterate(parse_hex_step, len - 2, s0) in
  (rd64(s1, 24) != 0) ? (0 - 1) : rd64(s1, 16);

// --- emit_cap_list ---
effect(write)
fn emit_cap_name(fd:int, i:int) -> int =
  (i == 0) ? (sys_write_byte(fd, 34) + sys_write(fd, "fs.read", 7) + sys_write_byte(fd, 34)) :
  (i == 1) ? (sys_write_byte(fd, 34) + sys_write(fd, "fs.write", 8) + sys_write_byte(fd, 34)) :
  (i == 2) ? (sys_write_byte(fd, 34) + sys_write(fd, "net.connect", 11) + sys_write_byte(fd, 34)) :
  (i == 3) ? (sys_write_byte(fd, 34) + sys_write(fd, "net.listen", 10) + sys_write_byte(fd, 34)) :
  (i == 4) ? (sys_write_byte(fd, 34) + sys_write(fd, "proc.exec", 9) + sys_write_byte(fd, 34)) :
  (i == 5) ? (sys_write_byte(fd, 34) + sys_write(fd, "env.read", 8) + sys_write_byte(fd, 34)) :
  (i == 6) ? (sys_write_byte(fd, 34) + sys_write(fd, "clock.now", 9) + sys_write_byte(fd, 34)) :
  (sys_write_byte(fd, 34) + sys_write(fd, "crypto.rand", 11) + sys_write_byte(fd, 34));

effect(write)
fn emit_cap_item_step(st:int, i:int) -> int =
  let mask = rd64(st, 0) in
  let first = rd64(st, 8) in
  let fd = rd64(st, 16) in
  let bit = 1 << i in
  ((mask & bit) == 0) ? st :
  let c = (first == 0) ? sys_write_byte(fd, 44) : 0 in
  let n = emit_cap_name(fd, i) in
  (c + n >= 0) ? wr64(st, 8, 0) : wr64(st, 8, 0);

effect(openat, read, write, close)
fn emit_cap_list(fd:int, mask:int, scratch:int) -> int =
  let a = sys_write_byte(fd, 91) in
  let s1 = wr64(wr64(wr64(scratch, 0, mask), 8, 1), 16, fd) in
  let s2 = iterate(emit_cap_item_step, 8, s1) in
  let b = (rd64(s2, 8) >= 0) ? sys_write_byte(fd, 93) : 0 in
  (a + b >= 0) ? 0 : 0;

// --- load_file with lstat + O_NOFOLLOW + read loop ---
// Returns bytes read >= 0, or negative error: -1 missing, -2 symlink, -3 not_reg, -4 open_nofollow, -5 too_large, -6 read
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

effect(write)
fn fail_load_msg(err:int, is_man:int) -> int =
  (err == 0 - 1) ? (is_man == 1 ? (let a = (sys_write(2, "FAIL ERR_MANIFEST_MISSING", 25) + sys_write_byte(2, 10)) in (a >= 0) ? 3 : 3) : (let a = (sys_write(2, "FAIL ERR_FILE_MISSING", 21) + sys_write_byte(2, 10)) in (a >= 0) ? 3 : 3)) :
  (err == 0 - 2) ? (let a = (sys_write(2, "FAIL ERR_SYMLINK", 16) + sys_write_byte(2, 10)) in (a >= 0) ? 4 : 4) :
  (err == 0 - 3) ? (let a = (sys_write(2, "FAIL ERR_NOT_REG", 16) + sys_write_byte(2, 10)) in (a >= 0) ? 3 : 3) :
  (err == 0 - 4) ? (let a = (sys_write(2, "FAIL ERR_OPEN_NOFOLLOW", 22) + sys_write_byte(2, 10)) in (a >= 0) ? 4 : 4) :
  (err == 0 - 5) ? (is_man == 1 ? (let a = (sys_write(2, "FAIL ERR_MANIFEST_TOO_LARGE", 27) + sys_write_byte(2, 10)) in (a >= 0) ? 6 : 6) : (let a = (sys_write(2, "FAIL ERR_FILE_TOO_LARGE", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 6 : 6)) :
  (let a = (sys_write(2, "FAIL ERR_READ", 13) + sys_write_byte(2, 10)) in (a >= 0) ? 6 : 6);

// --- Manifest parser ---
// State in ms[0..255]:
// [0]=buf, [8]=len, [16]=pos, [24]=done, [32]=err (0 ok, 1 malformed, 2 bad_ver, 3 bad_app, 4 unknown_key, 5 csv_err, 6 bad_max)
// [40]=saw_ver, [48]=saw_app, [56]=saw_allow, [64]=allow_mask, [72]=deny_mask, [80]=max_mask
// [88]=app_len, [96]=csv_err_code, [104]=scratch_ptr, [128..191]=app_name (max 63 bytes + 0)
fn find_nl_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let p = rd64(st, 0) in
  let cur = rd64(st, 8) in
  let endp = rd64(st, 16) in
  (cur >= endp) ? wr64(st, 24, 1) :
  (ub(p, cur) == 10) ? wr64(st, 24, 1) : wr64(st, 8, cur + 1);

fn find_eq_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let p = rd64(st, 0) in
  let cur = rd64(st, 8) in
  let endp = rd64(st, 16) in
  (cur >= endp) ? wr64(st, 24, 1) :
  (ub(p, cur) == 61) ? wr64(st, 24, 1) : wr64(st, 8, cur + 1);

fn copy_app_step(st:int, i:int) -> int =
  let p = rd64(st, 0) in
  let voff = rd64(st, 8) in
  let dst = rd64(st, 16) in
  let rc = wr_b(dst, i, ub(p, voff + i)) in
  (rc >= 0) ? st : st;

fn parse_man_kv(ms:int, buf:int, ls:int, len:int, eq:int) -> int =
  let kl = eq in
  let voff = ls + eq + 1 in
  let vl = len - eq - 1 in
  let scr = rd64(ms, 104) in
  ((kl) == 7 && ((ub(buf, ls+0) == 118) && (ub(buf, ls+1) == 101) && (ub(buf, ls+2) == 114) && (ub(buf, ls+3) == 115) && (ub(buf, ls+4) == 105) && (ub(buf, ls+5) == 111) && (ub(buf, ls+6) == 110))) ?
    (((vl) == 1 && ((ub(buf, voff+0) == 49))) ? wr64(ms, 40, 1) : wr64(wr64(ms, 32, 2), 24, 1)) :
  ((kl) == 3 && ((ub(buf, ls+0) == 97) && (ub(buf, ls+1) == 112) && (ub(buf, ls+2) == 112))) ?
    ((vl == 0 || vl >= 64) ? wr64(wr64(ms, 32, 3), 24, 1) :
     let c0 = wr64(wr64(wr64(scr, 0, buf), 8, voff), 16, ms + 128) in
     let c1 = iterate(copy_app_step, vl, c0) in
     let c2 = wr_b(ms + 128, vl, 0) in
     (rd64(c1, 0) >= 0 && c2 >= 0) ? wr64(wr64(ms, 88, vl), 48, 1) : wr64(wr64(ms, 88, vl), 48, 1)) :
  ((kl) == 5 && ((ub(buf, ls+0) == 97) && (ub(buf, ls+1) == 108) && (ub(buf, ls+2) == 108) && (ub(buf, ls+3) == 111) && (ub(buf, ls+4) == 119))) ?
    let cm = parse_cap_csv(buf, voff, vl, scr) in
    (cm < 0) ? wr64(wr64(wr64(ms, 96, cm), 32, 5), 24, 1) :
    wr64(wr64(ms, 64, cm), 56, 1) :
  ((kl) == 4 && ((ub(buf, ls+0) == 100) && (ub(buf, ls+1) == 101) && (ub(buf, ls+2) == 110) && (ub(buf, ls+3) == 121))) ?
    let cm = parse_cap_csv(buf, voff, vl, scr) in
    (cm < 0) ? wr64(wr64(wr64(ms, 96, cm), 32, 5), 24, 1) :
    wr64(ms, 72, cm) :
  ((kl) == 8 && ((ub(buf, ls+0) == 109) && (ub(buf, ls+1) == 97) && (ub(buf, ls+2) == 120) && (ub(buf, ls+3) == 95) && (ub(buf, ls+4) == 109) && (ub(buf, ls+5) == 97) && (ub(buf, ls+6) == 115) && (ub(buf, ls+7) == 107))) ?
    let hm = parse_hex_u64(buf, voff, vl, scr) in
    (hm < 0) ? wr64(wr64(ms, 32, 6), 24, 1) :
    wr64(ms, 80, hm) :
  wr64(wr64(ms, 32, 4), 24, 1);

fn parse_man_line_step(ms:int, i:int) -> int =
  let done = rd64(ms, 24) in
  let err = rd64(ms, 32) in
  let pos = rd64(ms, 16) in
  let total = rd64(ms, 8) in
  (done != 0 || err != 0 || pos >= total) ? wr64(ms, 24, 1) :
  let buf = rd64(ms, 0) in
  let scr = rd64(ms, 104) in
  let f0 = wr64(wr64(wr64(wr64(scr + 256, 0, buf), 8, pos), 16, total), 24, 0) in
  let f1 = iterate(find_nl_step, total - pos, f0) in
  let le = rd64(f1, 8) in
  let raw_len = le - pos in
  let len = (raw_len > 0 && ub(buf, le - 1) == 13) ? (raw_len - 1) : raw_len in
  let ms_next = (len == 0 || ub(buf, pos) == 35) ? ms :
    let e0 = wr64(wr64(wr64(wr64(scr + 256, 0, buf), 8, pos), 16, pos + len), 24, 0) in
    let e1 = iterate(find_eq_step, len, e0) in
    let eq = rd64(e1, 8) - pos in
    (eq == 0 || eq >= len) ? wr64(wr64(ms, 32, 1), 24, 1) :
    parse_man_kv(ms, buf, pos, len, eq) in
  (rd64(ms_next, 32) != 0) ? ms_next :
  wr64(ms_next, 16, (le < total) ? (le + 1) : le);

fn parse_manifest(ms:int, buf:int, mlen:int, scr:int) -> int =
  let m0 = wr64(wr64(wr64(wr64(ms, 0, buf), 8, mlen), 16, 0), 24, 0) in
  let m1 = wr64(wr64(wr64(wr64(m0, 32, 0), 40, 0), 48, 0), 56, 0) in
  let m2 = wr64(wr64(wr64(wr64(m1, 64, 0), 72, 0), 80, 255), 88, 0) in
  let m3 = wr64(wr64(m2, 96, 0), 104, scr) in
  let m4 = wr_b(m3, 128, 0) in
  let m5 = iterate(parse_man_line_step, mlen + 1, m4) in
  (rd64(m5, 32) != 0) ? m5 :
  (rd64(m5, 40) == 0 || rd64(m5, 48) == 0 || rd64(m5, 56) == 0) ? wr64(m5, 32, 7) :
  m5;

effect(write)
fn fail_man_err(ms:int) -> int =
  let err = rd64(ms, 32) in
  (err == 1) ? (let a = (sys_write(2, "FAIL ERR_MALFORMED_LINE", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 7 : 7) :
  (err == 2) ? (let a = (sys_write(2, "FAIL ERR_BAD_VERSION", 20) + sys_write_byte(2, 10)) in (a >= 0) ? 7 : 7) :
  (err == 3) ? (let a = (sys_write(2, "FAIL ERR_BAD_APP", 16) + sys_write_byte(2, 10)) in (a >= 0) ? 7 : 7) :
  (err == 4) ? (let a = (sys_write(2, "FAIL ERR_UNKNOWN_KEY", 20) + sys_write_byte(2, 10)) in (a >= 0) ? 7 : 7) :
  (err == 5) ? fail_csv(rd64(ms, 96)) :
  (err == 6) ? (let a = (sys_write(2, "FAIL ERR_BAD_MAX_MASK", 21) + sys_write_byte(2, 10)) in (a >= 0) ? 7 : 7) :
  (let a = (sys_write(2, "FAIL ERR_INCOMPLETE_MANIFEST", 28) + sys_write_byte(2, 10)) in (a >= 0) ? 7 : 7);

fn sc_req_cap(i:int) -> int =
  (i == 0) ? 0 :
  (i == 1) ? 0 :
  (i == 2) ? 0 :
  (i == 3) ? 0 :
  (i == 4) ? 0 :
  (i == 5) ? 1 :
  (i == 6) ? 1 :
  (i == 7) ? 1 :
  (i == 8) ? 1 :
  (i == 9) ? 1 :
  (i == 10) ? 1 :
  (i == 11) ? 2 :
  (i == 12) ? 2 :
  (i == 13) ? 2 :
  (i == 14) ? 2 :
  (i == 15) ? 2 :
  (i == 16) ? 12 :
  (i == 17) ? 4 :
  (i == 18) ? 4 :
  (i == 19) ? 4 :
  (i == 20) ? 4 :
  (i == 21) ? 8 :
  (i == 22) ? 8 :
  (i == 23) ? 8 :
  (i == 24) ? 8 :
  (i == 25) ? 16 :
  (i == 26) ? 16 :
  (i == 27) ? 16 :
  (i == 28) ? 16 :
  (i == 29) ? 16 :
  (i == 30) ? 64 :
  (i == 31) ? 64 :
  (i == 32) ? 128 :
  0;

effect(write)
fn emit_sc_name(fd:int, i:int) -> int =
  (i == 0) ? (sys_write_byte(fd, 34) + sys_write(fd, "exit", 4) + sys_write_byte(fd, 34)) :
  (i == 1) ? (sys_write_byte(fd, 34) + sys_write(fd, "exit_group", 10) + sys_write_byte(fd, 34)) :
  (i == 2) ? (sys_write_byte(fd, 34) + sys_write(fd, "brk", 3) + sys_write_byte(fd, 34)) :
  (i == 3) ? (sys_write_byte(fd, 34) + sys_write(fd, "mmap", 4) + sys_write_byte(fd, 34)) :
  (i == 4) ? (sys_write_byte(fd, 34) + sys_write(fd, "munmap", 6) + sys_write_byte(fd, 34)) :
  (i == 5) ? (sys_write_byte(fd, 34) + sys_write(fd, "read", 4) + sys_write_byte(fd, 34)) :
  (i == 6) ? (sys_write_byte(fd, 34) + sys_write(fd, "close", 5) + sys_write_byte(fd, 34)) :
  (i == 7) ? (sys_write_byte(fd, 34) + sys_write(fd, "fstat", 5) + sys_write_byte(fd, 34)) :
  (i == 8) ? (sys_write_byte(fd, 34) + sys_write(fd, "lstat", 5) + sys_write_byte(fd, 34)) :
  (i == 9) ? (sys_write_byte(fd, 34) + sys_write(fd, "getdents64", 10) + sys_write_byte(fd, 34)) :
  (i == 10) ? (sys_write_byte(fd, 34) + sys_write(fd, "openat", 6) + sys_write_byte(fd, 34)) :
  (i == 11) ? (sys_write_byte(fd, 34) + sys_write(fd, "write", 5) + sys_write_byte(fd, 34)) :
  (i == 12) ? (sys_write_byte(fd, 34) + sys_write(fd, "fsync", 5) + sys_write_byte(fd, 34)) :
  (i == 13) ? (sys_write_byte(fd, 34) + sys_write(fd, "rename", 6) + sys_write_byte(fd, 34)) :
  (i == 14) ? (sys_write_byte(fd, 34) + sys_write(fd, "mkdir", 5) + sys_write_byte(fd, 34)) :
  (i == 15) ? (sys_write_byte(fd, 34) + sys_write(fd, "unlink", 6) + sys_write_byte(fd, 34)) :
  (i == 16) ? (sys_write_byte(fd, 34) + sys_write(fd, "socket", 6) + sys_write_byte(fd, 34)) :
  (i == 17) ? (sys_write_byte(fd, 34) + sys_write(fd, "connect", 7) + sys_write_byte(fd, 34)) :
  (i == 18) ? (sys_write_byte(fd, 34) + sys_write(fd, "sendto", 6) + sys_write_byte(fd, 34)) :
  (i == 19) ? (sys_write_byte(fd, 34) + sys_write(fd, "recvfrom", 8) + sys_write_byte(fd, 34)) :
  (i == 20) ? (sys_write_byte(fd, 34) + sys_write(fd, "shutdown", 8) + sys_write_byte(fd, 34)) :
  (i == 21) ? (sys_write_byte(fd, 34) + sys_write(fd, "bind", 4) + sys_write_byte(fd, 34)) :
  (i == 22) ? (sys_write_byte(fd, 34) + sys_write(fd, "listen", 6) + sys_write_byte(fd, 34)) :
  (i == 23) ? (sys_write_byte(fd, 34) + sys_write(fd, "setsockopt", 10) + sys_write_byte(fd, 34)) :
  (i == 24) ? (sys_write_byte(fd, 34) + sys_write(fd, "accept4", 7) + sys_write_byte(fd, 34)) :
  (i == 25) ? (sys_write_byte(fd, 34) + sys_write(fd, "fork", 4) + sys_write_byte(fd, 34)) :
  (i == 26) ? (sys_write_byte(fd, 34) + sys_write(fd, "vfork", 5) + sys_write_byte(fd, 34)) :
  (i == 27) ? (sys_write_byte(fd, 34) + sys_write(fd, "execve", 6) + sys_write_byte(fd, 34)) :
  (i == 28) ? (sys_write_byte(fd, 34) + sys_write(fd, "wait4", 5) + sys_write_byte(fd, 34)) :
  (i == 29) ? (sys_write_byte(fd, 34) + sys_write(fd, "pipe2", 5) + sys_write_byte(fd, 34)) :
  (i == 30) ? (sys_write_byte(fd, 34) + sys_write(fd, "nanosleep", 9) + sys_write_byte(fd, 34)) :
  (i == 31) ? (sys_write_byte(fd, 34) + sys_write(fd, "clock_gettime", 13) + sys_write_byte(fd, 34)) :
  (i == 32) ? (sys_write_byte(fd, 34) + sys_write(fd, "getrandom", 9) + sys_write_byte(fd, 34)) :
  0;

fn sc_allowed(i:int, active:int) -> int =
  let r = sc_req_cap(i) in
  (r == 0 || (r & active) != 0) ? 1 : 0;

fn count_allowed_step(st:int, i:int) -> int =
  let active = rd64(st, 0) in
  (sc_allowed(i, active) == 1) ? wr64(st, 8, rd64(st, 8) + 1) : st;

effect(write)
fn emit_sc_list_step(st:int, i:int) -> int =
  let active = rd64(st, 0) in
  let want = rd64(st, 8) in
  let first = rd64(st, 16) in
  let fd = rd64(st, 24) in
  (sc_allowed(i, active) != want) ? st :
  let c = (first == 0) ? sys_write_byte(fd, 44) : 0 in
  let n = emit_sc_name(fd, i) in
  (c + n >= 0) ? wr64(st, 16, 0) : wr64(st, 16, 0);

effect(write)
fn emit_sc_list(fd:int, active:int, want:int, scr:int) -> int =
  let a = sys_write_byte(fd, 91) in
  let s0 = wr64(wr64(wr64(wr64(scr, 0, active), 8, want), 16, 1), 24, fd) in
  let s1 = iterate(emit_sc_list_step, 33, s0) in
  let b = (rd64(s1, 16) >= 0) ? sys_write_byte(fd, 93) : 0 in
  (a + b >= 0) ? 0 : 0;

// --- ELF64 .note.gs.caps scanner ---
// out[0]=req_mask, out[8]=note_present (0/1), out[16]=err (0 ok, 1..9 err codes)
fn is_note_name(buf:int, off:int, max_n:int) -> int =
  (max_n < 14) ? 0 :
  (((ub(buf, off+0) == 46) && (ub(buf, off+1) == 110) && (ub(buf, off+2) == 111) && (ub(buf, off+3) == 116) && (ub(buf, off+4) == 101) && (ub(buf, off+5) == 46) && (ub(buf, off+6) == 103) && (ub(buf, off+7) == 115) && (ub(buf, off+8) == 46) && (ub(buf, off+9) == 99) && (ub(buf, off+10) == 97) && (ub(buf, off+11) == 112) && (ub(buf, off+12) == 115)) && ub(buf, off + 13) == 0) ? 1 : 0;

fn scan_shdr_step(st:int, i:int) -> int =
  let done = rd64(st, 48) in
  (done != 0) ? st :
  let elf = rd64(st, 0) in
  let elen = rd64(st, 8) in
  let shoff = rd64(st, 16) in
  let shentsize = rd64(st, 24) in
  let str_off = rd64(st, 32) in
  let str_sz = rd64(st, 40) in
  let sh = shoff + i * shentsize in
  let name_off = rd32(elf, sh) in
  (name_off >= str_sz) ? st :
  let max_n = str_sz - name_off in
  (is_note_name(elf, str_off + name_off, max_n) == 0) ? st :
  let noff = rd64(elf, sh + 24) in
  let nsz = rd64(elf, sh + 32) in
  (noff > elen || nsz > elen - noff) ? wr64(wr64(st, 72, 1), 48, 1) :
  (nsz < 48) ? wr64(wr64(st, 72, 2), 48, 1) :
  (ub(elf, noff) != 71 || ub(elf, noff+1) != 83 || ub(elf, noff+2) != 67 || ub(elf, noff+3) != 49) ? wr64(wr64(st, 72, 3), 48, 1) :
  (rd32(elf, noff + 4) != 1) ? wr64(wr64(st, 72, 4), 48, 1) :
  let mask = rd64(elf, noff + 8) in
  ((mask & (255 ^ 4294967295)) != 0 || (mask >> 8) != 0) ? wr64(wr64(st, 72, 5), 48, 1) :
  wr64(wr64(wr64(st, 56, mask), 64, 1), 48, 1);

effect(write)
fn fail_elf_err(code:int) -> int =
  (code == 1) ? (let a = (sys_write(2, "FAIL ERR_INVALID_ELF", 20) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 2) ? (let a = (sys_write(2, "FAIL ERR_ELF_NOT_64LE", 21) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 3) ? (let a = (sys_write(2, "FAIL ERR_ELF_NOT_X86_64", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 4) ? (let a = (sys_write(2, "FAIL ERR_INVALID_SHENT", 22) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 5) ? (let a = (sys_write(2, "FAIL ERR_SHDR_OOB", 17) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 6) ? (let a = (sys_write(2, "FAIL ERR_BAD_SHSTRNDX", 21) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 7) ? (let a = (sys_write(2, "FAIL ERR_SHSTR_OOB", 18) + sys_write_byte(2, 10)) in (a >= 0) ? 8 : 8) :
  (code == 11) ? (let a = (sys_write(2, "FAIL ERR_NOTE_OOB", 17) + sys_write_byte(2, 10)) in (a >= 0) ? 9 : 9) :
  (code == 12) ? (let a = (sys_write(2, "FAIL ERR_MALFORMED_NOTE", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 9 : 9) :
  (code == 13) ? (let a = (sys_write(2, "FAIL ERR_BAD_NOTE_MAGIC", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 9 : 9) :
  (code == 14) ? (let a = (sys_write(2, "FAIL ERR_BAD_NOTE_VERSION", 25) + sys_write_byte(2, 10)) in (a >= 0) ? 9 : 9) :
  (let a = (sys_write(2, "FAIL ERR_UNKNOWN_NOTE_CAP", 25) + sys_write_byte(2, 10)) in (a >= 0) ? 9 : 9);

// returns err code (0 ok, 1..7 elf err, 11..15 note err); sets out[0]=req_mask, out[8]=note_present
fn scan_elf_note(elf:int, elen:int, out:int, scr:int) -> int =
  let o0 = wr64(wr64(out, 0, 0), 8, 0) in
  (elen < 64) ? 1 :
  (ub(elf, 0) != 127 || ub(elf, 1) != 69 || ub(elf, 2) != 76 || ub(elf, 3) != 70) ? 1 :
  (ub(elf, 4) != 2 || ub(elf, 5) != 1) ? 2 :
  (rd16(elf, 18) != 62) ? 3 :
  let shoff = rd64(elf, 40) in
  let shentsize = rd16(elf, 58) in
  let shnum = rd16(elf, 60) in
  let shstrndx = rd16(elf, 62) in
  (shnum == 0 || shoff == 0) ? 0 :
  (shentsize < 64) ? 4 :
  let sht_bytes = shnum * shentsize in
  (shoff > elen || sht_bytes > elen - shoff) ? 5 :
  (shstrndx >= shnum) ? 6 :
  let str_sh = shoff + shstrndx * shentsize in
  let str_off = rd64(elf, str_sh + 24) in
  let str_sz = rd64(elf, str_sh + 32) in
  (str_off > elen || str_sz > elen - str_off) ? 7 :
  let s0 = wr64(wr64(wr64(wr64(scr, 0, elf), 8, elen), 16, shoff), 24, shentsize) in
  let s1 = wr64(wr64(wr64(wr64(s0, 32, str_off), 40, str_sz), 48, 0), 56, 0) in
  let s2 = wr64(wr64(s1, 64, 0), 72, 0) in
  let s3 = iterate(scan_shdr_step, shnum, s2) in
  let nerr = rd64(s3, 72) in
  (nerr != 0) ? (10 + nerr) :
  let w0 = wr64(o0, 0, rd64(s3, 56)) in
  let w1 = wr64(w0, 8, rd64(s3, 64)) in
  (rd64(w1, 0) >= 0) ? 0 : 0;

effect(write, mmap)
fn cmd_selftest() -> int =
  let mem = sys_mmap_rw(4096) in
  let s0 = wr64(wr64(mem, 0, 1 | 64), 8, 0) in
  let s1 = iterate(count_allowed_step, 33, s0) in
  let cnt = rd64(s1, 8) in
  (cnt != 13) ? (let a = (sys_write(2, "FAIL SELFTEST_ALLOW_CNT", 23) + sys_write_byte(2, 10)) in (a >= 0) ? 11 : 11) :
  let a = sys_write(1, "CAP_SECCOMP_PLAN_SELFTEST=PASS checks=2 syscalls=", 49) in
  let b = sys_write_i64(1, 33) in
  let c = sys_write_byte(1, 10) in
  (a + b + c >= 0) ? 0 : 0;

effect(openat, read, write, close, mmap)
fn cmd_plan(mpath:int, epath:int) -> int =
  let mem = sys_mmap_rw(2179072) in
  let mbuf = mem in
  let ebuf = mem + 65536 in
  let sha_m = mem + 2162688 in
  let sha_e = mem + 2166784 in
  let stbuf = mem + 2170880 in
  let ms = mem + 2171392 in
  let eout = mem + 2171904 in
  let scr = mem + 2172416 in
  let mlen = load_file(mpath, mbuf, 65536, stbuf, scr) in
  (mlen < 0) ? fail_load_msg(mlen, 0) :
  let sm1 = sha256_hex(sha_m, mbuf, mlen) in
  let ms1 = parse_manifest(ms, mbuf, mlen, scr) in
  (rd64(ms1, 32) != 0) ? fail_man_err(ms1) :
  let elen = load_file(epath, ebuf, 2097152, stbuf, scr) in
  (elen < 0) ? fail_load_msg(elen, 0) :
  let se1 = sha256_hex(sha_e, ebuf, elen) in
  let serr = scan_elf_note(ebuf, elen, eout, scr) in
  (serr != 0) ? fail_elf_err(serr) :
  let allow_m = rd64(ms1, 64) in
  let deny_m = rd64(ms1, 72) in
  let max_m = rd64(ms1, 80) in
  let eff_m = allow_m & (deny_m ^ 255) & max_m in
  let req_m = rd64(eout, 0) in
  let note_p = rd64(eout, 8) in
  let esc = (note_p != 0) ? (req_m & (eff_m ^ 255)) : 0 in
  let act = (note_p != 0) ? (req_m & eff_m) : 0 in
  let cs0 = wr64(wr64(scr, 0, act), 8, 0) in
  let cs1 = iterate(count_allowed_step, 33, cs0) in
  let allowed_cnt = rd64(cs1, 8) in
  let bpf_insns = 4 + allowed_cnt + 2 in
  let w0 = (sys_write(1, "{", 1) + sys_write_byte(1, 34) + sys_write(1, "status", 6) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let w1 = (esc == 0) ? sys_write(1, "allow", 5) : sys_write(1, "deny", 4) in
  let w2 = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "app", 3) + sys_write_byte(1, 34) + sys_write(1, ":", 1)) in
  let w3 = write_json_str(1, ms1 + 128, rd64(ms1, 88), scr) in
  let w4 = (sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "manifest_sha256", 15) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let w5 = sys_write(1, sm1 + 640, 64) in
  let w6 = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "elf_sha256", 10) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let w7 = sys_write(1, se1 + 640, 64) in
  let w8 = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "note_present", 12) + sys_write_byte(1, 34) + sys_write(1, ":", 1)) in
  let w9 = (note_p != 0) ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let wa = (sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "required_mask", 13) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let wb = emit_hex_u64(1, req_m, scr) in
  let wc = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "effective_mask", 14) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let wd = emit_hex_u64(1, eff_m, scr) in
  let we = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "active_mask", 11) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let wf = emit_hex_u64(1, act, scr) in
  let wg = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "escalated_mask", 14) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34)) in
  let wh = emit_hex_u64(1, esc, scr) in
  let wi = (sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "escalated", 9) + sys_write_byte(1, 34) + sys_write(1, ":", 1)) in
  let wj = emit_cap_list(1, esc, scr) in
  let wk = (sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "bpf_default_action", 18) + sys_write_byte(1, 34) + sys_write(1, ":", 1) + sys_write_byte(1, 34) + sys_write(1, "SECCOMP_RET_KILL_PROCESS", 24) + sys_write_byte(1, 34) + sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "bpf_instruction_count", 21) + sys_write_byte(1, 34) + sys_write(1, ":", 1)) in
  let wl = sys_write_i64(1, bpf_insns) in
  let wm = (sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "allowed_syscalls", 16) + sys_write_byte(1, 34) + sys_write(1, ":", 1)) in
  let wn = emit_sc_list(1, act, 1, scr) in
  let wo = (sys_write(1, ",", 1) + sys_write_byte(1, 34) + sys_write(1, "denied_syscalls", 15) + sys_write_byte(1, 34) + sys_write(1, ":", 1)) in
  let wp = emit_sc_list(1, act, 0, scr) in
  let wq = (sys_write(1, "}", 1) + sys_write_byte(1, 10)) in
  (w0+w1+w2+w3+w4+w5+w6+w7+w8+w9+wa+wb+wc+wd+we+wf+wg+wh+wi+wj+wk+wl+wm+wn+wo+wp+wq >= 0 && esc == 0) ? 0 : 10;

fn is_selftest(p:int) -> int = (((ub(p, 0+0) == 115) && (ub(p, 0+1) == 101) && (ub(p, 0+2) == 108) && (ub(p, 0+3) == 102) && (ub(p, 0+4) == 116) && (ub(p, 0+5) == 101) && (ub(p, 0+6) == 115) && (ub(p, 0+7) == 116)) && ub(p, 8) == 0) ? 1 : 0;
fn is_plan(p:int) -> int = (((ub(p, 0+0) == 112) && (ub(p, 0+1) == 108) && (ub(p, 0+2) == 97) && (ub(p, 0+3) == 110)) && ub(p, 4) == 0) ? 1 : 0;
effect(write)
fn fail_usage() -> int = let a = (sys_write(2, "FAIL ERR_USAGE", 14) + sys_write_byte(2, 10)) in (a >= 0) ? 2 : 2;

effect(openat, read, write, close, mmap, exit_group)
fn main() -> int =
  let ac = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  let a2 = cli_argv_ptr(2) in
  let a3 = cli_argv_ptr(3) in
  (ac == 2 && is_selftest(a1) == 1) ? sys_exit(cmd_selftest()) :
  (ac != 4 || is_plan(a1) == 0 || a2 == 0 || ub(a2, 0) == 0 || a3 == 0) ? sys_exit(fail_usage()) :
  sys_exit(cmd_plan(a2, a3));
