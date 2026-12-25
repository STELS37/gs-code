// Pure-GS zero-libc port of subsystems_master_gate.c
// DET=true, zero libc, zero heap, O_NOFOLLOW + lstat hardening, in-process FIPS 180-4 SHA-256

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int = (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

fn rd32_be(p:int, off:int) -> int =
  (ub(p, off) << 24) | (ub(p, off + 1) << 16) | (ub(p, off + 2) << 8) | ub(p, off + 3);

fn wr32_be(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v >> 24) in let b2 = wr_b(b1, off + 1, v >> 16) in
  let b3 = wr_b(b2, off + 2, v >> 8) in wr_b(b3, off + 3, v);

fn rotr32(x:int, n:int) -> int = ((x >> n) | (x << (32 - n))) & 4294967295;

// --- Syscall wrappers ---
effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_lstat(p:int, st:int) -> int = sys_lstat(p, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(getdents64) fn fx_getdents64(fd:int, buf:int, cnt:int) -> int = sys_getdents64(fd, buf, cnt);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(exit_group) fn fail_exit(code:int) -> int = sys_exit(code);

// --- String / byte helpers ---
fn cstr_len_step(st:int, i:int) -> int =
  let done = rd64(st, 8) in (done != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  let s0 = wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl) in
  rd64(iterate(cstr_len_step, maxl, s0), 16);

fn copy_bytes_step(st:int, i:int) -> int =
  wr64(st, 0, wr_b(rd64(st, 0), rd64(st, 16) + i, ub(rd64(st, 8), i)));

fn copy_bytes(dst:int, doff:int, src:int, n:int, scr:int) -> int =
  (n <= 0) ? dst :
  rd64(iterate(copy_bytes_step, n, wr64(wr64(wr64(scr, 0, dst), 8, src), 16, doff)), 0);

// Strictly a + "/" + b (matching subsystems_master_gate.c join_path)
fn join_slash(out:int, cap:int, a:int, la:int, b:int, lb:int, scr:int) -> int =
  let tot = la + 1 + lb in
  (tot + 1 > cap) ? (0 - 1) :
  let o1 = copy_bytes(out, 0, a, la, scr) in
  let o2 = wr_b(o1, la, 47) in
  let o3 = copy_bytes(o2, la + 1, b, lb, scr) in
  let o4 = wr_b(o3, tot, 0) in
  (o4 >= 0) ? tot : tot;

fn is_dot(p:int) -> int = (ub(p, 0) == 46 && ub(p, 1) == 0) ? 1 : 0;
fn is_dotdot(p:int) -> int = (ub(p, 0) == 46 && ub(p, 1) == 46 && ub(p, 2) == 0) ? 1 : 0;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn eq_gate(p:int, n:int) -> int = (n == 4 && ub(p,0)==103 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==101) ? 1 : 0;
fn eq_bin(p:int, n:int) -> int = (n == 3 && ub(p,0)==98 && ub(p,1)==105 && ub(p,2)==110) ? 1 : 0;
fn ends_with_js(p:int, n:int) -> int = (n >= 3 && ub(p,n-3)==46 && ub(p,n-2)==106 && ub(p,n-1)==115) ? 1 : 0;
fn ends_with_mjs(p:int, n:int) -> int = (n >= 4 && ub(p,n-4)==46 && ub(p,n-3)==109 && ub(p,n-2)==106 && ub(p,n-1)==115) ? 1 : 0;
fn ends_with_elf(p:int, n:int) -> int = (n >= 4 && ub(p,n-4)==46 && ub(p,n-3)==101 && ub(p,n-2)==108 && ub(p,n-1)==102) ? 1 : 0;

fn match_mcpbak_at(p:int, i:int) -> int =
  (ub(p,i)==46 && ub(p,i+1)==109 && ub(p,i+2)==99 && ub(p,i+3)==112 &&
   ub(p,i+4)==98 && ub(p,i+5)==97 && ub(p,i+6)==99 && ub(p,i+7)==107 &&
   ub(p,i+8)==117 && ub(p,i+9)==112 && ub(p,i+10)==46) ? 1 : 0;

fn has_mcpbak_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st : (match_mcpbak_at(rd64(st, 0), i) == 1) ? wr64(st, 8, 1) : st;

fn has_mcpbak(p:int, n:int, scr:int) -> int =
  (n < 11) ? 0 : rd64(iterate(has_mcpbak_step, n - 10, wr64(wr64(scr, 0, p), 8, 0)), 8);

fn is_forbidden(p:int, n:int, scr:int) -> int =
  (ends_with_js(p, n) == 1 || ends_with_mjs(p, n) == 1 || has_mcpbak(p, n, scr) == 1) ? 1 : 0;

fn has_dotdot_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  let p = rd64(st, 0) in (ub(p, i) == 46 && ub(p, i + 1) == 46) ? wr64(st, 8, 1) : st;

fn has_dotdot(p:int, n:int, scr:int) -> int =
  (n < 2) ? 0 : rd64(iterate(has_dotdot_step, n - 1, wr64(wr64(scr, 0, p), 8, 0)), 8);

fn has_slash_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st : (ub(rd64(st, 0), i) == 47) ? wr64(st, 8, 1) : st;

fn has_slash(p:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : rd64(iterate(has_slash_step, n, wr64(wr64(scr, 0, p), 8, 0)), 8);

fn write_sha256sums_name(dst:int) -> int =
  let b1 = wr_b(dst, 0, 83) in let b2 = wr_b(b1, 1, 72) in let b3 = wr_b(b2, 2, 65) in
  let b4 = wr_b(b3, 3, 50) in let b5 = wr_b(b4, 4, 53) in let b6 = wr_b(b5, 5, 54) in
  let b7 = wr_b(b6, 6, 83) in let b8 = wr_b(b7, 7, 85) in let b9 = wr_b(b8, 8, 77) in
  let b10 = wr_b(b9, 9, 83) in wr_b(b10, 10, 0);

fn write_bin_name(dst:int) -> int =
  let b1 = wr_b(dst, 0, 98) in let b2 = wr_b(b1, 1, 105) in let b3 = wr_b(b2, 2, 110) in wr_b(b3, 3, 0);

// --- Output helpers ---
fn u64_rev_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0) ? st :
  let v = rd64(st, 0) in let n = rd64(st, 8) in
  let q = v / 10 in
  let s1 = wr64(wr64(wr_b(st, 24 + n, 48 + (v % 10)), 0, q), 8, n + 1) in
  (q == 0) ? wr64(s1, 16, 1) : s1;

fn u64_fwd_step(st:int, i:int) -> int =
  wr_b(st, 56 + i, ub(st, 24 + (rd64(st, 8) - 1 - i)));

effect(write)
fn emit_u64(fd:int, v:int, scr:int) -> int =
  (v == 0) ? sys_write_byte(fd, 48) :
  let s1 = iterate(u64_rev_step, 24, wr64(wr64(wr64(scr, 0, v), 8, 0), 16, 0)) in
  let n = rd64(s1, 8) in
  sys_write(fd, iterate(u64_fwd_step, n, s1) + 56, n);

effect(write)
fn emit_cstr(fd:int, p:int, scr:int) -> int =
  let n = cstr_len(p, scr, 1024) in (n > 0) ? sys_write(fd, p, n) : 0;

effect(write, exit_group)
fn fail_msg(code:int, msg_id:int, detail:int, scr:int) -> int =
  let w0 = sys_write(2, "FAIL ", 5) in
  let w1 = (w0 >= 0) ? (
    (msg_id == 2)  ? sys_write(2, "ERR_EMPTY_ARG", 13) :
    (msg_id == 3)  ? sys_write(2, "ERR_ROOT_MISSING", 16) :
    (msg_id == 4)  ? sys_write(2, "ERR_SYMLINK", 11) :
    (msg_id == 5)  ? sys_write(2, "ERR_ROOT_NOT_DIR", 16) :
    (msg_id == 6)  ? sys_write(2, "ERR_ROOT_OPEN", 13) :
    (msg_id == 7)  ? sys_write(2, "ERR_ROOT_GETDENTS", 17) :
    (msg_id == 8)  ? sys_write(2, "ERR_PATH_TOO_LONG", 17) :
    (msg_id == 9)  ? sys_write(2, "ERR_LSTAT", 9) :
    (msg_id == 10) ? sys_write(2, "ERR_FORBIDDEN_FILE", 18) :
    (msg_id == 11) ? sys_write(2, "ERR_OPEN_DIR", 12) :
    (msg_id == 12) ? sys_write(2, "ERR_GETDENTS", 12) :
    (msg_id == 13) ? sys_write(2, "ERR_SHA256SUMS", 14) :
    (msg_id == 14) ? sys_write(2, "ERR_BAD_SUM_LINE", 16) :
    (msg_id == 15) ? sys_write(2, "ERR_BAD_HEX", 11) :
    (msg_id == 16) ? sys_write(2, "ERR_BAD_SUM_SEP", 15) :
    (msg_id == 17) ? sys_write(2, "ERR_EMPTY_SUM_PATH", 18) :
    (msg_id == 18) ? sys_write(2, "ERR_UNSAFE_RELPATH", 18) :
    (msg_id == 19) ? sys_write(2, "ERR_TARGET_FILE", 15) :
    (msg_id == 20) ? sys_write(2, "ERR_SHA256_MISMATCH", 19) :
    (msg_id == 21) ? sys_write(2, "ERR_NOT_ZERO_LIBC", 17) :
    (msg_id == 22) ? sys_write(2, "ERR_EMPTY_SHA256SUMS", 20) :
    (msg_id == 23) ? sys_write(2, "ERR_NO_SUBSYSTEMS", 17) :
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
  let m = wr32(m, 240, 2428436474) in let m = wr32(m, 244, 2756734187) in let m = wr32(m, 248, 3204031479) in let m = wr32(m, 252, 3329325298) in m;

fn sha_init_h(m:int) -> int =
  let m = wr32(m, 512+0, 1779033703) in let m = wr32(m, 512+4, 3144134277) in
  let m = wr32(m, 512+8, 1013904242) in let m = wr32(m, 512+12, 2773480762) in
  let m = wr32(m, 512+16, 1359893119) in let m = wr32(m, 512+20, 2600822924) in
  let m = wr32(m, 512+24, 528734635) in let m = wr32(m, 512+28, 1541459225) in m;

fn sha_load_w_step(m:int, i:int) -> int =
  (i < 16) ? wr32(m, 256 + i*4, rd32_be(m, 576 + i*4)) :
  let w15 = rd32(m, 256 + (i-15)*4) in let w2 = rd32(m, 256 + (i-2)*4) in
  let w16 = rd32(m, 256 + (i-16)*4) in let w7 = rd32(m, 256 + (i-7)*4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  wr32(m, 256 + i*4, (w16 + s0 + w7 + s1) & 4294967295);

fn sha_round_step(m:int, i:int) -> int =
  let a = rd32(m, 544) in let b = rd32(m, 548) in let c = rd32(m, 552) in let d = rd32(m, 556) in
  let e = rd32(m, 560) in let f = rd32(m, 564) in let g = rd32(m, 568) in let h = rd32(m, 572) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ (((e ^ 4294967295) & g) & 4294967295) in
  let t1 = (h + S1 + ch + rd32(m, i*4) + rd32(m, 256 + i*4)) & 4294967295 in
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
  iterate(sha_add_w_to_h, 8, iterate(sha_round_step, 64, iterate(sha_copy_h_to_w, 8, iterate(sha_load_w_step, 64, m))));

fn sha_fill_blk_byte(m:int, i:int) -> int =
  let pos = rd64(m, 720) + i in let slen = rd64(m, 712) in
  wr_b(m, 576 + i, (pos < slen) ? ub(rd64(m, 704), pos) : ((pos == slen) ? 128 : 0));

fn sha_block_step(m:int, blk_idx:int) -> int =
  let off = rd64(m, 720) in let slen = rd64(m, 712) in
  let total_blks = (slen + 9 + 63) / 64 in
  (blk_idx >= total_blks) ? m :
  let m1 = iterate(sha_fill_blk_byte, 64, m) in
  let m2 = (blk_idx == total_blks - 1) ?
    let bits = slen * 8 in
    wr32_be(wr32_be(m1, 576 + 56, (bits >> 32) & 4294967295), 576 + 60, bits & 4294967295) : m1 in
  wr64(sha_compress(m2), 720, off + 64);

fn hex_nib(n:int) -> int = (n < 10) ? (48 + n) : (87 + n);

fn sha_hex_step(m:int, i:int) -> int =
  let w = rd32(m, 512 + i*4) in
  let b0 = (w >> 24) & 255 in let b1 = (w >> 16) & 255 in let b2 = (w >> 8) & 255 in let b3 = w & 255 in
  let o = 640 + i*8 in
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(m, o, hex_nib(b0>>4)), o+1, hex_nib(b0&15)), o+2, hex_nib(b1>>4)), o+3, hex_nib(b1&15)), o+4, hex_nib(b2>>4)), o+5, hex_nib(b2&15)), o+6, hex_nib(b3>>4)), o+7, hex_nib(b3&15));

fn sha256_hex(sha:int, src:int, slen:int) -> int =
  let m3 = wr64(wr64(wr64(sha_init_h(sha_init_k(sha)), 704, src), 712, slen), 720, 0) in
  iterate(sha_hex_step, 8, iterate(sha_block_step, (slen + 9 + 63) / 64, m3));

// --- File read + ELF64 check ---
effect(read)
fn rd_loop_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let got = rd64(st, 24) in let sz = rd64(st, 16) in
  (got >= sz) ? wr64(st, 32, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + got, sz - got) in
  (r <= 0) ? wr64(wr64(st, 32, 1), 40, 0 - 7) : wr64(st, 24, got + r);

effect(openat, read, close)
fn read_all_nofollow(path:int, buf:int, max_bytes:int, stbuf:int, rdst:int) -> int =
  (fx_lstat(path, stbuf) < 0) ? (0 - 7) :
  let m = rd32(stbuf, 24) & 61440 in
  (m == 40960) ? (0 - 4) : (m != 32768) ? (0 - 8) :
  let sz = rd64(stbuf, 48) in
  (sz < 0 || sz > max_bytes) ? (0 - 8) :
  let fd = fx_open_ro(path) in (fd < 0) ? (0 - 7) :
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(rdst, 0, fd), 8, buf), 16, sz), 24, 0), 32, 0), 40, 0) in
  let s1 = (sz > 0) ? iterate(rd_loop_step, 1024, s0) : s0 in
  let cl = fx_close(fd) in
  let err = rd64(s1, 40) in
  (cl >= 0 && err != 0) ? err : (rd64(s1, 24) != sz) ? (0 - 7) : sz;

fn elf_ph_step(st:int, i:int) -> int =
  (rd64(st, 32) == 0) ? st :
  let ptype = rd32(rd64(st, 0), rd64(st, 16) + i * rd64(st, 24)) in
  (ptype == 2 || ptype == 3) ? wr64(st, 32, 0) : st;

fn verify_zero_libc_elf64(buf:int, len:int, scr:int) -> int =
  (len < 64) ? 0 :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? 0 :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1 || rd16(buf, 18) != 62) ? 0 :
  let phoff = rd64(buf, 32) in let phentsize = rd16(buf, 54) in let phnum = rd16(buf, 56) in
  (phnum == 0 || phentsize < 56 || phoff + phnum * phentsize > len) ? 0 :
  rd64(iterate(elf_ph_step, phnum, wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, phoff), 24, phentsize), 32, 1)), 32);

// --- SHA256SUMS helpers ---
fn skip_eol_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 8) in let slen = rd64(st, 16) in
  (p >= slen) ? wr64(st, 24, 1) :
  let c = ub(rd64(st, 0), p) in
  (c == 10 || c == 13) ? wr64(st, 8, p + 1) : wr64(st, 24, 1);

fn find_eol_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 8) in let slen = rd64(st, 16) in
  (p >= slen) ? wr64(st, 24, 1) :
  let c = ub(rd64(st, 0), p) in
  (c == 10 || c == 13) ? wr64(st, 24, 1) : wr64(st, 8, p + 1);

fn check_hex64_step(st:int, i:int) -> int =
  (rd64(st, 16) == 0) ? st :
  (is_hex(ub(rd64(st, 0), rd64(st, 8) + i)) == 0) ? wr64(st, 16, 0) : st;

fn cmp_hex64_step(st:int, i:int) -> int =
  (rd64(st, 24) == 0) ? st :
  (ub(rd64(st, 0), i) != ub(rd64(st, 8), rd64(st, 16) + i)) ? wr64(st, 24, 0) : st;

fn set_err(ctx:int, st:int, code:int, msg_id:int, detail:int) -> int =
  let c1 = wr64(wr64(wr64(ctx, 48, code), 56, msg_id), 64, detail) in
  let l1 = wr64(st, 56, 1) in
  (c1 >= 0) ? l1 : l1;

// --- Memory layout inside single mmap (4,600,000 B) ---
// 0..32767       : dent_root (32768)
// 32768..65535   : dent_sub  (32768)
// 65536..98303   : dent_bin  (32768)
// 98304..98463   : stbuf     (160)
// 98464..99487   : subdir    (1024)
// 99488..100511  : child     (1024)
// 100512..101535 : sums_path (1024)
// 101536..102559 : target    (1024)
// 102560..103583 : bin_dir   (1024)
// 103584..103839 : scr       (256)
// 103840..104095 : scr2      (256)
// 104096..104127 : lit_sums  ("SHA256SUMS\0")
// 104128..104159 : lit_bin   ("bin\0")
// 104160..104415 : ctx (0=mem, 8=root, 16=root_len, 24=dirs_ok, 32=sums_ok, 40=elfs_ok, 48=err_code, 56=err_msg, 64=err_det)
// 104416..104671 : rst (root getdents loop)
// 104672..104927 : rest (root entry loop)
// 104928..105183 : hst (hygiene getdents loop)
// 105184..105439 : hest (hygiene entry loop)
// 105440..105695 : hst_b (bin hygiene getdents loop)
// 105696..105951 : hest_b (bin hygiene entry loop)
// 105952..106207 : rdst (read_all loop)
// 106208..106463 : lst (sums line loop)
// 106496..110591 : sha (4096)
// 110592..241663 : sums_buf (131072)
// 241664..4435967: file_buf (4194304)

effect(openat, read, close)
fn sums_line_step(lst:int, iter_i:int) -> int =
  let ctx = rd64(lst, 0) in
  (rd64(lst, 56) != 0 || rd64(ctx, 48) != 0) ? lst :
  let mem = rd64(ctx, 0) in
  let sums_buf = mem + 110592 in
  let file_buf = mem + 241664 in
  let sums_p = mem + 100512 in
  let subdir = mem + 98464 in
  let target = mem + 101536 in
  let bin_dir = mem + 102560 in
  let stbuf = mem + 98304 in
  let scr = mem + 103584 in
  let scr2 = mem + 103840 in
  let rdst = mem + 105952 in
  let sha = mem + 106496 in
  let slen = rd64(lst, 32) in
  let off0 = rd64(lst, 40) in
  let sub_len = rd64(lst, 16) in
  let s1 = iterate(skip_eol_step, slen - off0, wr64(wr64(wr64(wr64(scr, 0, sums_buf), 8, off0), 16, slen), 24, 0)) in
  let lstart = rd64(s1, 8) in
  (lstart >= slen) ? wr64(lst, 56, 1) :
  let s2 = iterate(find_eol_step, slen - lstart, wr64(wr64(wr64(wr64(scr, 0, sums_buf), 8, lstart), 16, slen), 24, 0)) in
  let lend = rd64(s2, 8) in
  let lst1 = wr64(lst, 40, (lend < slen) ? (lend + 1) : lend) in
  (lend - lstart < 66) ? set_err(ctx, lst1, 9, 14, sums_p) :
  (rd64(iterate(check_hex64_step, 64, wr64(wr64(wr64(scr, 0, sums_buf), 8, lstart), 16, 1)), 16) == 0) ? set_err(ctx, lst1, 9, 15, sums_p) :
  (ub(sums_buf, lstart + 64) != 32) ? set_err(ctx, lst1, 9, 16, sums_p) :
  let p0 = lstart + 65 in
  let c0 = ub(sums_buf, p0) in
  let pstart = (p0 < lend && (c0 == 32 || c0 == 42)) ? (p0 + 1) : p0 in
  (pstart >= lend) ? set_err(ctx, lst1, 9, 17, sums_p) :
  let z = wr_b(sums_buf, lend, 0) in
  let rel = sums_buf + pstart in
  let rlen = lend - pstart in
  (z >= 0 && (ub(rel, 0) == 47 || has_dotdot(rel, rlen, scr2) == 1)) ? set_err(ctx, lst1, 9, 18, rel) :
  (join_slash(target, 1024, subdir, sub_len, rel, rlen, scr) < 0) ? set_err(ctx, lst1, 8, 8, rel) :
  let flen0 = read_all_nofollow(target, file_buf, 4194304, stbuf, rdst) in
  let flen = (flen0 == (0 - 7) && has_slash(rel, rlen, scr2) == 0 &&
              join_slash(bin_dir, 1024, subdir, sub_len, mem + 104128, 3, scr) >= 0 &&
              join_slash(target, 1024, bin_dir, sub_len + 4, rel, rlen, scr) >= 0) ?
             read_all_nofollow(target, file_buf, 4194304, stbuf, rdst) : flen0 in
  (flen < 0) ? set_err(ctx, lst1, 0 - flen, 19, target) :
  let sh1 = sha256_hex(sha, file_buf, flen) in
  (rd64(iterate(cmp_hex64_step, 64, wr64(wr64(wr64(wr64(scr, 0, sh1 + 640), 8, sums_buf), 16, lstart), 24, 1)), 24) == 0) ? set_err(ctx, lst1, 9, 20, target) :
  let c1 = wr64(ctx, 32, rd64(ctx, 32) + 1) in
  let lst2 = wr64(lst1, 48, rd64(lst1, 48) + 1) in
  (ends_with_elf(rel, rlen) == 1) ?
  (
    (verify_zero_libc_elf64(file_buf, flen, scr) == 0) ? set_err(c1, lst2, 10, 21, target) :
    let c2 = wr64(c1, 40, rd64(c1, 40) + 1) in (c2 >= 0) ? lst2 : lst2
  ) : ((c1 >= 0) ? lst2 : lst2);

// Hygiene scanner for bin/ (allow_bin_recurse = 0)
effect(openat, getdents64, close)
fn bin_entry_step(hest:int, iter_i:int) -> int =
  let ctx = rd64(hest, 0) in
  let pos = rd64(hest, 8) in let nread = rd64(hest, 16) in
  (pos >= nread || rd64(ctx, 48) != 0) ? hest :
  let mem = rd64(ctx, 0) in
  let dbuf = mem + 65536 in
  let reclen = rd16(dbuf, pos + 16) in let dtype = ub(dbuf, pos + 18) in
  let name = dbuf + pos + 19 in
  let h1 = wr64(hest, 8, pos + reclen) in
  (is_dot(name) == 1 || is_dotdot(name) == 1) ? h1 :
  (dtype == 10) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 4), 64, name) in (c >= 0) ? h1 : h1) :
  let scr = mem + 103584 in let scr2 = mem + 103840 in
  let child = mem + 99488 in let stbuf = mem + 98304 in
  let nlen = cstr_len(name, scr, 256) in
  (join_slash(child, 1024, rd64(h1, 24), rd64(h1, 32), name, nlen, scr) < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 8), 56, 8), 64, name) in (c >= 0) ? h1 : h1) :
  (fx_lstat(child, stbuf) < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 7), 56, 9), 64, child) in (c >= 0) ? h1 : h1) :
  ((rd32(stbuf, 24) & 61440) == 40960) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 4), 64, child) in (c >= 0) ? h1 : h1) :
  (is_forbidden(name, nlen, scr2) == 1) ? (let c = wr64(wr64(wr64(ctx, 48, 5), 56, 10), 64, child) in (c >= 0) ? h1 : h1) : h1;

effect(openat, getdents64, close)
fn bin_dent_step(hst:int, iter_i:int) -> int =
  let ctx = rd64(hst, 0) in
  (rd64(hst, 8) != 0 || rd64(ctx, 48) != 0) ? hst :
  let mem = rd64(ctx, 0) in
  let nread = fx_getdents64(rd64(hst, 16), mem + 65536, 32768) in
  (nread < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 3), 56, 12), 64, rd64(hst, 24)) in (c >= 0) ? wr64(hst, 8, 1) : wr64(hst, 8, 1)) :
  (nread == 0) ? wr64(hst, 8, 1) :
  let e0 = wr64(wr64(wr64(wr64(wr64(mem + 105696, 0, ctx), 8, 0), 16, nread), 24, rd64(hst, 24)), 32, rd64(hst, 32)) in
  (rd64(iterate(bin_entry_step, 1024, e0), 8) >= 0) ? hst : hst;

effect(openat, getdents64, close)
fn scan_bin_hygiene(ctx:int, bin_p:int, bin_len:int) -> int =
  let fd = fx_open_dir(bin_p) in
  (fd < 0) ? wr64(wr64(wr64(ctx, 48, 3), 56, 11), 64, bin_p) :
  let h0 = wr64(wr64(wr64(wr64(wr64(rd64(ctx, 0) + 105440, 0, ctx), 8, 0), 16, fd), 24, bin_p), 32, bin_len) in
  let h1 = iterate(bin_dent_step, 128, h0) in
  let cl = (rd64(h1, 8) >= 0) ? fx_close(fd) : 0 in
  (cl >= 0) ? ctx : ctx;

// Hygiene scanner for subdir (allow_bin_recurse = 1)
effect(openat, getdents64, close)
fn sub_entry_step(hest:int, iter_i:int) -> int =
  let ctx = rd64(hest, 0) in
  let pos = rd64(hest, 8) in let nread = rd64(hest, 16) in
  (pos >= nread || rd64(ctx, 48) != 0) ? hest :
  let mem = rd64(ctx, 0) in
  let dbuf = mem + 32768 in
  let reclen = rd16(dbuf, pos + 16) in let dtype = ub(dbuf, pos + 18) in
  let name = dbuf + pos + 19 in
  let h1 = wr64(hest, 8, pos + reclen) in
  (is_dot(name) == 1 || is_dotdot(name) == 1) ? h1 :
  (dtype == 10) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 4), 64, name) in (c >= 0) ? h1 : h1) :
  let scr = mem + 103584 in let scr2 = mem + 103840 in
  let child = mem + 99488 in let stbuf = mem + 98304 in
  let nlen = cstr_len(name, scr, 256) in
  let clen = join_slash(child, 1024, rd64(h1, 24), rd64(h1, 32), name, nlen, scr) in
  (clen < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 8), 56, 8), 64, name) in (c >= 0) ? h1 : h1) :
  (fx_lstat(child, stbuf) < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 7), 56, 9), 64, child) in (c >= 0) ? h1 : h1) :
  let fmt = rd32(stbuf, 24) & 61440 in
  (fmt == 40960) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 4), 64, child) in (c >= 0) ? h1 : h1) :
  (is_forbidden(name, nlen, scr2) == 1) ? (let c = wr64(wr64(wr64(ctx, 48, 5), 56, 10), 64, child) in (c >= 0) ? h1 : h1) :
  (fmt == 16384 && eq_bin(name, nlen) == 1) ?
    let bp = copy_bytes(mem + 102560, 0, child, clen, scr) in
    let bp2 = wr_b(bp, clen, 0) in
    let c1 = (bp2 >= 0) ? scan_bin_hygiene(ctx, mem + 102560, clen) : ctx in
    (c1 >= 0) ? h1 : h1
  : h1;

effect(openat, getdents64, close)
fn sub_dent_step(hst:int, iter_i:int) -> int =
  let ctx = rd64(hst, 0) in
  (rd64(hst, 8) != 0 || rd64(ctx, 48) != 0) ? hst :
  let mem = rd64(ctx, 0) in
  let nread = fx_getdents64(rd64(hst, 16), mem + 32768, 32768) in
  (nread < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 3), 56, 12), 64, rd64(hst, 24)) in (c >= 0) ? wr64(hst, 8, 1) : wr64(hst, 8, 1)) :
  (nread == 0) ? wr64(hst, 8, 1) :
  let e0 = wr64(wr64(wr64(wr64(wr64(mem + 105184, 0, ctx), 8, 0), 16, nread), 24, rd64(hst, 24)), 32, rd64(hst, 32)) in
  (rd64(iterate(sub_entry_step, 1024, e0), 8) >= 0) ? hst : hst;

effect(openat, getdents64, close)
fn scan_sub_hygiene(ctx:int, sub_p:int, sub_len:int) -> int =
  let fd = fx_open_dir(sub_p) in
  (fd < 0) ? wr64(wr64(wr64(ctx, 48, 3), 56, 11), 64, sub_p) :
  let h0 = wr64(wr64(wr64(wr64(wr64(rd64(ctx, 0) + 104928, 0, ctx), 8, 0), 16, fd), 24, sub_p), 32, sub_len) in
  let h1 = iterate(sub_dent_step, 128, h0) in
  let cl = (rd64(h1, 8) >= 0) ? fx_close(fd) : 0 in
  (cl >= 0) ? ctx : ctx;

// Root directory entry step
effect(openat, read, getdents64, close)
fn root_entry_step(rest:int, iter_i:int) -> int =
  let ctx = rd64(rest, 0) in
  let pos = rd64(rest, 8) in let nread = rd64(rest, 16) in
  (pos >= nread || rd64(ctx, 48) != 0) ? rest :
  let mem = rd64(ctx, 0) in
  let reclen = rd16(mem, pos + 16) in let dtype = ub(mem, pos + 18) in
  let name = mem + pos + 19 in
  let r1 = wr64(rest, 8, pos + reclen) in
  (is_dot(name) == 1 || is_dotdot(name) == 1) ? r1 :
  (dtype == 10) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 4), 64, name) in (c >= 0) ? r1 : r1) :
  let scr = mem + 103584 in let scr2 = mem + 103840 in
  let subdir = mem + 98464 in let stbuf = mem + 98304 in
  let sums_p = mem + 100512 in let sums_buf = mem + 110592 in
  let nlen = cstr_len(name, scr, 256) in
  let slen_p = join_slash(subdir, 1024, rd64(ctx, 8), rd64(ctx, 16), name, nlen, scr) in
  (slen_p < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 8), 56, 8), 64, name) in (c >= 0) ? r1 : r1) :
  (fx_lstat(subdir, stbuf) < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 7), 56, 9), 64, subdir) in (c >= 0) ? r1 : r1) :
  let fmt = rd32(stbuf, 24) & 61440 in
  (fmt == 40960) ? (let c = wr64(wr64(wr64(ctx, 48, 4), 56, 4), 64, subdir) in (c >= 0) ? r1 : r1) :
  (is_forbidden(name, nlen, scr2) == 1) ? (let c = wr64(wr64(wr64(ctx, 48, 5), 56, 10), 64, subdir) in (c >= 0) ? r1 : r1) :
  (fmt != 16384 || eq_gate(name, nlen) == 1) ? r1 :
  let c_h = scan_sub_hygiene(ctx, subdir, slen_p) in
  (rd64(c_h, 48) != 0) ? r1 :
  (join_slash(sums_p, 1024, subdir, slen_p, mem + 104096, 10, scr) < 0) ? (let c = wr64(wr64(wr64(c_h, 48, 8), 56, 8), 64, subdir) in (c >= 0) ? r1 : r1) :
  let sret = read_all_nofollow(sums_p, sums_buf, 131071, stbuf, mem + 105952) in
  (sret < 0) ? (let c = wr64(wr64(wr64(c_h, 48, ((0 - sret) == 4) ? 4 : 6), 56, 13), 64, sums_p) in (c >= 0) ? r1 : r1) :
  let z = wr_b(sums_buf, sret, 0) in
  let l0 = (z >= 0) ? wr64(wr64(wr64(wr64(wr64(wr64(wr64(mem + 106208, 0, c_h), 16, slen_p), 32, sret), 40, 0), 48, 0), 56, 0), 8, 0) : mem + 106208 in
  let l1 = iterate(sums_line_step, 2048, l0) in
  let c_out = rd64(l1, 0) in
  (rd64(c_out, 48) != 0) ? r1 :
  (rd64(l1, 48) == 0) ? (let c = wr64(wr64(wr64(c_out, 48, 6), 56, 22), 64, sums_p) in (c >= 0) ? r1 : r1) :
  (let c = wr64(c_out, 24, rd64(c_out, 24) + 1) in (c >= 0) ? r1 : r1);

effect(openat, read, getdents64, close)
fn root_dent_step(rst:int, iter_i:int) -> int =
  let ctx = rd64(rst, 0) in
  (rd64(rst, 8) != 0 || rd64(ctx, 48) != 0) ? rst :
  let mem = rd64(ctx, 0) in
  let nread = fx_getdents64(rd64(rst, 16), mem, 32768) in
  (nread < 0) ? (let c = wr64(wr64(wr64(ctx, 48, 3), 56, 7), 64, rd64(ctx, 8)) in (c >= 0) ? wr64(rst, 8, 1) : wr64(rst, 8, 1)) :
  (nread == 0) ? wr64(rst, 8, 1) :
  let e0 = wr64(wr64(wr64(mem + 104672, 0, ctx), 8, 0), 16, nread) in
  (rd64(iterate(root_entry_step, 1024, e0), 8) >= 0) ? rst : rst;

effect(write)
fn emit_pass(c:int, scr:int) -> int =
  let w0 = sys_write(1, "SUBSYSTEMS_MASTER_GATE=PASS dirs=", 33) in
  let w1 = (w0 >= 0) ? emit_u64(1, rd64(c, 24), scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write(1, " sums_ok=", 9) : 0 in
  let w3 = (w2 >= 0) ? emit_u64(1, rd64(c, 32), scr) : 0 in
  let w4 = (w3 >= 0) ? sys_write(1, " elfs_ok=", 9) : 0 in
  let w5 = (w4 >= 0) ? emit_u64(1, rd64(c, 40), scr) : 0 in
  let w6 = (w5 >= 0) ? sys_write(1, " js=0 bak=0 zero_libc=PASS", 26) : 0 in
  let w7 = (w6 >= 0) ? sys_write_byte(1, 10) : 0 in
  (w7 >= 0) ? 0 : 0;

effect(openat, read, getdents64, write, close, mmap, exit_group)
fn run_gate(root:int) -> int =
  let mem = buf_alloc(4600000) in
  let scr = mem + 103584 in
  let stbuf = mem + 98304 in
  let ls1 = write_sha256sums_name(mem + 104096) in
  let ls2 = write_bin_name(mem + 104128) in
  (ls1 < 0 || ls2 < 0) ? fail_exit(1) :
  (fx_lstat(root, stbuf) < 0) ? fail_msg(3, 3, root, scr) :
  let rm = rd32(stbuf, 24) & 61440 in
  (rm == 40960) ? fail_msg(4, 4, root, scr) :
  (rm != 16384) ? fail_msg(3, 5, root, scr) :
  let rfd = fx_open_dir(root) in
  (rfd < 0) ? fail_msg(3, 6, root, scr) :
  let rlen = cstr_len(root, scr, 1024) in
  let ctx = mem + 104160 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, mem), 8, root), 16, rlen), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0) in
  let rst0 = wr64(wr64(wr64(mem + 104416, 0, c0), 8, 0), 16, rfd) in
  let rst1 = iterate(root_dent_step, 128, rst0) in
  let c1 = rd64(rst1, 0) in
  let cl = fx_close(rfd) in
  (cl >= 0 && rd64(c1, 48) != 0) ? fail_msg(rd64(c1, 48), rd64(c1, 56), rd64(c1, 64), scr) :
  (rd64(c1, 24) == 0 || rd64(c1, 40) == 0) ? fail_msg(6, 23, root, scr) :
  emit_pass(c1, scr);

effect(write, exit_group)
fn fail_argc() -> int =
  let w = sys_write(2, "FAIL ERR_ARGC: usage: subsystems_master_gate.elf <subsystems_dir>", 65) + sys_write_byte(2, 10) in
  (w >= 0) ? fail_exit(2) : fail_exit(2);

effect(write, exit_group)
fn fail_empty() -> int =
  let w = sys_write(2, "FAIL ERR_EMPTY_ARG: empty path", 30) + sys_write_byte(2, 10) in
  (w >= 0) ? fail_exit(2) : fail_exit(2);

effect(openat, read, getdents64, write, close, mmap, exit_group)
fn main() -> int =
  let ac = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (ac != 2) ? fail_argc() :
  (a1 == 0 || ub(a1, 0) == 0) ? fail_empty() :
  sys_exit(run_gate(a1));
