// Pure-GS zero-libc replacement for integration/verify-py-closure/gs_integration_verify_core.c (B31)
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(proc) fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(proc) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc) fn fx_fork() -> int = sys_fork();
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc) fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(clock_gettime) fn fx_clock_mono(ts:int) -> int = sys_clock_gettime(1, ts);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z =
    buf_set_byte(b, off, v & 255) +
    buf_set_byte(b, off + 1, (v >> 8) & 255) +
    buf_set_byte(b, off + 2, (v >> 16) & 255) +
    buf_set_byte(b, off + 3, (v >> 24) & 255) +
    buf_set_byte(b, off + 4, (v >> 32) & 255) +
    buf_set_byte(b, off + 5, (v >> 40) & 255) +
    buf_set_byte(b, off + 6, (v >> 48) & 255) +
    buf_set_byte(b, off + 7, (v >> 56) & 255) in
  z != 999999999 ? b : b;

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 607744) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  wr64(b, 607232 + i * 8, w & 4294967295);

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 607232 + (i - 15) * 8) in
  let w2 = rd64(b, 607232 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 607232 + (i - 16) * 8) + s0 + rd64(b, 607232 + (i - 7) * 8) + s1) & 4294967295 in
  wr64(b, 607232 + i * 8, w);

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  wr64(b, 607168 + i * 8, rd64(b, 607104 + i * 8));

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 607168) in let bb = rd64(b, 607168 + 8) in let c = rd64(b, 607168 + 16) in let d = rd64(b, 607168 + 24) in
  let e = rd64(b, 607168 + 32) in let f = rd64(b, 607168 + 40) in let g = rd64(b, 607168 + 48) in let h = rd64(b, 607168 + 56) in
  let s1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + s1 + ch + sha256_k(i) + rd64(b, 607232 + i * 8)) & 4294967295 in
  let s0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (s0 + maj) & 4294967295 in
  let z0 = wr64(b, 607168 + 56, g) in
  let z1 = wr64(z0, 607168 + 48, f) in
  let z2 = wr64(z1, 607168 + 40, e) in
  let z3 = wr64(z2, 607168 + 32, (d + t1) & 4294967295) in
  let z4 = wr64(z3, 607168 + 24, c) in
  let z5 = wr64(z4, 607168 + 16, bb) in
  let z6 = wr64(z5, 607168 + 8, a) in
  wr64(z6, 607168, (t1 + t2) & 4294967295);

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr64(b, 607104 + i * 8, (rd64(b, 607104 + i * 8) + rd64(b, 607168 + i * 8)) & 4294967295);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 607744, blk_off) in
  let b1 = iterate(sha_load_w, 16, z0) in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn step_sha_blk(b:int, bi:int) -> int =
  sha_compress(b, rd64(b, 607888) + bi * 64);

effect(mmap)
fn step_sha_zero_pad(b:int, i:int) -> int =
  let z = buf_set_byte(b, 524288 + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn step_sha_copy_tail(b:int, i:int) -> int =
  let base = rd64(b, 607888) in
  let full = (rd64(b, 607896) / 64) * 64 in
  let c = buf_byte(b, base + full + i) in
  let z = buf_set_byte(b, 524288 + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn step_sha_hex(b:int, i:int) -> int =
  let hval = rd64(b, 607104 + i * 8) in
  let z0 = buf_set_byte(b, 606864 + i * 8, hex_ch((hval >> 28) & 15)) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 1, hex_ch((hval >> 24) & 15)) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 2, hex_ch((hval >> 20) & 15)) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 3, hex_ch((hval >> 16) & 15)) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 4, hex_ch((hval >> 12) & 15)) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 5, hex_ch((hval >> 8) & 15)) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 6, hex_ch((hval >> 4) & 15)) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, 606864 + i * 8 + 7, hex_ch(hval & 15)) : 0 in
  z7 != 999999999 ? b : b;

effect(mmap)
fn sha256_to_gothex(b:int, off:int, ln:int) -> int =
  let h0 = wr64(b, 607104, 1779033703) in
  let h1 = wr64(h0, 607104 + 8, 3144134277) in
  let h2 = wr64(h1, 607104 + 16, 1013904242) in
  let h3 = wr64(h2, 607104 + 24, 2773480762) in
  let h4 = wr64(h3, 607104 + 32, 1359893119) in
  let h5 = wr64(h4, 607104 + 40, 2600822924) in
  let h6 = wr64(h5, 607104 + 48, 528734635) in
  let h7 = wr64(h6, 607104 + 56, 1541459225) in
  let s0 = wr64(h7, 607888, off) in
  let s1 = wr64(s0, 607896, ln) in
  let nblk = ln / 64 in
  let b1 = iterate(step_sha_blk, nblk, s1) in
  let rem = ln - nblk * 64 in
  let pad_len = rem < 56 ? 64 : 128 in
  let b2 = iterate(step_sha_zero_pad, pad_len, b1) in
  let b3 = iterate(step_sha_copy_tail, rem, b2) in
  let zp = buf_set_byte(b3, 524288 + rem, 128) in
  let bits = ln * 8 in
  let lo = pad_len - 8 in
  let b4 = zp != 999999999 ? b3 : b3 in
  let w0 = buf_set_byte(b4, 524288 + lo, (bits >> 56) & 255) in
  let w1 = w0 != 999999999 ? buf_set_byte(b4, 524288 + lo + 1, (bits >> 48) & 255) : 0 in
  let w2 = w1 != 999999999 ? buf_set_byte(b4, 524288 + lo + 2, (bits >> 40) & 255) : 0 in
  let w3 = w2 != 999999999 ? buf_set_byte(b4, 524288 + lo + 3, (bits >> 32) & 255) : 0 in
  let w4 = w3 != 999999999 ? buf_set_byte(b4, 524288 + lo + 4, (bits >> 24) & 255) : 0 in
  let w5 = w4 != 999999999 ? buf_set_byte(b4, 524288 + lo + 5, (bits >> 16) & 255) : 0 in
  let w6 = w5 != 999999999 ? buf_set_byte(b4, 524288 + lo + 6, (bits >> 8) & 255) : 0 in
  let w7 = w6 != 999999999 ? buf_set_byte(b4, 524288 + lo + 7, bits & 255) : 0 in
  let b5 = w7 != 999999999 ? sha_compress(b4, 524288) : b4 in
  let b6 = pad_len == 128 ? sha_compress(b5, 524288 + 64) : b5 in
  iterate(step_sha_hex, 8, b6);

// ct_eq on 64 bytes
effect(mmap)
fn step_ct_eq(b:int, i:int) -> int =
  let diff = buf_byte(b, rd64(b, 607808) + i) ^ buf_byte(b, rd64(b, 607816) + i) in
  wr64(b, 607800, rd64(b, 607800) | diff);

effect(mmap)
fn ct_eq_64(b:int, a:int, c:int) -> int =
  let z0 = wr64(b, 607808, a) in
  let z1 = wr64(z0, 607816, c) in
  let z2 = wr64(z1, 607800, 0) in
  let z3 = iterate(step_ct_eq, 64, z2) in
  rd64(z3, 607800) == 0 ? 1 : 0;

// Basic byte/string ops
effect(mmap)
fn step_zero(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 607760) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn zero_mem(b:int, dst:int, n:int) -> int =
  iterate(step_zero, n, wr64(b, 607760, dst));

effect(mmap)
fn step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 607768) + i) in
  let z = buf_set_byte(b, rd64(b, 607760) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  iterate(step_copy, n, wr64(wr64(b, 607760, dst), 607768, src));

effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  rd64(b, 607792) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 607784), i) in
    let z = buf_set_byte(b, rd64(b, 607760) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 607792, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let z0 = wr64(wr64(wr64(b, 607784, idx), 607760, dst), 607792, 0) in
  let z1 = iterate(step_load_argv, cap - 1, z0) in
  let z2 = buf_set_byte(z1, dst + cap - 1, 0) in
  z2 != 999999999 ? z1 : z1;

effect(mmap)
fn step_st_len(b:int, i:int) -> int =
  rd64(b, 607792) != 0 ? b : (
    buf_byte(b, rd64(b, 607768) + i) == 0 ? wr64(b, 607792, 1) : wr64(b, 607800, i + 1)
  );

effect(mmap)
fn st_len(b:int, off:int) -> int =
  let z0 = wr64(wr64(wr64(b, 607768, off), 607792, 0), 607800, 0) in
  let z1 = iterate(step_st_len, 1024, z0) in
  rd64(z1, 607800);

effect(mmap)
fn step_st_eq(b:int, i:int) -> int =
  rd64(b, 607792) != 0 ? b : (
    let ba = buf_byte(b, rd64(b, 607808) + i) in
    let bc = buf_byte(b, rd64(b, 607816) + i) in
    ba != bc ? wr64(wr64(b, 607800, 0), 607792, 1) : (
      ba == 0 ? wr64(b, 607792, 1) : b
    )
  );

effect(mmap)
fn st_eq(b:int, a:int, c:int) -> int =
  let z0 = wr64(wr64(wr64(wr64(b, 607808, a), 607816, c), 607792, 0), 607800, 1) in
  let z1 = iterate(step_st_eq, 1024, z0) in
  rd64(z1, 607800);

effect(mmap)
fn step_st_starts(b:int, i:int) -> int =
  rd64(b, 607792) != 0 ? b : (
    let bp = buf_byte(b, rd64(b, 607816) + i) in
    bp == 0 ? wr64(b, 607792, 1) : (
      buf_byte(b, rd64(b, 607808) + i) != bp ? wr64(wr64(b, 607800, 0), 607792, 1) : b
    )
  );

effect(mmap)
fn st_starts(b:int, s:int, pfx:int) -> int =
  let z0 = wr64(wr64(wr64(wr64(b, 607808, s), 607816, pfx), 607792, 0), 607800, 1) in
  let z1 = iterate(step_st_starts, 1024, z0) in
  rd64(z1, 607800);

effect(mmap)
fn ends_with(b:int, s:int, suf:int) -> int =
  let ls = st_len(b, s) in
  let lf = st_len(b, suf) in
  ls < lf ? 0 : st_eq(b, s + (ls - lf), suf);

// find_sub
effect(mmap)
fn step_fsub_in(b:int, j:int) -> int =
  rd64(b, 608048) == 0 ? b : (
    buf_byte(b, rd64(b, 608016) + rd64(b, 608056) + j) != buf_byte(b, rd64(b, 608024) + j) ? wr64(b, 608048, 0) : b
  );

effect(mmap)
fn step_fsub_out(b:int, i:int) -> int =
  rd64(b, 608040) != 0 ? b : (
    let z0 = wr64(wr64(b, 608056, i), 608048, 1) in
    let z1 = iterate(step_fsub_in, rd64(b, 608032), z0) in
    rd64(z1, 608048) == 1 ? wr64(z1, 608040, 1) : z1
  );

effect(mmap)
fn contains_str(b:int, hay:int, hlen:int, need:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    hlen < nlen ? 0 : (
      let z0 = wr64(wr64(wr64(wr64(b, 608016, hay), 608024, need), 608032, nlen), 608040, 0) in
      let z1 = iterate(step_fsub_out, hlen - nlen + 1, z0) in
      rd64(z1, 608040)
    )
  );

// write helpers
effect(write)
fn put_s(b:int, off:int, n:int) -> int =
  let w = fx_write(1, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(write)
fn put_e(b:int, off:int, n:int) -> int =
  let w = fx_write(2, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(mmap, write)
fn put_cstr(b:int, off:int) -> int = put_s(b, off, st_len(b, off));

effect(mmap, write)
fn put_ecstr(b:int, off:int) -> int = put_e(b, off, st_len(b, off));

effect(mmap, write)
fn fail_msg(b:int, code_off:int, det_off:int, rc:int) -> int =
  let p0 = put_e(b, 610206, 4) in
  let p1 = p0 != 999999999 ? put_ecstr(b, code_off) : 1 in
  let p2 = (p1 != 999999999 && buf_byte(b, det_off) != 0) ? (put_e(b, 610202, 1) + put_ecstr(b, det_off)) : 0 in
  let p3 = p2 != 999999999 ? put_e(b, 610200, 1) : 1 in
  p3 != 999999999 ? rc : rc;

effect(mmap)
fn step_digits(b:int, k:int) -> int =
  let x = rd64(b, 608080) in
  x <= 0 ? b : (
    let ln = rd64(b, 608088) in
    let z = buf_set_byte(b, 606960 + ln, 48 + (x % 10)) in
    let z1 = wr64(wr64(b, 608080, x / 10), 608088, ln + 1) in
    z != 999999999 ? z1 : z1
  );

effect(mmap)
fn step_rev_digits(b:int, j:int) -> int =
  let ln = rd64(b, 608088) in
  let c = buf_byte(b, 606960 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 606960 + 32 + j, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 606960, 48) in
    z != 999999999 ? put_s(b, 606960, 1) : 1
  ) : (
    let z0 = iterate(step_digits, 24, wr64(wr64(b, 608080, v), 608088, 0)) in
    let ln = rd64(z0, 608088) in
    let z1 = iterate(step_rev_digits, ln, z0) in
    put_s(z1, 606960 + 32, ln)
  );

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

fn to_lower_hex(c:int) -> int = (c >= 65 && c <= 70) ? (c + 32) : c;

// reject_rel_path_mode
effect(mmap)
fn step_rp(b:int, i:int) -> int =
  rd64(b, 608072) != 0 ? b : (
    let s = rd64(b, 607768) in
    let c = buf_byte(b, s + i) in
    c == 0 ? (
      let slen = i - rd64(b, 608064) in
      let bad = (slen == 2 && buf_byte(b, s + rd64(b, 608064)) == 46 && buf_byte(b, s + rd64(b, 608064) + 1) == 46) ? 1 : 0 in
      wr64(b, 608072, bad == 1 ? 1 : 2)
    ) : (
      c < 32 ? wr64(b, 608072, 1) : (
        c == 47 ? (
          let seg = rd64(b, 608064) in
          let slen = i - seg in
          (slen == 2 && buf_byte(b, s + seg) == 46 && buf_byte(b, s + seg + 1) == 46) ? wr64(b, 608072, 1) : wr64(b, 608064, i + 1)
        ) : b
      )
    )
  );

effect(mmap)
fn reject_rel_path_mode(b:int, rel_off:int, allow_gc:int) -> int =
  (buf_byte(b, rel_off) == 0 || buf_byte(b, rel_off) == 47) ? 1 : (
    let scan = (allow_gc == 1 && (st_starts(b, rel_off, 610022) == 1 || st_starts(b, rel_off, 610045) == 1 || st_starts(b, rel_off, 610068) == 1)) ? (rel_off + 22) : rel_off in
    (buf_byte(b, scan) == 0 || buf_byte(b, scan) == 47) ? 1 : (
      let z0 = wr64(wr64(wr64(b, 607768, scan), 608064, 0), 608072, 0) in
      let z1 = iterate(step_rp, 1024, z0) in
      rd64(z1, 608072) == 1 ? 1 : 0
    )
  );

// join_path (strips trailing slashes from a if la > 1)
effect(mmap)
fn step_trim_slash(b:int, k:int) -> int =
  let la = rd64(b, 607776) in
  (la > 1 && buf_byte(b, rd64(b, 607808) + la - 1) == 47) ? wr64(b, 607776, la - 1) : b;

effect(mmap)
fn join_path(b:int, dst:int, a:int, c:int) -> int =
  let la0 = st_len(b, a) in
  let z0 = iterate(step_trim_slash, la0, wr64(wr64(b, 607808, a), 607776, la0)) in
  let la = rd64(z0, 607776) in
  let lb = st_len(z0, c) in
  (la + 1 + lb + 1 > 1024) ? (0 - 1) : (
    let b1 = copy_mem(z0, dst, a, la) in
    let zs = buf_set_byte(b1, dst + la, 47) in
    let b2 = zs != 999999999 ? copy_mem(b1, dst + la + 1, c, lb) : b1 in
    let zt = buf_set_byte(b2, dst + la + 1 + lb, 0) in
    zt != 999999999 ? 0 : (0 - 1)
  );

// read_reg_nofollow
effect(mmap, read)
fn step_read_exact(b:int, k:int) -> int =
  rd64(b, 607856) != 0 ? b : (
    let tot = rd64(b, 607848) in
    let sz = rd64(b, 607840) in
    tot >= sz ? b : (
      let n = fx_read(rd64(b, 607824), b + rd64(b, 607832) + tot, sz - tot) in
      n <= 0 ? wr64(b, 607856, 0 - 14) : wr64(b, 607848, tot + n)
    )
  );

effect(mmap, openat, fstat, read, close)
fn read_reg_nofollow(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = fx_open_nf(b + path_off) in
  fd < 0 ? (0 - 10) : (
    let z0 = zero_mem(b, 606464, 144) in
    let fs = fx_fstat(fd, z0 + 606464) in
    fs < 0 ? (let cl = fs != 999999999 ? fx_close(fd) : 0 in cl != 999999999 ? (0 - 11) : (0 - 11)) : (
      let mode = rd32(z0, 606464 + 24) in
      (mode & 61440) != 32768 ? (let cl = fx_close(fd) in cl != 999999999 ? (0 - 12) : (0 - 12)) : (
        let sz = rd64(z0, 606464 + 48) in
        sz > cap ? (let cl = fx_close(fd) in cl != 999999999 ? (0 - 13) : (0 - 13)) : (
          let r0 = wr64(wr64(wr64(wr64(wr64(z0, 607824, fd), 607832, dst), 607840, sz), 607848, 0), 607856, 0) in
          let r1 = iterate(step_read_exact, 2048, r0) in
          let err = rd64(r1, 607856) in
          let cl = (err + rd64(r1, 607848)) != 999999999 ? fx_close(fd) : 0 in
          cl != 999999999 ? (err != 0 ? err : rd64(r1, 607848)) : (0 - 14)
        )
      )
    )
  );

// verify_elf64_zero_libc_buf
effect(mmap)
fn step_check_phdr(b:int, i:int) -> int =
  rd64(b, 607880) != 0 ? b : (
    let p_type = rd32(b, rd64(b, 607864) + i * rd64(b, 607872)) in
    (p_type == 2 || p_type == 3) ? wr64(b, 607880, 0 - 17) : b
  );

effect(mmap)
fn verify_elf64_zero_libc_buf(b:int, buf:int, ln:int) -> int =
  (ln < 64 || buf_byte(b, buf) != 127 || buf_byte(b, buf + 1) != 69 || buf_byte(b, buf + 2) != 76 || buf_byte(b, buf + 3) != 70 || buf_byte(b, buf + 4) != 2) ? (0 - 15) : (
    let e_phoff = rd64(b, buf + 32) in
    let e_phent = rd16(b, buf + 54) in
    let e_phnum = rd16(b, buf + 56) in
    let end = e_phoff + e_phent * e_phnum in
    (e_phent < 56 || e_phnum == 0 || end < e_phoff || end > ln) ? (0 - 16) : (
      let z0 = wr64(wr64(wr64(b, 607864, buf + e_phoff), 607872, e_phent), 607880, 0) in
      let z1 = iterate(step_check_phdr, e_phnum, z0) in
      rd64(z1, 607880)
    )
  );

// verify_dir_manifest helpers
effect(mmap)
fn step_copy_hex64(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 607768) + i) in
  is_hex(c) == 0 ? wr64(b, 607792, 1) : (
    let z = buf_set_byte(b, 606800 + i, to_lower_hex(c)) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn step_find_nl(b:int, k:int) -> int =
  let p = rd64(b, 607904) in
  (p < rd64(b, 607912) && buf_byte(b, 524544 + p) != 10) ? wr64(b, 607904, p + 1) : b;

effect(mmap)
fn step_skip_ws_ls(b:int, k:int) -> int =
  let p = rd64(b, 607808) in
  let e = rd64(b, 607816) in
  let c = p < e ? buf_byte(b, 524544 + p) : 0 in
  (p < e && (c == 32 || c == 9)) ? wr64(b, 607808, p + 1) : b;

effect(mmap, openat, fstat, read, write, close)
fn step_manifest_line(b:int, step:int) -> int =
  (rd64(b, 607952) != 0 || rd64(b, 607944) != 0) ? b : (
    let mlen = rd64(b, 607912) in
    let p0 = rd64(b, 607904) in
    p0 >= mlen ? wr64(b, 607952, 1) : (
      let b1 = iterate(step_find_nl, mlen - p0, b) in
      let line_end0 = rd64(b1, 607904) in
      let npos = (line_end0 < mlen && buf_byte(b1, 524544 + line_end0) == 10) ? (line_end0 + 1) : line_end0 in
      let b2 = wr64(b1, 607904, npos) in
      let line_end = (line_end0 > p0 && buf_byte(b2, 524544 + line_end0 - 1) == 13) ? (line_end0 - 1) : line_end0 in
      let b3 = iterate(step_skip_ws_ls, line_end - p0, wr64(wr64(b2, 607808, p0), 607816, line_end)) in
      let ls = rd64(b3, 607808) in
      (ls >= line_end || buf_byte(b3, 524544 + ls) == 35) ? b3 : (
        (line_end - ls < 66) ? wr64(b3, 607944, fail_msg(b3, 611431, 601344, 18)) : (
          let h0 = wr64(wr64(b3, 607768, 524544 + ls), 607792, 0) in
          let h1 = iterate(step_copy_hex64, 64, h0) in
          rd64(h1, 607792) != 0 ? wr64(h1, 607944, fail_msg(h1, 611449, 601344, 18)) : (
            let sep0 = ls + 64 in
            let sc = buf_byte(h1, 524544 + sep0) in
            (sc != 32 && sc != 9) ? wr64(h1, 607944, fail_msg(h1, 611464, 601344, 18)) : (
              let h2 = iterate(step_skip_ws_ls, line_end - sep0, wr64(wr64(h1, 607808, sep0), 607816, line_end)) in
              let sep1 = rd64(h2, 607808) in
              let sep = (sep1 < line_end && buf_byte(h2, 524544 + sep1) == 42) ? (sep1 + 1) : sep1 in
              sep >= line_end ? wr64(h2, 607944, fail_msg(h2, 611481, 601344, 18)) : (
                let rlen = line_end - sep in
                rlen >= 512 ? wr64(h2, 607944, fail_msg(h2, 611362, 601344, 8)) : (
                  let h3 = copy_mem(h2, 603392, 524544 + sep, rlen) in
                  let zr = buf_set_byte(h3, 603392 + rlen, 0) in
                  (zr != 999999999 && reject_rel_path_mode(h3, 603392, rd64(h3, 607936)) != 0) ? wr64(h3, 607944, fail_msg(h3, 611496, 603392, 19)) : (
                    join_path(h3, 602368, 600320, 603392) != 0 ? wr64(h3, 607944, fail_msg(h3, 611362, 603392, 8)) : (
                      let flen = read_reg_nofollow(h3, 602368, 0, 524288) in
                      flen < 0 ? wr64(h3, 607944, fail_msg(h3, 611376, 602368, 10)) : (
                        let h4 = sha256_to_gothex(h3, 0, flen) in
                        ct_eq_64(h4, 606864, 606800) != 1 ? wr64(h4, 607944, fail_msg(h4, 611509, 602368, 20)) : (
                          let h5 = ends_with(h4, 603392, 610011) == 1 ? (
                            let erc = verify_elf64_zero_libc_buf(h4, 0, flen) in
                            erc == (0 - 15) ? wr64(h4, 607944, fail_msg(h4, 611392, 602368, 15)) : (
                              erc == (0 - 16) ? wr64(h4, 607944, fail_msg(h4, 611402, 602368, 16)) : (
                                erc == (0 - 17) ? wr64(h4, 607944, fail_msg(h4, 611417, 602368, 17)) : wr64(h4, 607928, rd64(h4, 607928) + 1)
                              )
                            )
                          ) : h4 in
                          rd64(h5, 607944) != 0 ? h5 : wr64(h5, 607920, rd64(h5, 607920) + 1)
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn verify_dir_manifest(b:int, allow_gc:int) -> int =
  join_path(b, 601344, 600320, 610000) != 0 ? fail_msg(b, 611362, 600320, 8) : (
    let mlen = read_reg_nofollow(b, 601344, 524544, 65535) in
    mlen < 0 ? fail_msg(b, 611376, 601344, 10) : (
      let zm = buf_set_byte(b, 524544 + mlen, 0) in
      let z0 = zm != 999999999 ? wr64(wr64(wr64(wr64(wr64(wr64(wr64(b, 607904, 0), 607912, mlen), 607920, 0), 607928, 0), 607936, allow_gc), 607944, 0), 607952, 0) : b in
      let z1 = iterate(step_manifest_line, 512, z0) in
      let rc = rd64(z1, 607944) in
      rc != 0 ? rc : (rd64(z1, 607920) == 0 ? fail_msg(z1, 611525, 601344, 18) : 0)
    )
  );

// run_probe_exec
effect(mmap, read)
fn step_probe_read(b:int, k:int) -> int =
  rd64(b, 608008) != 0 ? b : (
    let tot = rd64(b, 608000) in
    tot >= 2047 ? wr64(b, 608008, 1) : (
      let n = fx_read(rd64(b, 607992), b + 604416 + tot, 2047 - tot) in
      n <= 0 ? wr64(b, 608008, 1) : wr64(b, 608000, tot + n)
    )
  );

effect(mmap, proc, openat, read, write, close)
fn run_probe_exec(b:int, rel_bin:int, exp_rc:int, sub_off:int, sub_len:int) -> int =
  join_path(b, 602368, 599296, rel_bin) != 0 ? fail_msg(b, 611362, rel_bin, 8) : (
    let a0 = wr64(b, 606672, b + 602368) in
    let e0 = wr64(a0, 606768, a0 + 610016) in
    let e1 = wr64(e0, 606768 + 8, 0) in
    let p0 = fx_pipe2(e1 + 606608, 524288) in
    p0 < 0 ? fail_msg(e1, 611540, rel_bin, 30) : (
      let rfd = rd32(e1, 606608) in
      let wfd = rd32(e1, 606608 + 4) in
      let pid = fx_fork() in
      pid < 0 ? (
        let c = fx_close(rfd) + fx_close(wfd) in
        c != 999999999 ? fail_msg(e1, 611553, rel_bin, 31) : 31
      ) : (
        pid == 0 ? (
          let c0 = fx_close(rfd) in
          let d1 = c0 != 999999999 ? fx_dup2(wfd, 1) : 0 in
          let c1 = d1 != 999999999 ? fx_close(wfd) : 0 in
          let ex = c1 != 999999999 ? fx_execve(e1 + 602368, e1 + 606672, e1 + 606768) : 0 in
          fx_exit(ex != 999999999 ? 127 : 127)
        ) : (
          let c0 = fx_close(wfd) in
          let z0 = c0 != 999999999 ? wr64(wr64(wr64(e1, 607992, rfd), 608000, 0), 608008, 0) : e1 in
          let z1 = iterate(step_probe_read, 128, z0) in
          let tot = rd64(z1, 608000) in
          let zt = buf_set_byte(z1, 604416 + tot, 0) in
          let c1 = zt != 999999999 ? fx_close(rfd) : 0 in
          let ws = c1 != 999999999 ? wr64(z1, 606616, 0) : z1 in
          let wr = fx_wait4(pid, ws + 606616) in
          wr < 0 ? fail_msg(ws, 611565, rel_bin, 32) : (
            let st = rd32(ws, 606616) in
            let rc = (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127)) in
            rc != exp_rc ? fail_msg(ws, 611578, rel_bin, 33) : (
              (sub_len > 0 && contains_str(ws, 604416, tot, sub_off, sub_len) == 0) ? fail_msg(ws, 611596, rel_bin, 34) : 0
            )
          )
        )
      )
    )
  );

effect(mmap, proc, openat, read, write, close)
fn run_probe_0(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 611990) in
  let _pan = wr64(b, 606688, 0) in
  let rc = (_pa0 + _pan) != 999999999 ? run_probe_exec(b, 611926, 0, 612002, 17) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_1(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612020) in
  let _pa1 = wr64(b, 606688, b + 612041) in
  let _pa2 = wr64(b, 606696, b + 612049) in
  let _pa3 = wr64(b, 606704, b + 612056) in
  let _pan = wr64(b, 606712, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pa3 + _pan) != 999999999 ? run_probe_exec(b, 611926, 0, 612063, 16) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_2(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612080) in
  let _pa1 = wr64(b, 606688, b + 612101) in
  let _pa2 = wr64(b, 606696, b + 612103) in
  let _pan = wr64(b, 606704, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pan) != 999999999 ? run_probe_exec(b, 611926, 3, 612107, 10) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_3(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 610218) in
  let _pan = wr64(b, 606688, 0) in
  let rc = (_pa0 + _pan) != 999999999 ? run_probe_exec(b, 612118, 0, 612169, 30) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_4(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612200) in
  let _pa1 = wr64(b, 606688, b + 612213) in
  let _pa2 = wr64(b, 606696, b + 612213) in
  let _pa3 = wr64(b, 606704, b + 612215) in
  let _pa4 = wr64(b, 606712, b + 612219) in
  let _pan = wr64(b, 606720, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pa3 + _pa4 + _pan) != 999999999 ? run_probe_exec(b, 612118, 0, 612222, 60) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_5(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612200) in
  let _pa1 = wr64(b, 606688, b + 612283) in
  let _pa2 = wr64(b, 606696, b + 612213) in
  let _pa3 = wr64(b, 606704, b + 612215) in
  let _pa4 = wr64(b, 606712, b + 612219) in
  let _pan = wr64(b, 606720, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pa3 + _pa4 + _pan) != 999999999 ? run_probe_exec(b, 612118, 3, 0, 0) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_6(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612340) in
  let _pa1 = wr64(b, 606688, b + 612356) in
  let _pa2 = wr64(b, 606696, b + 612361) in
  let _pan = wr64(b, 606704, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pan) != 999999999 ? run_probe_exec(b, 612285, 0, 612371, 3) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_7(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612375) in
  let _pa1 = wr64(b, 606688, b + 612388) in
  let _pa2 = wr64(b, 606696, b + 610091) in
  let _pan = wr64(b, 606704, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pan) != 999999999 ? run_probe_exec(b, 612285, 0, 610095, 64) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_probe_8(b:int) -> int =
  let _pa0 = wr64(b, 606680, b + 612395) in
  let _pa1 = wr64(b, 606688, b + 612409) in
  let _pa2 = wr64(b, 606696, b + 612419) in
  let _pan = wr64(b, 606704, 0) in
  let rc = (_pa0 + _pa1 + _pa2 + _pan) != 999999999 ? run_probe_exec(b, 612285, 0, 612441, 25) : 1 in
  rc;

effect(mmap, proc, openat, read, write, close)
fn run_all_probes(b:int) -> int =
  let pz = 0 in
  let p0 = pz == 0 ? run_probe_0(b) : pz in
  let p1 = p0 == 0 ? run_probe_1(b) : p0 in
  let p2 = p1 == 0 ? run_probe_2(b) : p1 in
  let p3 = p2 == 0 ? run_probe_3(b) : p2 in
  let p4 = p3 == 0 ? run_probe_4(b) : p3 in
  let p5 = p4 == 0 ? run_probe_5(b) : p4 in
  let p6 = p5 == 0 ? run_probe_6(b) : p5 in
  let p7 = p6 == 0 ? run_probe_7(b) : p6 in
  let p8 = p7 == 0 ? run_probe_8(b) : p7 in
  p8;

fn active_dir_off(i:int) -> int = (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 610313 : 610340) : (i <= 2 ? 610370 : 610407)) : (i <= 5 ? (i <= 4 ? 610439 : 610471) : (i <= 6 ? 610503 : 610535))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 610567 : 610594) : (i <= 10 ? 610626 : 610656)) : (i <= 13 ? (i <= 12 ? 610689 : 610720) : (i <= 14 ? 610751 : 610782)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 610815 : 610847) : (i <= 18 ? 610874 : 610902)) : (i <= 21 ? (i <= 20 ? 610920 : 610958) : (i <= 22 ? 610993 : 611032))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 611066 : 611101) : (i <= 26 ? 611137 : 611172)) : (i <= 29 ? (i <= 28 ? 611213 : 611254) : (i <= 30 ? 611277 : 611298)))));

effect(mmap, proc)
fn now_ms(b:int) -> int =
  let z0 = wr64(wr64(b, 606624, 0), 606624 + 8, 0) in
  let r = fx_clock_mono(z0 + 606624) in
  r != 999999999 ? (rd64(z0, 606624) * 1000 + rd64(z0, 606624 + 8) / 1000000) : 0;

effect(mmap, write)
fn step_list_dirs(b:int, i:int) -> int =
  let p = put_cstr(b, active_dir_off(i)) + put_s(b, 610200, 1) in
  p != 999999999 ? b : b;

effect(mmap, write)
fn do_selftest(b:int) -> int =
  let h = sha256_to_gothex(b, 610091, 3) in
  ct_eq_64(h, 606864, 610095) != 1 ? fail_msg(h, 611615, 610199, 40) : (
    reject_rel_path_mode(h, 610160, 0) == 0 ? fail_msg(h, 611631, 610199, 41) : (
      reject_rel_path_mode(h, 610170, 0) == 0 ? fail_msg(h, 611646, 610199, 42) : (
        reject_rel_path_mode(h, 610182, 0) == 0 ? fail_msg(h, 611661, 610199, 43) : (
          reject_rel_path_mode(h, 610189, 0) != 0 ? fail_msg(h, 611676, 610199, 44) : (
            let p = put_s(h, 611691, 41) + put_u64(h, 32) + put_s(h, 611733, 30) in
            p != 999999999 ? 0 : 1
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn step_verify_all_dir(b:int, i:int) -> int =
  rd64(b, 607976) != 0 ? b : (
    let doff = active_dir_off(i) in
    join_path(b, 600320, 599296, doff) != 0 ? wr64(b, 607976, fail_msg(b, 611362, doff, 8)) : (
      let rc = verify_dir_manifest(b, 1) in
      rc != 0 ? wr64(b, 607976, rc) : (
        let z0 = wr64(b, 607960, rd64(b, 607960) + rd64(b, 607920)) in
        wr64(z0, 607968, rd64(z0, 607968) + rd64(z0, 607928))
      )
    )
  );

effect(mmap)
fn init_pool_0(b:int) -> int =
  let w0 = wr64(b, 610000, 6148317518395164755) in
  let w1 = wr64(b, 610008, 28829629443756877) in
  let w2 = wr64(b, 610016, 3327597437879861584) in
  let w3 = wr64(b, 610024, 7521977184411608879) in
  let w4 = wr64(b, 610032, 7023132100436784225) in
  let w5 = wr64(b, 610040, 3399705347037947254) in
  let w6 = wr64(b, 610048, 7018969345055617639) in
  let w7 = wr64(b, 610056, 8530230206242827636) in
  let w8 = wr64(b, 610064, 7435212284918444645) in
  let w9 = wr64(b, 610072, 8386098757403764082) in
  let w10 = wr64(b, 610080, 7311138209573857581) in
  let w11 = wr64(b, 610088, 7061753489902284595) in
  let w12 = wr64(b, 610096, 4064043698641975137) in
  let w13 = wr64(b, 610104, 3774409453138423910) in
  let w14 = wr64(b, 610112, 3847591614854804529) in
  let w15 = wr64(b, 610120, 7076054630704439652) in
  let w16 = wr64(b, 610128, 4121744947964751920) in
  let w17 = wr64(b, 610136, 7089573328112267574) in
  let w18 = wr64(b, 610144, 7363726679156470068) in
  let w19 = wr64(b, 610152, 28254378757468210) in
  let w20 = wr64(b, 610160, 7310014432551054894) in
  let w21 = wr64(b, 610168, 8083789207718264948) in
  let w22 = wr64(b, 610176, 3414010424024331105) in
  let w23 = wr64(b, 610184, 7074980193897492014) in
  let w24 = wr64(b, 610192, 112615740039983) in
  let w25 = wr64(b, 610200, 5928144686368686090) in
  let w26 = wr64(b, 610208, 8316297128200642642) in
  let w27 = wr64(b, 610216, 7380385434706968692) in
  let w28 = wr64(b, 610224, 8243124437297358196) in
  let w29 = wr64(b, 610232, 28829629434914409) in
  let w30 = wr64(b, 610240, 7218559258507502966) in
  let w31 = wr64(b, 610248, 7379555244520272489) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  let w0 = wr64(b, 610256, 7311031510757354873) in
  let w1 = wr64(b, 610264, 7812726301519145330) in
  let w2 = wr64(b, 610272, 3276762806965597820) in
  let w3 = wr64(b, 610280, 7598247080895867236) in
  let w4 = wr64(b, 610288, 3277607244558858598) in
  let w5 = wr64(b, 610296, 3255394945253076013) in
  let w6 = wr64(b, 610304, 8391162081330357619) in
  let w7 = wr64(b, 610312, 7021788454466775296) in
  let w8 = wr64(b, 610320, 8102082585983674740) in
  let w9 = wr64(b, 610328, 7795009067167657331) in
  let w10 = wr64(b, 610336, 7310589492386292329) in
  let w11 = wr64(b, 610344, 3417791665935577703) in
  let w12 = wr64(b, 610352, 8675390183567156578) in
  let w13 = wr64(b, 610360, 7434725439306755425) in
  let w14 = wr64(b, 610368, 8243669193667969139) in
  let w15 = wr64(b, 610376, 8026311112266445921) in
  let w16 = wr64(b, 610384, 8319401291238172018) in
  let w17 = wr64(b, 610392, 7146487349426873901) in
  let w18 = wr64(b, 610400, 7566158916253609836) in
  let w19 = wr64(b, 610408, 7598805615269737582) in
  let w20 = wr64(b, 610416, 3271146527085522543) in
  let w21 = wr64(b, 610424, 3562397279148270964) in
  let w22 = wr64(b, 610432, 7566100370408943922) in
  let w23 = wr64(b, 610440, 7598805615269737582) in
  let w24 = wr64(b, 610448, 3271146527085522543) in
  let w25 = wr64(b, 610456, 3562397279148270964) in
  let w26 = wr64(b, 610464, 7566100374703911219) in
  let w27 = wr64(b, 610472, 7598805615269737582) in
  let w28 = wr64(b, 610480, 3271146527085522543) in
  let w29 = wr64(b, 610488, 3562397279148270964) in
  let w30 = wr64(b, 610496, 7566100378998878516) in
  let w31 = wr64(b, 610504, 7598805615269737582) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  let w0 = wr64(b, 610512, 3271146527085522543) in
  let w1 = wr64(b, 610520, 3562397279148270964) in
  let w2 = wr64(b, 610528, 7566100383293845813) in
  let w3 = wr64(b, 610536, 7598805615269737582) in
  let w4 = wr64(b, 610544, 3271146527085522543) in
  let w5 = wr64(b, 610552, 3562397279148270964) in
  let w6 = wr64(b, 610560, 7566100387588813110) in
  let w7 = wr64(b, 610568, 7598805615269737582) in
  let w8 = wr64(b, 610576, 8461260354216750703) in
  let w9 = wr64(b, 610584, 8245918489516140916) in
  let w10 = wr64(b, 610592, 8243669193667969125) in
  let w11 = wr64(b, 610600, 8531277220485362785) in
  let w12 = wr64(b, 610608, 3273676477861031023) in
  let w13 = wr64(b, 610616, 8245933083814097524) in
  let w14 = wr64(b, 610624, 8243669193667969140) in
  let w15 = wr64(b, 610632, 7594809972969010273) in
  let w16 = wr64(b, 610640, 8030592660977508718) in
  let w17 = wr64(b, 610648, 34167742179666989) in
  let w18 = wr64(b, 610656, 8386109769549901417) in
  let w19 = wr64(b, 610664, 7306371757981462377) in
  let w20 = wr64(b, 610672, 8027997788638307182) in
  let w21 = wr64(b, 610680, 7308613719082496557) in
  let w22 = wr64(b, 610688, 7021788454466775296) in
  let w23 = wr64(b, 610696, 7310018598589655412) in
  let w24 = wr64(b, 610704, 7578841709646409317) in
  let w25 = wr64(b, 610712, 13903832974568815) in
  let w26 = wr64(b, 610720, 8386109769549901417) in
  let w27 = wr64(b, 610728, 7306371757981462377) in
  let w28 = wr64(b, 610736, 8027997788638307182) in
  let w29 = wr64(b, 610744, 7566102785341617965) in
  let w30 = wr64(b, 610752, 7598805615269737582) in
  let w31 = wr64(b, 610760, 7954875858851688047) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_3(b:int) -> int =
  let w0 = wr64(b, 610768, 3273951098068625507) in
  let w1 = wr64(b, 610776, 7955890437472280951) in
  let w2 = wr64(b, 610784, 8028075772644648308) in
  let w3 = wr64(b, 610792, 7164775543578505070) in
  let w4 = wr64(b, 610800, 7953766454945669480) in
  let w5 = wr64(b, 610808, 7566158898972615012) in
  let w6 = wr64(b, 610816, 7598805615269737582) in
  let w7 = wr64(b, 610824, 7954875858851688047) in
  let w8 = wr64(b, 610832, 8243129028616218723) in
  let w9 = wr64(b, 610840, 7566156648309075311) in
  let w10 = wr64(b, 610848, 7598805615269737582) in
  let w11 = wr64(b, 610856, 3274244972411317871) in
  let w12 = wr64(b, 610864, 7091318030670652794) in
  let w13 = wr64(b, 610872, 8243669193667969123) in
  let w14 = wr64(b, 610880, 7596498822829274209) in
  let w15 = wr64(b, 610888, 3271131134107149686) in
  let w16 = wr64(b, 610896, 7955890716711089505) in
  let w17 = wr64(b, 610904, 8028075772644648308) in
  let w18 = wr64(b, 610912, 31085901583822702) in
  let w19 = wr64(b, 610920, 8386109769549901417) in
  let w20 = wr64(b, 610928, 7598805597150932841) in
  let w21 = wr64(b, 610936, 7738140083767567734) in
  let w22 = wr64(b, 610944, 8030592660977971813) in
  let w23 = wr64(b, 610952, 7955890643579530285) in
  let w24 = wr64(b, 610960, 8028075772644648308) in
  let w25 = wr64(b, 610968, 7311146993654312814) in
  let w26 = wr64(b, 610976, 8803799990787401005) in
  let w27 = wr64(b, 610984, 7161402270812172901) in
  let w28 = wr64(b, 610992, 7021788454466775296) in
  let w29 = wr64(b, 611000, 8386105131135887732) in
  let w30 = wr64(b, 611008, 8103229620333409897) in
  let w31 = wr64(b, 611016, 7312206858723882797) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_4(b:int) -> int =
  let w0 = wr64(b, 611024, 27974227620360050) in
  let w1 = wr64(b, 611032, 8386109769549901417) in
  let w2 = wr64(b, 611040, 7598805597150932841) in
  let w3 = wr64(b, 611048, 3273676520638211446) in
  let w4 = wr64(b, 611056, 7091318030670652794) in
  let w5 = wr64(b, 611064, 8243669193667969123) in
  let w6 = wr64(b, 611072, 7020601020479272033) in
  let w7 = wr64(b, 611080, 7959393455748573556) in
  let w8 = wr64(b, 611088, 8028901282321099124) in
  let w9 = wr64(b, 611096, 8389758606260729203) in
  let w10 = wr64(b, 611104, 7957695015158966117) in
  let w11 = wr64(b, 611112, 3271150899650719279) in
  let w12 = wr64(b, 611120, 3271141004046923122) in
  let w13 = wr64(b, 611128, 7521983764486121828) in
  let w14 = wr64(b, 611136, 7021788454466775296) in
  let w15 = wr64(b, 611144, 8386105131135887732) in
  let w16 = wr64(b, 611152, 8389772289086158441) in
  let w17 = wr64(b, 611160, 7595160677416004969) in
  let w18 = wr64(b, 611168, 7310589492387341678) in
  let w19 = wr64(b, 611176, 3417791665935577703) in
  let w20 = wr64(b, 611184, 8227343653525545326) in
  let w21 = wr64(b, 611192, 7290594892377779829) in
  let w22 = wr64(b, 611200, 8011186191643273070) in
  let w23 = wr64(b, 611208, 8389758606477977716) in
  let w24 = wr64(b, 611216, 7957695015158966117) in
  let w25 = wr64(b, 611224, 3271150899650719279) in
  let w26 = wr64(b, 611232, 3271141004046923122) in
  let w27 = wr64(b, 611240, 3275072878917676645) in
  let w28 = wr64(b, 611248, 7955890433428709744) in
  let w29 = wr64(b, 611256, 8028075772644648308) in
  let w30 = wr64(b, 611264, 7810136100997967726) in
  let w31 = wr64(b, 611272, 8389758606494870889) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_5(b:int) -> int =
  let w0 = wr64(b, 611280, 7957695015158966117) in
  let w1 = wr64(b, 611288, 7739562839218352943) in
  let w2 = wr64(b, 611296, 8243669193667969121) in
  let w3 = wr64(b, 611304, 8319889512975660129) in
  let w4 = wr64(b, 611312, 8243129028364758883) in
  let w5 = wr64(b, 611320, 6125004767550516591) in
  let w6 = wr64(b, 611328, 5139242002223153491) in
  let w7 = wr64(b, 611336, 6870615410400886851) in
  let w8 = wr64(b, 611344, 5426368060930871122) in
  let w9 = wr64(b, 611352, 4922237989470818126) in
  let w10 = wr64(b, 611360, 6079657548683673669) in
  let w11 = wr64(b, 611368, 20070825837154127) in
  let w12 = wr64(b, 611376, 6868639652447080527) in
  let w13 = wr64(b, 611384, 21196699973015891) in
  let w14 = wr64(b, 611392, 3910897187253669710) in
  let w15 = wr64(b, 611400, 5495903667032817716) in
  let w16 = wr64(b, 611408, 5927942519558256198) in
  let w17 = wr64(b, 611416, 5928243849986002432) in
  let w18 = wr64(b, 611424, 4755875158479888207) in
  let w19 = wr64(b, 611432, 5064665298332763201) in
  let w20 = wr64(b, 611440, 4994009629166162757) in
  let w21 = wr64(b, 611448, 6360569622734914048) in
  let w22 = wr64(b, 611456, 23735455057527903) in
  let w23 = wr64(b, 611464, 5282231213518766402) in
  let w24 = wr64(b, 611472, 5784120965329012038) in
  let w25 = wr64(b, 611480, 5935561052556969216) in
  let w26 = wr64(b, 611488, 20358837821197381) in
  let w27 = wr64(b, 611496, 6866939751921107266) in
  let w28 = wr64(b, 611504, 4704101071467069776) in
  let w29 = wr64(b, 611512, 5571877760646133042) in
  let w30 = wr64(b, 611520, 5786356963755643969) in
  let w31 = wr64(b, 611528, 5064665298332768596) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_6(b:int) -> int =
  let w0 = wr64(b, 611536, 4994572594705617733) in
  let w1 = wr64(b, 611544, 4919422045483589426) in
  let w2 = wr64(b, 611552, 4703551637943174656) in
  let w3 = wr64(b, 611560, 5278595896911940681) in
  let w4 = wr64(b, 611568, 4993446631549383764) in
  let w5 = wr64(b, 611576, 6864966115447013444) in
  let w6 = wr64(b, 611584, 4705508759967843154) in
  let w7 = wr64(b, 611592, 4778128233218982740) in
  let w8 = wr64(b, 611600, 5281982753788616517) in
  let w9 = wr64(b, 611608, 5980859759161593171) in
  let w10 = wr64(b, 611616, 6869206888878591045) in
  let w11 = wr64(b, 611624, 5980839907252324435) in
  let w12 = wr64(b, 611632, 6869206888878591045) in
  let w13 = wr64(b, 611640, 4995336623584531028) in
  let w14 = wr64(b, 611648, 6079670738595628620) in
  let w15 = wr64(b, 611656, 5495890180585177426) in
  let w16 = wr64(b, 611664, 5932471424932729926) in
  let w17 = wr64(b, 611672, 5065499903672931905) in
  let w18 = wr64(b, 611680, 4706917328968959316) in
  let w19 = wr64(b, 611688, 5641144819536376918) in
  let w20 = wr64(b, 611696, 5713190241826194772) in
  let w21 = wr64(b, 611704, 6432909735444766542) in
  let w22 = wr64(b, 611712, 6000294739445109599) in
  let w23 = wr64(b, 611720, 7214858220090703188) in
  let w24 = wr64(b, 611728, 7312192130392486505) in
  let w25 = wr64(b, 611736, 4423487463937240946) in
  let w26 = wr64(b, 611744, 7812741939327803441) in
  let w27 = wr64(b, 611752, 3472328313408419695) in
  let w28 = wr64(b, 611760, 5283361548529184816) in
  let w29 = wr64(b, 611768, 5781854790008920390) in
  let w30 = wr64(b, 611776, 7310601557485245249) in
  let w31 = wr64(b, 611784, 8030592660752317811) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_7(b:int) -> int =
  let w0 = wr64(b, 611792, 734435711300234335) in
  let w1 = wr64(b, 611800, 6870599987257234944) in
  let w2 = wr64(b, 611808, 6004214541096995140) in
  let w3 = wr64(b, 611816, 8315168227310069024) in
  let w4 = wr64(b, 611824, 4427995474374426685) in
  let w5 = wr64(b, 611832, 4995703963699595008) in
  let w6 = wr64(b, 611840, 6867513658151359047) in
  let w7 = wr64(b, 611848, 4710581893665539414) in
  let w8 = wr64(b, 611856, 2329296972264852556) in
  let w9 = wr64(b, 611864, 7286824461015345508) in
  let w10 = wr64(b, 611872, 17296852977349742) in
  let w11 = wr64(b, 611880, 4427994332086300704) in
  let w12 = wr64(b, 611888, 7310310183885152256) in
  let w13 = wr64(b, 611896, 8800033935811501924) in
  let w14 = wr64(b, 611904, 7161402271651033701) in
  let w15 = wr64(b, 611912, 6876840936184230205) in
  let w16 = wr64(b, 611920, 7955890260502477168) in
  let w17 = wr64(b, 611928, 8028075772644648308) in
  let w18 = wr64(b, 611936, 8803819773338136430) in
  let w19 = wr64(b, 611944, 7161402270812172901) in
  let w20 = wr64(b, 611952, 7310010077440997935) in
  let w21 = wr64(b, 611960, 7310291509501850231) in
  let w22 = wr64(b, 611968, 8389754676365259892) in
  let w23 = wr64(b, 611976, 7307484473462191711) in
  let w24 = wr64(b, 611984, 3255258545563971186) in
  let w25 = wr64(b, 611992, 8315180025350219123) in
  let w26 = wr64(b, 612000, 8315179149121683572) in
  let w27 = wr64(b, 612008, 2478217241492025439) in
  let w28 = wr64(b, 612016, 8601727335247983162) in
  let w29 = wr64(b, 612024, 7021216772593052769) in
  let w30 = wr64(b, 612032, 8387231237302218617) in
  let w31 = wr64(b, 612040, 3472328296228008192) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_8(b:int) -> int =
  let w0 = wr64(b, 612048, 13563782407139840) in
  let w1 = wr64(b, 612056, 2450011180814577717) in
  let w2 = wr64(b, 612064, 4189038612583769458) in
  let w3 = wr64(b, 612072, 13563782407139377) in
  let w4 = wr64(b, 612080, 7310016648774121840) in
  let w5 = wr64(b, 612088, 8242828067189776228) in
  let w6 = wr64(b, 612096, 3530877085258184545) in
  let w7 = wr64(b, 612104, 7307764886233165872) in
  let w8 = wr64(b, 612112, 7955890364439950435) in
  let w9 = wr64(b, 612120, 8028075772644648308) in
  let w10 = wr64(b, 612128, 7939113277373296494) in
  let w11 = wr64(b, 612136, 7594323931887395951) in
  let w12 = wr64(b, 612144, 8532470126243950452) in
  let w13 = wr64(b, 612152, 7016438226507161445) in
  let w14 = wr64(b, 612160, 7380385139549365365) in
  let w15 = wr64(b, 612168, 4996261428979779328) in
  let w16 = wr64(b, 612176, 6143296117813497439) in
  let w17 = wr64(b, 612184, 5065499905268926788) in
  let w18 = wr64(b, 612192, 21197894108530004) in
  let w19 = wr64(b, 612200, 7002386476393719158) in
  let w20 = wr64(b, 612208, 3602932480407594101) in
  let w21 = wr64(b, 612216, 5281596691454113337) in
  let w22 = wr64(b, 612224, 6864968314404160854) in
  let w23 = wr64(b, 612232, 4706366426213274945) in
  let w24 = wr64(b, 612240, 3476048198540219219) in
  let w25 = wr64(b, 612248, 3476053700213502752) in
  let w26 = wr64(b, 612256, 7234314156544844576) in
  let w27 = wr64(b, 612264, 3907209330075185725) in
  let w28 = wr64(b, 612272, 4427994409496179232) in
  let w29 = wr64(b, 612280, 8389758605380826417) in
  let w30 = wr64(b, 612288, 7957695015158966117) in
  let w31 = wr64(b, 612296, 3271150899650719279) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_9(b:int) -> int =
  let w0 = wr64(b, 612304, 3271141004046923122) in
  let w1 = wr64(b, 612312, 7521983764486121828) in
  let w2 = wr64(b, 612320, 7232625344953673519) in
  let w3 = wr64(b, 612328, 3344032074824708969) in
  let w4 = wr64(b, 612336, 8247620832317566053) in
  let w5 = wr64(b, 612344, 8459851789747840355) in
  let w6 = wr64(b, 612352, 7809653405007570785) in
  let w7 = wr64(b, 612360, 3035482362103214592) in
  let w8 = wr64(b, 612368, 7133713029031539744) in
  let w9 = wr64(b, 612376, 8026363893203892594) in
  let w10 = wr64(b, 612384, 3630297617774372196) in
  let w11 = wr64(b, 612392, 7815263158104241717) in
  let w12 = wr64(b, 612400, 8746950815730655077) in
  let w13 = wr64(b, 612408, 8031093962160828416) in
  let w14 = wr64(b, 612416, 3199093331258797936) in
  let w15 = wr64(b, 612424, 7094685830323530092) in
  let w16 = wr64(b, 612432, 7310309131463451497) in
  let w17 = wr64(b, 612440, 5426660840260587520) in
  let w18 = wr64(b, 612448, 3764291790127264544) in
  let w19 = wr64(b, 612456, 4427993301293949728) in
  let w20 = wr64(b, 612464, 12337) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20) != 999999999 ? b : b;

effect(mmap, proc, openat, fstat, read, write, close)
fn run_main(b:int) -> int =
  let argc = cli_argc() in
  (argc == 2) ? (
    let l1 = load_argv(b, 1, 598272, 1024) in
    st_eq(l1, 598272, 610211) == 1 ? (
      let z = iterate(step_list_dirs, 32, l1) in
      z != 999999999 ? 0 : 0
    ) : (
      st_eq(l1, 598272, 610218) == 1 ? do_selftest(l1) : fail_msg(l1, 611327, 610262, 2)
    )
  ) : (
    argc != 3 ? fail_msg(b, 611327, 610262, 2) : (
      let l1 = load_argv(b, 1, 598272, 1024) in
      let l2 = load_argv(l1, 2, 599296, 1024) in
      st_eq(l2, 598272, 610229) == 1 ? (
        let flen = read_reg_nofollow(l2, 599296, 0, 524288) in
        flen < 0 ? fail_msg(l2, 611376, 599296, 10) : (
          let erc = verify_elf64_zero_libc_buf(l2, 0, flen) in
          erc == (0 - 15) ? fail_msg(l2, 611392, 599296, 15) : (
            erc == (0 - 16) ? fail_msg(l2, 611402, 599296, 16) : (
              erc == (0 - 17) ? fail_msg(l2, 611417, 599296, 17) : (
                let p = put_s(l2, 611764, 22) + put_u64(l2, flen) + put_s(l2, 611787, 13) in
                p != 999999999 ? 0 : 1
              )
            )
          )
        )
      ) : (
        st_eq(l2, 598272, 610240) == 1 ? (
          let b1 = copy_mem(l2, 600320, 599296, st_len(l2, 599296) + 1) in
          let rc = verify_dir_manifest(b1, 0) in
          rc != 0 ? rc : (
            let p = put_s(b1, 611801, 24) + put_u64(b1, rd64(b1, 607920)) +
                    put_s(b1, 611826, 6) + put_u64(b1, rd64(b1, 607928)) +
                    put_s(b1, 611787, 13) in
            p != 999999999 ? 0 : 1
          )
        ) : (
          st_eq(l2, 598272, 610251) == 1 ? (
            buf_byte(l2, 599296) == 0 ? fail_msg(l2, 611338, 610199, 2) : (
              let t0 = now_ms(l2) in
              let z0 = wr64(wr64(wr64(wr64(l2, 607960, 0), 607968, 0), 607976, 0), 607984, t0) in
              let z1 = iterate(step_verify_all_dir, 32, z0) in
              let rc = rd64(z1, 607976) in
              rc != 0 ? rc : (
                let prc = run_all_probes(z1) in
                prc != 0 ? prc : (
                  let dt = now_ms(z1) - rd64(z1, 607984) in
                  let p = put_s(z1, 611833, 36) + put_u64(z1, 32) +
                          put_s(z1, 610204, 1) + put_u64(z1, 32) +
                          put_s(z1, 611870, 9) + put_u64(z1, rd64(z1, 607960)) +
                          put_s(z1, 611826, 6) + put_u64(z1, rd64(z1, 607968)) +
                          put_s(z1, 611880, 8) + put_u64(z1, 9) +
                          put_s(z1, 611889, 12) + put_u64(z1, dt) +
                          put_s(z1, 611902, 23) in
                  p != 999999999 ? 0 : 1
                )
              )
            )
          ) : fail_msg(l2, 611349, 598272, 2)
        )
      )
    )
  );

effect(mmap, proc, openat, fstat, read, write, close, clock_gettime, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? fx_exit(127) : (
    let _ip0 = init_pool_0(b) in
    let _ip1 = init_pool_1(b) in
    let _ip2 = init_pool_2(b) in
    let _ip3 = init_pool_3(b) in
    let _ip4 = init_pool_4(b) in
    let _ip5 = init_pool_5(b) in
    let _ip6 = init_pool_6(b) in
    let _ip7 = init_pool_7(b) in
    let _ip8 = init_pool_8(b) in
    let _ip9 = init_pool_9(b) in
    let rc = (_ip0 + _ip1 + _ip2 + _ip3 + _ip4 + _ip5 + _ip6 + _ip7 + _ip8 + _ip9) != 999999999 ? run_main(b) : 127 in
    fx_exit(rc)
  );
