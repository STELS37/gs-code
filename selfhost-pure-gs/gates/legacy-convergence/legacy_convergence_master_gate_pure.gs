// Pure-GS zero-libc port of legacy_convergence_master_gate.c
// DET=true, zero libc, zero heap, O_NOFOLLOW + lstat hardening, iterative DFS, in-process FIPS 180-4 SHA-256

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8);

fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in
  let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in
  wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in
  wr32(b1, off + 4, (v >> 32) & 4294967295);

fn rd32_be(p:int, off:int) -> int =
  (ub(p, off) << 24) | (ub(p, off + 1) << 16) | (ub(p, off + 2) << 8) | ub(p, off + 3);

fn wr32_be(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v >> 24) in
  let b2 = wr_b(b1, off + 1, v >> 16) in
  let b3 = wr_b(b2, off + 2, v >> 8) in
  wr_b(b3, off + 3, v);

fn rotr32(x:int, n:int) -> int =
  ((x >> n) | (x << (32 - n))) & 4294967295;

// --- Syscall wrappers ---
effect(mmap)
fn buf_alloc(n:int) -> int = sys_mmap_rw(n);

effect(openat)
fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);

effect(openat)
fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);

effect(openat)
fn fx_lstat(p:int, st:int) -> int = sys_lstat(p, st);

effect(read)
fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);

effect(getdents64)
fn fx_getdents64(fd:int, buf:int, cnt:int) -> int = sys_getdents64(fd, buf, cnt);

effect(close)
fn fx_close(fd:int) -> int = sys_close(fd);

effect(exit_group)
fn fail_exit(code:int) -> int = sys_exit(code);

// --- String / byte helpers ---
fn cstr_len_step(st:int, i:int) -> int =
  let done = rd64(st, 8) in
  (done != 0) ? st :
  let p = rd64(st, 0) in
  (ub(p, i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  let s0 = wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl) in
  let s1 = iterate(cstr_len_step, maxl, s0) in
  rd64(s1, 16);

fn copy_bytes_step(st:int, i:int) -> int =
  let dst = rd64(st, 0) in
  let src = rd64(st, 8) in
  let doff = rd64(st, 16) in
  let d1 = wr_b(dst, doff + i, ub(src, i)) in
  wr64(st, 0, d1);

fn copy_bytes(dst:int, doff:int, src:int, n:int, scr:int) -> int =
  (n <= 0) ? dst :
  let s0 = wr64(wr64(wr64(scr, 0, dst), 8, src), 16, doff) in
  let s1 = iterate(copy_bytes_step, n, s0) in
  rd64(s1, 0);

fn join_path(out:int, cap:int, a:int, la:int, b:int, lb:int, scr:int) -> int =
  (la == 0) ?
  (
    (lb + 1 > cap) ? (0 - 1) :
    let o1 = copy_bytes(out, 0, b, lb, scr) in
    let o2 = wr_b(o1, lb, 0) in
    (o2 >= 0) ? lb : lb
  ) :
  (
    let need_slash = (ub(a, la - 1) == 47) ? 0 : 1 in
    let tot = la + need_slash + lb in
    (tot + 1 > cap) ? (0 - 1) :
    let o1 = copy_bytes(out, 0, a, la, scr) in
    let o2 = (need_slash == 1) ? wr_b(o1, la, 47) : o1 in
    let o3 = copy_bytes(o2, la + need_slash, b, lb, scr) in
    let o4 = wr_b(o3, tot, 0) in
    (o4 >= 0) ? tot : tot
  );

fn is_dot(p:int) -> int = (ub(p, 0) == 46 && ub(p, 1) == 0) ? 1 : 0;
fn is_dotdot(p:int) -> int = (ub(p, 0) == 46 && ub(p, 1) == 46 && ub(p, 2) == 0) ? 1 : 0;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn ends_with_js(p:int, n:int) -> int =
  (n >= 3 && ub(p, n - 3) == 46 && ub(p, n - 2) == 106 && ub(p, n - 1) == 115) ? 1 : 0;

fn ends_with_mjs(p:int, n:int) -> int =
  (n >= 4 && ub(p, n - 4) == 46 && ub(p, n - 3) == 109 && ub(p, n - 2) == 106 && ub(p, n - 1) == 115) ? 1 : 0;

fn ends_with_elf(p:int, n:int) -> int =
  (n >= 4 && ub(p, n - 4) == 46 && ub(p, n - 3) == 101 && ub(p, n - 2) == 108 && ub(p, n - 1) == 102) ? 1 : 0;

fn eq_sha256sums(p:int, n:int) -> int =
  (n == 10 &&
   ub(p, 0) == 83 && ub(p, 1) == 72 && ub(p, 2) == 65 && ub(p, 3) == 50 && ub(p, 4) == 53 &&
   ub(p, 5) == 54 && ub(p, 6) == 83 && ub(p, 7) == 85 && ub(p, 8) == 77 && ub(p, 9) == 83) ? 1 : 0;

fn match_mcpbak_at(p:int, i:int) -> int =
  (ub(p, i) == 46 && ub(p, i+1) == 109 && ub(p, i+2) == 99 && ub(p, i+3) == 112 &&
   ub(p, i+4) == 98 && ub(p, i+5) == 97 && ub(p, i+6) == 99 && ub(p, i+7) == 107 &&
   ub(p, i+8) == 117 && ub(p, i+9) == 112 && ub(p, i+10) == 46) ? 1 : 0;

fn has_mcpbak_step(st:int, i:int) -> int =
  let found = rd64(st, 8) in
  (found != 0) ? st :
  let p = rd64(st, 0) in
  (match_mcpbak_at(p, i) == 1) ? wr64(st, 8, 1) : st;

fn has_mcpbak(p:int, n:int, scr:int) -> int =
  (n < 11) ? 0 :
  let s0 = wr64(wr64(scr, 0, p), 8, 0) in
  let s1 = iterate(has_mcpbak_step, n - 10, s0) in
  rd64(s1, 8);

fn has_dotdot_step(st:int, i:int) -> int =
  let found = rd64(st, 8) in
  (found != 0) ? st :
  let p = rd64(st, 0) in
  (ub(p, i) == 46 && ub(p, i + 1) == 46) ? wr64(st, 8, 1) : st;

fn has_dotdot(p:int, n:int, scr:int) -> int =
  (n < 2) ? 0 :
  let s0 = wr64(wr64(scr, 0, p), 8, 0) in
  let s1 = iterate(has_dotdot_step, n - 1, s0) in
  rd64(s1, 8);

// --- Output helpers ---
fn u64_rev_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  let n = rd64(st, 8) in
  let done = rd64(st, 16) in
  (done != 0) ? st :
  let d = v % 10 in
  let q = v / 10 in
  let s1 = wr_b(st, 24 + n, 48 + d) in
  let s2 = wr64(wr64(s1, 0, q), 8, n + 1) in
  (q == 0) ? wr64(s2, 16, 1) : s2;

fn u64_fwd_step(st:int, i:int) -> int =
  let n = rd64(st, 8) in
  wr_b(st, 56 + i, ub(st, 24 + (n - 1 - i)));

effect(write)
fn emit_u64(fd:int, v:int, scr:int) -> int =
  (v == 0) ? sys_write_byte(fd, 48) :
  let s0 = wr64(wr64(wr64(scr, 0, v), 8, 0), 16, 0) in
  let s1 = iterate(u64_rev_step, 24, s0) in
  let n = rd64(s1, 8) in
  let s2 = iterate(u64_fwd_step, n, s1) in
  sys_write(fd, s2 + 56, n);

effect(write)
fn emit_cstr(fd:int, p:int, scr:int) -> int =
  let n = cstr_len(p, scr, 1024) in
  (n > 0) ? sys_write(fd, p, n) : 0;

effect(write, exit_group)
fn fail_msg(code:int, msg_id:int, detail:int, scr:int) -> int =
  let w0 = sys_write(2, "FAIL ", 5) in
  let w1 = (w0 >= 0) ? (
    (msg_id == 2)  ? sys_write(2, "ERR_ROOT_MISSING", 16) :
    (msg_id == 3)  ? sys_write(2, "ERR_SYMLINK_ROOT", 16) :
    (msg_id == 4)  ? sys_write(2, "ERR_ROOT_NOT_DIR", 16) :
    (msg_id == 5)  ? sys_write(2, "ERR_MAX_DEPTH", 13) :
    (msg_id == 6)  ? sys_write(2, "ERR_STAT_DIR", 12) :
    (msg_id == 7)  ? sys_write(2, "ERR_SYMLINK_DIR", 15) :
    (msg_id == 8)  ? sys_write(2, "ERR_NOT_DIR", 11) :
    (msg_id == 9)  ? sys_write(2, "ERR_OPEN_DIR", 12) :
    (msg_id == 10) ? sys_write(2, "ERR_GETDENTS", 12) :
    (msg_id == 11) ? sys_write(2, "ERR_PATH_TOO_LONG", 17) :
    (msg_id == 12) ? sys_write(2, "ERR_SYMLINK", 11) :
    (msg_id == 13) ? sys_write(2, "ERR_FORBIDDEN_BACKUP", 20) :
    (msg_id == 14) ? sys_write(2, "ERR_FORBIDDEN_JS", 16) :
    (msg_id == 15) ? sys_write(2, "ERR_STAT_ENTRY", 14) :
    (msg_id == 16) ? sys_write(2, "ERR_READ_SHA256SUMS", 19) :
    (msg_id == 17) ? sys_write(2, "ERR_BAD_SUMS_LINE", 17) :
    (msg_id == 18) ? sys_write(2, "ERR_BAD_SUMS_HEX", 16) :
    (msg_id == 19) ? sys_write(2, "ERR_BAD_SUMS_SEP", 16) :
    (msg_id == 20) ? sys_write(2, "ERR_EMPTY_RELPATH", 17) :
    (msg_id == 21) ? sys_write(2, "ERR_UNSAFE_RELPATH", 18) :
    (msg_id == 22) ? sys_write(2, "ERR_TARGET_FILE", 15) :
    (msg_id == 23) ? sys_write(2, "ERR_SHA256_MISMATCH", 19) :
    (msg_id == 24) ? sys_write(2, "ERR_NOT_ZERO_LIBC", 17) :
    (msg_id == 25) ? sys_write(2, "ERR_EMPTY_SHA256SUMS", 20) :
    (msg_id == 26) ? sys_write(2, "ERR_NO_CONVERGENCE_SUMS", 23) :
    sys_write(2, "ERR_UNKNOWN", 11)
  ) : 0 in
  let w2 = (w1 >= 0 && detail != 0 && ub(detail, 0) != 0) ? (sys_write(2, ": ", 2) + emit_cstr(2, detail, scr)) : 0 in
  let w3 = (w2 >= 0) ? sys_write_byte(2, 10) : 0 in
  (w3 >= 0) ? fail_exit(code) : fail_exit(code);

// --- In-process FIPS 180-4 SHA-256 (4096 B workspace; hex64 output at sha+640) ---
fn sha_init_k(m:int) -> int =
  let m = wr32(m, 0, 1116352408) in let m = wr32(m, 4, 1899447441) in let m = wr32(m, 8, 3049323471) in let m = wr32(m, 12, 3921009573) in
  let m = wr32(m, 16, 961987163) in let m = wr32(m, 20, 1508970993) in let m = wr32(m, 24, 2453635748) in let m = wr32(m, 28, 2870763221) in
  let m = wr32(m, 32, 3624381080) in let m = wr32(m, 36, 310598401) in let m = wr32(m, 40, 607225278) in let m = wr32(m, 44, 1426881987) in
  let m = wr32(m, 48, 1925078388) in let m = wr32(m, 52, 2162078206) in let m = wr32(m, 56, 2614888103) in let m = wr32(m, 60, 3248222580) in
  let m = wr32(m, 64, 3835390401) in let m = wr32(m, 68, 4022224774) in let m = wr32(m, 72, 264347078) in let m = wr32(m, 76, 604807628) in
  let m = wr32(m, 80, 770255983) in let m = wr32(m, 84, 1249150122) in let m = wr32(m, 88, 1555081692) in let m = wr32(m, 92, 1996064986) in
  let m = wr32(m, 96, 2554220882) in let m = wr32(m, 100, 2821834349) in let m = wr32(m, 104, 2952996808) in let m = wr32(m, 108, 3210313671) in
  let m = wr32(m, 112, 3336571891) in let m = wr32(m, 116, 3584528711) in let m = wr32(m, 120, 113926993) in let m = wr32(m, 124, 338241895) in
  let m = wr32(m, 128, 666307205) in let m = wr32(m, 132, 773529912) in let m = wr32(m, 136, 1294757372) in let m = wr32(m, 140, 1396182291) in
  let m = wr32(m, 144, 1695183700) in let m = wr32(m, 148, 1986661051) in let m = wr32(m, 152, 2177026350) in let m = wr32(m, 156, 2456956037) in
  let m = wr32(m, 160, 2730485921) in let m = wr32(m, 164, 2820302411) in let m = wr32(m, 168, 3259730800) in let m = wr32(m, 172, 3345764771) in
  let m = wr32(m, 176, 3516065817) in let m = wr32(m, 180, 3600352804) in let m = wr32(m, 184, 4094571909) in let m = wr32(m, 188, 275423344) in
  let m = wr32(m, 192, 430227734) in let m = wr32(m, 196, 506948616) in let m = wr32(m, 200, 659060556) in let m = wr32(m, 204, 883997877) in
  let m = wr32(m, 208, 958139571) in let m = wr32(m, 212, 1322822218) in let m = wr32(m, 216, 1537002063) in let m = wr32(m, 220, 1747873779) in
  let m = wr32(m, 224, 1955562222) in let m = wr32(m, 228, 2024104815) in let m = wr32(m, 232, 2227730452) in let m = wr32(m, 236, 2361852424) in
  let m = wr32(m, 240, 2428436474) in let m = wr32(m, 244, 2756734187) in let m = wr32(m, 248, 3204031479) in let m = wr32(m, 252, 3329325298) in
  m;

fn sha_init_h(m:int) -> int =
  let m = wr32(m, 512+0, 1779033703) in let m = wr32(m, 512+4, 3144134277) in
  let m = wr32(m, 512+8, 1013904242) in let m = wr32(m, 512+12, 2773480762) in
  let m = wr32(m, 512+16, 1359893119) in let m = wr32(m, 512+20, 2600822924) in
  let m = wr32(m, 512+24, 528734635) in let m = wr32(m, 512+28, 1541459225) in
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
  let a = rd32(m, 544) in let b = rd32(m, 548) in let c = rd32(m, 552) in let d = rd32(m, 556) in
  let e = rd32(m, 560) in let f = rd32(m, 564) in let g = rd32(m, 568) in let h = rd32(m, 572) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ (((e ^ 4294967295) & g) & 4294967295) in
  let ki = rd32(m, i*4) in
  let wi = rd32(m, 256 + i*4) in
  let t1 = (h + S1 + ch + ki + wi) & 4294967295 in
  let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  let t2 = (S0 + maj) & 4294967295 in
  let m1 = wr32(m, 572, g) in let m2 = wr32(m1, 568, f) in let m3 = wr32(m2, 564, e) in
  let m4 = wr32(m3, 560, (d + t1) & 4294967295) in
  let m5 = wr32(m4, 556, c) in let m6 = wr32(m5, 552, b) in let m7 = wr32(m6, 548, a) in
  wr32(m7, 544, (t1 + t2) & 4294967295);

fn sha_copy_h_to_w(m:int, i:int) -> int = wr32(m, 544 + i*4, rd32(m, 512 + i*4));
fn sha_add_w_to_h(m:int, i:int) -> int = wr32(m, 512 + i*4, (rd32(m, 512 + i*4) + rd32(m, 544 + i*4)) & 4294967295);

fn sha_compress(m:int) -> int =
  let m1 = iterate(sha_load_w_step, 64, m) in
  let m2 = iterate(sha_copy_h_to_w, 8, m1) in
  let m3 = iterate(sha_round_step, 64, m2) in
  iterate(sha_add_w_to_h, 8, m3);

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
  let b0 = (w >> 24) & 255 in let b1 = (w >> 16) & 255 in let b2 = (w >> 8) & 255 in let b3 = w & 255 in
  let o = 640 + i*8 in
  let m1 = wr_b(m, o,   hex_nib(b0 >> 4)) in let m2 = wr_b(m1, o+1, hex_nib(b0 & 15)) in
  let m3 = wr_b(m2, o+2, hex_nib(b1 >> 4)) in let m4 = wr_b(m3, o+3, hex_nib(b1 & 15)) in
  let m5 = wr_b(m4, o+4, hex_nib(b2 >> 4)) in let m6 = wr_b(m5, o+5, hex_nib(b2 & 15)) in
  let m7 = wr_b(m6, o+6, hex_nib(b3 >> 4)) in wr_b(m7, o+7, hex_nib(b3 & 15));

fn sha256_hex(sha:int, src:int, slen:int) -> int =
  let m1 = sha_init_k(sha) in
  let m2 = sha_init_h(m1) in
  let m3 = wr64(wr64(wr64(m2, 704, src), 712, slen), 720, 0) in
  let nblks = (slen + 9 + 63) / 64 in
  let m4 = iterate(sha_block_step, nblks, m3) in
  iterate(sha_hex_step, 8, m4);

// --- File read (lstat + O_NOFOLLOW) ---
effect(read)
fn rd_loop_step(st:int, i:int) -> int =
  let done = rd64(st, 32) in
  (done != 0) ? st :
  let got = rd64(st, 24) in
  let sz = rd64(st, 16) in
  (got >= sz) ? wr64(st, 32, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + got, sz - got) in
  (r <= 0) ? wr64(wr64(st, 32, 1), 40, 0 - 7) :
  wr64(st, 24, got + r);

// Returns >= 0 (bytes read) on success, or -4 (symlink), -7 (io/missing), -8 (not reg / too big)
effect(openat, read, close)
fn read_all_nofollow(path:int, buf:int, max_bytes:int, stbuf:int, rdst:int) -> int =
  let ls = fx_lstat(path, stbuf) in
  (ls < 0) ? (0 - 7) :
  let m = rd32(stbuf, 24) & 61440 in
  (m == 40960) ? (0 - 4) :
  (m != 32768) ? (0 - 8) :
  let sz = rd64(stbuf, 48) in
  (sz < 0 || sz > max_bytes) ? (0 - 8) :
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 7) :
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(rdst, 0, fd), 8, buf), 16, sz), 24, 0), 32, 0), 40, 0) in
  let s1 = (sz > 0) ? iterate(rd_loop_step, 1024, s0) : s0 in
  let cl = fx_close(fd) in
  let err = rd64(s1, 40) in
  (cl >= 0 && err != 0) ? err :
  (rd64(s1, 24) != sz) ? (0 - 7) :
  sz;

// --- ELF64 zero-libc verification ---
fn elf_ph_step(st:int, i:int) -> int =
  let ok = rd64(st, 32) in
  (ok == 0) ? st :
  let buf = rd64(st, 0) in
  let len = rd64(st, 8) in
  let phoff = rd64(st, 16) in
  let phentsize = rd64(st, 24) in
  let off = phoff + i * phentsize in
  (off + 4 > len) ? wr64(st, 32, 0) :
  let ptype = rd32(buf, off) in
  (ptype == 2 || ptype == 3) ? wr64(st, 32, 0) : st;

fn verify_zero_libc_elf64(buf:int, len:int, scr:int) -> int =
  (len < 64) ? 0 :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? 0 :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1) ? 0 :
  (rd16(buf, 18) != 62) ? 0 :
  let phoff = rd64(buf, 32) in
  let phentsize = rd16(buf, 54) in
  let phnum = rd16(buf, 56) in
  (phentsize < 56 || phnum == 0) ? 0 :
  let s0 = wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, phoff), 24, phentsize), 32, 1) in
  let s1 = iterate(elf_ph_step, phnum, s0) in
  rd64(s1, 32);

// --- SHA256SUMS line parser & verifier ---
fn find_nl_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let buf = rd64(st, 0) in
  let pos = rd64(st, 8) + i in
  let slen = rd64(st, 16) in
  (pos >= slen || ub(buf, pos) == 10) ? wr64(wr64(st, 24, 1), 32, pos) : st;

fn find_nl(buf:int, off:int, slen:int, scr:int) -> int =
  let rem = slen - off in
  (rem <= 0) ? slen :
  let s0 = wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, off), 16, slen), 24, 0), 32, slen) in
  let s1 = iterate(find_nl_step, rem, s0) in
  rd64(s1, 32);

fn check_hex64_step(st:int, i:int) -> int =
  let ok = rd64(st, 16) in
  (ok == 0) ? st :
  (is_hex(ub(rd64(st, 0), rd64(st, 8) + i)) == 0) ? wr64(st, 16, 0) : st;

fn check_hex64(buf:int, off:int, scr:int) -> int =
  let s0 = wr64(wr64(wr64(scr, 0, buf), 8, off), 16, 1) in
  let s1 = iterate(check_hex64_step, 64, s0) in
  rd64(s1, 16);

fn skip_ws_step(st:int, i:int) -> int =
  let done = rd64(st, 24) in
  (done != 0) ? st :
  let p = rd64(st, 8) in
  let lend = rd64(st, 16) in
  (p >= lend) ? wr64(st, 24, 1) :
  let c = ub(rd64(st, 0), p) in
  (c == 32 || c == 9) ? wr64(st, 8, p + 1) : wr64(st, 24, 1);

fn cmp_hex64_step(st:int, i:int) -> int =
  let ok = rd64(st, 24) in
  (ok == 0) ? st :
  (ub(rd64(st, 0), i) != ub(rd64(st, 8), rd64(st, 16) + i)) ? wr64(st, 24, 0) : st;

fn cmp_hex64(hex:int, sums:int, off:int, scr:int) -> int =
  let s0 = wr64(wr64(wr64(wr64(scr, 0, hex), 8, sums), 16, off), 24, 1) in
  let s1 = iterate(cmp_hex64_step, 64, s0) in
  rd64(s1, 24);

fn set_sums_err(ctx:int, lst:int, code:int, msg_id:int, detail:int) -> int =
  let c1 = wr64(ctx, 48, code) in
  let c2 = wr64(c1, 56, msg_id) in
  let c3 = wr64(c2, 64, detail) in
  let l1 = wr64(lst, 56, 1) in
  (c3 >= 0) ? l1 : l1;

// lst layout:
// 0=ctx, 8=dir_p, 16=dir_len, 24=sums_p, 32=sums_len, 40=off, 48=entries, 56=done
effect(openat, read, close)
fn sums_line_step(lst:int, iter_i:int) -> int =
  let ctx = rd64(lst, 0) in
  let done = rd64(lst, 56) in
  (done != 0 || rd64(ctx, 48) != 0) ? lst :
  let off = rd64(lst, 40) in
  let slen = rd64(lst, 32) in
  (off >= slen) ? wr64(lst, 56, 1) :
  let mem = rd64(ctx, 0) in
  let sums_buf = mem + 40960 in
  let file_buf = mem + 172032 in
  let target = mem + 33952 in
  let stbuf = mem + 32768 in
  let scr = mem + 34976 in
  let scr2 = mem + 35232 in
  let rdst = mem + 36256 in
  let sha = mem + 36864 in
  let sums_p = rd64(lst, 24) in
  let dir_p = rd64(lst, 8) in
  let dir_len = rd64(lst, 16) in
  let lstart = off in
  let nl = find_nl(sums_buf, off, slen, scr) in
  let lend0 = nl in
  let lend = (lend0 > lstart && ub(sums_buf, lend0 - 1) == 13) ? (lend0 - 1) : lend0 in
  let s1 = wr_b(sums_buf, lend, 0) in
  let next_off = (nl < slen) ? (nl + 1) : nl in
  let lst1 = (s1 >= 0) ? wr64(lst, 40, next_off) : lst in
  (lend == lstart) ? lst1 :
  (lend - lstart < 66) ? set_sums_err(ctx, lst1, 9, 17, sums_p) :
  (check_hex64(sums_buf, lstart, scr) == 0) ? set_sums_err(ctx, lst1, 9, 18, sums_p) :
  let p0 = lstart + 64 in
  let c0 = ub(sums_buf, p0) in
  (c0 != 32 && c0 != 9) ? set_sums_err(ctx, lst1, 9, 19, sums_p) :
  let w0 = wr64(wr64(wr64(wr64(scr, 0, sums_buf), 8, p0), 16, lend), 24, 0) in
  let w1 = iterate(skip_ws_step, lend - p0, w0) in
  let p1 = rd64(w1, 8) in
  let p = (p1 < lend && ub(sums_buf, p1) == 42) ? (p1 + 1) : p1 in
  let rel = sums_buf + p in
  let rlen = lend - p in
  (rlen <= 0) ? set_sums_err(ctx, lst1, 9, 20, sums_p) :
  (ub(rel, 0) == 47 || has_dotdot(rel, rlen, scr2) == 1) ? set_sums_err(ctx, lst1, 9, 21, rel) :
  let jlen = join_path(target, 1024, dir_p, dir_len, rel, rlen, scr) in
  (jlen < 0) ? set_sums_err(ctx, lst1, 8, 11, rel) :
  let flen = read_all_nofollow(target, file_buf, 4194304, stbuf, rdst) in
  (flen < 0) ? set_sums_err(ctx, lst1, 0 - flen, 22, target) :
  let sh1 = sha256_hex(sha, file_buf, flen) in
  (cmp_hex64(sh1 + 640, sums_buf, lstart, scr) == 0) ? set_sums_err(ctx, lst1, 9, 23, target) :
  let c1 = wr64(ctx, 32, rd64(ctx, 32) + 1) in
  let lst2 = wr64(lst1, 48, rd64(lst1, 48) + 1) in
  (ends_with_elf(rel, rlen) == 1) ?
  (
    (verify_zero_libc_elf64(file_buf, flen, scr) == 0) ?
      set_sums_err(c1, lst2, 10, 24, target) :
      (let c2 = wr64(c1, 40, rd64(c1, 40) + 1) in (c2 >= 0) ? lst2 : lst2)
  ) : ((c1 >= 0) ? lst2 : lst2);

effect(openat, read, close)
fn verify_sums_file(ctx:int, dir_p:int, dir_len:int, sums_p:int) -> int =
  let mem = rd64(ctx, 0) in
  let sums_buf = mem + 40960 in
  let stbuf = mem + 32768 in
  let rdst = mem + 36256 in
  let lst = mem + 36512 in
  let slen = read_all_nofollow(sums_p, sums_buf, 131071, stbuf, rdst) in
  (slen < 0) ? wr64(wr64(wr64(ctx, 48, 0 - slen), 56, 16), 64, sums_p) :
  let z = wr_b(sums_buf, slen, 0) in
  let l0 = (z >= 0) ? wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(lst, 0, ctx), 8, dir_p), 16, dir_len), 24, sums_p), 32, slen), 40, 0), 48, 0), 56, 0) : lst in
  let l1 = iterate(sums_line_step, 2048, l0) in
  let c_out = rd64(l1, 0) in
  (rd64(c_out, 48) != 0) ? c_out :
  (rd64(l1, 48) == 0) ? wr64(wr64(wr64(c_out, 48, 6), 56, 25), 64, sums_p) :
  wr64(c_out, 24, rd64(c_out, 24) + 1);

// --- Iterative DFS directory walker ---
fn slot_ptr(mem:int, idx:int) -> int =
  mem + 4366336 + idx * 1032;

// est: 0=ctx, 8=pos, 16=nread, 24=dir_p, 32=depth, 40=dir_len
effect(openat, read, close)
fn process_entry_step(est:int, iter_i:int) -> int =
  let ctx = rd64(est, 0) in
  let pos = rd64(est, 8) in
  let nread = rd64(est, 16) in
  (pos >= nread || rd64(ctx, 48) != 0) ? est :
  let mem = rd64(ctx, 0) in
  let reclen = rd16(mem, pos + 16) in
  let dtype = ub(mem, pos + 18) in
  let name = mem + pos + 19 in
  let est1 = wr64(est, 8, pos + reclen) in
  (is_dot(name) == 1 || is_dotdot(name) == 1) ? est1 :
  let scr = mem + 34976 in
  let scr2 = mem + 35232 in
  let stbuf = mem + 32768 in
  let child = mem + 32928 in
  let dir_p = rd64(est1, 24) in
  let depth = rd64(est1, 32) in
  let dir_len = rd64(est1, 40) in
  let nlen = cstr_len(name, scr, 256) in
  let clen = join_path(child, 1024, dir_p, dir_len, name, nlen, scr) in
  (clen < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 8), 56, 11), 64, name) in (c >= 0) ? est1 : est1) :
  (dtype == 10) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 12), 64, child) in (c >= 0) ? est1 : est1) :
  (has_mcpbak(name, nlen, scr2) == 1) ? (let c = wr64(wr64(wr64(ctx, 48, 5), 56, 13), 64, child) in (c >= 0) ? est1 : est1) :
  (ends_with_js(name, nlen) == 1 || ends_with_mjs(name, nlen) == 1) ? (let c = wr64(wr64(wr64(ctx, 48, 5), 56, 14), 64, child) in (c >= 0) ? est1 : est1) :
  let ls = fx_lstat(child, stbuf) in
  (ls < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 7), 56, 15), 64, child) in (c >= 0) ? est1 : est1) :
  let cm = rd32(stbuf, 24) & 61440 in
  (cm == 40960) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 12), 64, child) in (c >= 0) ? est1 : est1) :
  (cm == 16384 || dtype == 4) ?
  (
    let tail = rd64(ctx, 16) in
    (tail >= 2048) ? (let c = wr64(wr64(wr64(ctx, 48, 8), 56, 5), 64, child) in (c >= 0) ? est1 : est1) :
    let sp = slot_ptr(mem, tail) in
    let p1 = copy_bytes(sp, 0, child, clen, scr) in
    let p2 = wr_b(p1, clen, 0) in
    let p3 = wr64(p2, 1024, depth + 1) in
    let c1 = wr64(ctx, 16, tail + 1) in
    (p3 >= 0 && c1 >= 0) ? est1 : est1
  ) :
  (cm == 32768 && eq_sha256sums(name, nlen) == 1) ?
  (
    let c1 = verify_sums_file(ctx, dir_p, dir_len, child) in
    (c1 >= 0) ? est1 : est1
  ) : est1;

effect(openat, read, getdents64, close)
fn getdents_loop_step(gst:int, iter_i:int) -> int =
  let ctx = rd64(gst, 0) in
  let done = rd64(gst, 8) in
  (done != 0 || rd64(ctx, 48) != 0) ? gst :
  let fd = rd64(gst, 16) in
  let mem = rd64(ctx, 0) in
  let nread = fx_getdents64(fd, mem, 32768) in
  (nread < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 3), 56, 10), 64, rd64(gst, 24)) in (c >= 0) ? wr64(gst, 8, 1) : wr64(gst, 8, 1)) :
  (nread == 0) ? wr64(gst, 8, 1) :
  let est = mem + 36000 in
  let e0 = wr64(wr64(wr64(wr64(wr64(wr64(est, 0, ctx), 8, 0), 16, nread), 24, rd64(gst, 24)), 32, rd64(gst, 32)), 40, rd64(gst, 40)) in
  let e1 = iterate(process_entry_step, 1024, e0) in
  (rd64(e1, 8) >= 0) ? gst : gst;

effect(openat, read, getdents64, close)
fn walk_queue_step(ctx:int, iter_i:int) -> int =
  (rd64(ctx, 48) != 0) ? ctx :
  let head = rd64(ctx, 8) in
  let tail = rd64(ctx, 16) in
  (head >= tail) ? ctx :
  let c1 = wr64(ctx, 8, head + 1) in
  let mem = rd64(c1, 0) in
  let sp = slot_ptr(mem, head) in
  let dir_p = sp in
  let depth = rd64(sp, 1024) in
  let scr = mem + 34976 in
  let stbuf = mem + 32768 in
  (depth >= 8) ? wr64(wr64(wr64(c1, 48, 8), 56, 5), 64, dir_p) :
  let ls = fx_lstat(dir_p, stbuf) in
  (ls < 0) ? wr64(wr64(wr64(c1, 48, 3), 56, 6), 64, dir_p) :
  let m = rd32(stbuf, 24) & 61440 in
  (m == 40960) ? wr64(wr64(wr64(c1, 48, 4), 56, 7), 64, dir_p) :
  (m != 16384) ? wr64(wr64(wr64(c1, 48, 3), 56, 8), 64, dir_p) :
  let fd = fx_open_dir(dir_p) in
  (fd < 0) ? wr64(wr64(wr64(c1, 48, 3), 56, 9), 64, dir_p) :
  let dir_len = cstr_len(dir_p, scr, 1024) in
  let gst = mem + 35744 in
  let g0 = wr64(wr64(wr64(wr64(wr64(wr64(gst, 0, c1), 8, 0), 16, fd), 24, dir_p), 32, depth), 40, dir_len) in
  let g1 = iterate(getdents_loop_step, 128, g0) in
  let cl = (rd64(g1, 8) >= 0) ? fx_close(rd64(g1, 16)) : 0 in
  (cl >= 0) ? c1 : c1;

effect(write)
fn emit_pass(c1:int, scr:int) -> int =
  let w0 = sys_write(1, "LEGACY_CONVERGENCE_MASTER_GATE=PASS sums_files=", 47) in
  let w1 = (w0 >= 0) ? emit_u64(1, rd64(c1, 24), scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write(1, " sums_ok=", 9) : 0 in
  let w3 = (w2 >= 0) ? emit_u64(1, rd64(c1, 32), scr) : 0 in
  let w4 = (w3 >= 0) ? sys_write(1, " elfs_ok=", 9) : 0 in
  let w5 = (w4 >= 0) ? emit_u64(1, rd64(c1, 40), scr) : 0 in
  let w6 = (w5 >= 0) ? sys_write(1, " js=0 bak=0 zero_libc=PASS", 26) : 0 in
  let w7 = (w6 >= 0) ? sys_write_byte(1, 10) : 0 in
  (w7 >= 0) ? 0 : 0;

effect(openat, read, getdents64, write, close, mmap, exit_group)
fn run_gate(root:int) -> int =
  let mem = buf_alloc(6553600) in
  let scr = mem + 34976 in
  let stbuf = mem + 32768 in
  let ls = fx_lstat(root, stbuf) in
  (ls < 0) ? fail_msg(3, 2, root, scr) :
  let rm = rd32(stbuf, 24) & 61440 in
  (rm == 40960) ? fail_msg(4, 3, root, scr) :
  (rm != 16384) ? fail_msg(3, 4, root, scr) :
  let rl = cstr_len(root, scr, 1024) in
  (rl >= 1024) ? fail_msg(8, 11, root, scr) :
  let sp0 = slot_ptr(mem, 0) in
  let s1 = copy_bytes(sp0, 0, root, rl, scr) in
  let s2 = wr_b(s1, rl, 0) in
  let s3 = wr64(s2, 1024, 0) in
  let ctx = mem + 35488 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, mem), 8, 0), 16, 1), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0) in
  let c1 = (s3 >= 0) ? iterate(walk_queue_step, 2048, c0) : c0 in
  let err = rd64(c1, 48) in
  (err != 0) ? fail_msg(err, rd64(c1, 56), rd64(c1, 64), scr) :
  (rd64(c1, 24) == 0 || rd64(c1, 40) == 0) ? fail_msg(6, 26, root, scr) :
  emit_pass(c1, scr);

effect(write, exit_group)
fn fail_usage() -> int =
  let w = sys_write(2, "FAIL ERR_BAD_ARGS: usage: legacy_convergence_master_gate.elf <root_dir>", 71) + sys_write_byte(2, 10) in
  (w >= 0) ? fail_exit(2) : fail_exit(2);

effect(openat, read, getdents64, write, close, mmap, exit_group)
fn main() -> int =
  let ac = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (ac != 2 || a1 == 0 || ub(a1, 0) == 0) ? fail_usage() :
  sys_exit(run_gate(a1));
