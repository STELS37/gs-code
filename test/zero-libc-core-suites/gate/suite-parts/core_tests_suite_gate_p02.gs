fn sha256_hex(ctx:int, data:int, len:int, hex_out:int) -> int =
  let h = rd64le(ctx, 8) in
  let blk = rd64le(ctx, 96) in
  let _h0 = wr32le(h, 0, 1779033703) in
  let _h1 = wr32le(h + (_h0 & 0), 4, 3144134277) in
  let _h2 = wr32le(h + (_h1 & 0), 8, 1013904242) in
  let _h3 = wr32le(h + (_h2 & 0), 12, 2773480762) in
  let _h4 = wr32le(h + (_h3 & 0), 16, 1359893119) in
  let _h5 = wr32le(h + (_h4 & 0), 20, 2600822924) in
  let _h6 = wr32le(h + (_h5 & 0), 24, 528734635) in
  let _h7 = wr32le(h + (_h6 & 0), 28, 1541459225) in
  let full = len / 64 in
  let rem = len % 64 in
  let _s0 = wr64le(ctx + (_h7 & 0), 72, data) in
  let _fl = iterate(sha_blk_loop, full, ctx + (_s0 & 0)) in
  let _z = iterate(sha_zero_blk, 64, blk + (_fl & 0)) in
  let _c0 = wr64le(ctx + (_z & 0), 80, data + full * 64) in
  let _c1 = wr64le(ctx + (_c0 & 0), 88, blk) in
  let _cp = iterate(sha_copy_blk, rem, ctx + 80 + (_c1 & 0)) in
  let _p1 = buf_set_byte(blk + (_cp & 0), rem, 128) in
  let _b2 = wr64le(ctx + (_p1 & 0), 24, blk) in
  let _fin = rem >= 56 ? (
    let _ca = sha_compress(ctx + (_b2 & 0)) in
    let _zb = iterate(sha_zero_blk, 64, blk + (_ca & 0)) in
    let _l0 = wr32be(blk + (_zb & 0), 56, ((len * 8) >> 32) & 4294967295) in
    let _l1 = wr32be(blk + (_l0 & 0), 60, (len * 8) & 4294967295) in
    sha_compress(ctx + (_l1 & 0))
  ) : (
    let _l0 = wr32be(blk + (_b2 & 0), 56, ((len * 8) >> 32) & 4294967295) in
    let _l1 = wr32be(blk + (_l0 & 0), 60, (len * 8) & 4294967295) in
    sha_compress(ctx + (_l1 & 0))
  ) in
  let _ho = wr64le(ctx + (_fin & 0), 64, hex_out) in
  let _hx = iterate(sha_hex_word, 8, ctx + (_ho & 0)) in
  let _nt = buf_set_byte(hex_out + (_hx & 0), 64, 0) in
  _nt & 0;

// check_elf64_static: returns 0 if static ELF64 x86-64 (INTERP=0 DYN=0)
// ec: 0:buf, 8:phoff, 16:phentsize, 24:ni, 32:nd
effect(mmap)
fn elf_ph_step(ec:int, i:int) -> int =
  let buf = rd64le(ec, 0) in
  let off = rd64le(ec, 8) + i * rd64le(ec, 16) in
  let pt = rd32le(buf, off) in
  let _0 = pt == 3 ? wr64le(ec, 24, rd64le(ec, 24) + 1) : 0 in
  let _1 = pt == 2 ? wr64le(ec + (_0 & 0), 32, rd64le(ec, 32) + 1) : (_0 & 0) in
  ec + (_1 & 0);

effect(mmap)
fn check_elf64_static(ec:int, buf:int, len:int) -> int =
  len < 64 ? 1 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 2 :
  buf_byte(buf, 4) != 2 ? 3 :
  buf_byte(buf, 5) != 1 ? 4 :
  rd16le(buf, 18) != 62 ? 5 :
  let phoff = rd64le(buf, 32) in
  let phent = rd16le(buf, 54) in
  let phnum = rd16le(buf, 56) in
  (phent < 56 || phnum == 0) ? 6 :
  let phend = phoff + phent * phnum in
  (u_lt(phend, phoff) != 0 || u_gt(phend, len) != 0) ? 7 :
  let _0 = wr64le(ec, 0, buf) in
  let _1 = wr64le(ec + (_0 & 0), 8, phoff) in
  let _2 = wr64le(ec + (_1 & 0), 16, phent) in
  let _3 = wr64le(ec + (_2 & 0), 24, 0) in
  let _4 = wr64le(ec + (_3 & 0), 32, 0) in
  let _5 = iterate(elf_ph_step, phnum, ec + (_4 & 0)) in
  (rd64le(ec + (_5 & 0), 24) != 0 || rd64le(ec, 32) != 0) ? 8 : 0;

effect(mmap)
fn parse_u32_step(pb:int, i:int) -> int =
  rd64le(pb, 24) != 0 ? pb :
  let c = buf_byte(rd64le(pb, 0), i) in
  c == 0 ? (let _0 = wr64le(pb, 24, 1) in let _1 = wr64le(pb + (_0 & 0), 16, i > 0 ? 1 : 0) in pb + (_1 & 0)) :
  (c < 48 || c > 57) ? (let _0 = wr64le(pb, 24, 1) in let _1 = wr64le(pb + (_0 & 0), 16, 0) in pb + (_1 & 0)) :
  let nv = rd64le(pb, 8) * 10 + (c - 48) in
  u_gt(nv, 4294967295) != 0 ? (let _0 = wr64le(pb, 24, 1) in let _1 = wr64le(pb + (_0 & 0), 16, 0) in pb + (_1 & 0)) :
  (let _0 = wr64le(pb, 8, nv) in pb + (_0 & 0));

effect(mmap)
fn parse_u32_b(pb:int, s:int) -> int =
  (s == 0 || buf_byte(s, 0) == 0) ? 0 :
  let _0 = wr64le(pb, 0, s) in
  let _1 = wr64le(pb + (_0 & 0), 8, 0) in
  let _2 = wr64le(pb + (_1 & 0), 16, 0) in
  let _3 = wr64le(pb + (_2 & 0), 24, 0) in
  let _4 = iterate(parse_u32_step, 16, pb + (_3 & 0)) in
  rd64le(pb + (_4 & 0), 16);

effect(mmap)
fn cp_str_step(cs:int, i:int) -> int =
  let _0 = buf_set_byte(rd64le(cs, 0), rd64le(cs, 16) + i, buf_byte(rd64le(cs, 8), i)) in
  cs + (_0 & 0);

effect(mmap)
fn join_path(box:int, cs:int, root:int, rel:int, dst:int) -> int =
  let rl = c_strlen(box, root) in
  let sl = c_strlen(box, rel) in
  let need_sl = (rl > 0 && buf_byte(root, rl - 1) != 47) ? 1 : 0 in
  (rl + need_sl + sl + 1 > 512) ? 0 :
  let _0 = wr64le(cs, 0, dst) in
  let _1 = wr64le(cs + (_0 & 0), 8, root) in
  let _2 = wr64le(cs + (_1 & 0), 16, 0) in
  let _c1 = iterate(cp_str_step, rl, cs + (_2 & 0)) in
  let _sl = need_sl != 0 ? buf_set_byte(dst + (_c1 & 0), rl, 47) : (_c1 & 0) in
  let _3 = wr64le(cs + (_sl & 0), 8, rel) in
  let _4 = wr64le(cs + (_3 & 0), 16, rl + need_sl) in
  let _c2 = iterate(cp_str_step, sl, cs + (_4 & 0)) in
  let _nt = buf_set_byte(dst + (_c2 & 0), rl + need_sl + sl, 0) in
  1 + (_nt & 0);

effect(mmap, read)
fn read_exact_step(rc:int, step:int) -> int =
  rd64le(rc, 24) != 0 ? rc :
  let tot = rd64le(rc, 16) in
  let sz = rd64le(rc, 8) in
  tot >= sz ? (let _0 = wr64le(rc, 24, 1) in rc + (_0 & 0)) :
  let n = fx_read(rd64le(rc, 0), rd64le(rc, 32) + tot, sz - tot) in
  n <= 0 ? (let _0 = wr64le(rc, 24, 2) in rc + (_0 & 0)) :
  (let _0 = wr64le(rc, 16, tot + n) in rc + (_0 & 0));

effect(mmap)
fn suite_size(i:int) -> int = i == 1 ? 56925 : i == 2 ? 45133 : i == 3 ? 53805 : i == 4 ? 62461 : i == 5 ? 31437 : i == 6 ? 43837 : i == 7 ? 47949 : i == 8 ? 30941 : i == 9 ? 38653 : i == 10 ? 29037 : i == 11 ? 30893 : i == 12 ? 40989 : i == 13 ? 41325 : i == 14 ? 28413 : i == 15 ? 33325 : i == 16 ? 45725 : i == 17 ? 37597 : i == 18 ? 28701 : i == 19 ? 29293 : i == 20 ? 29837 : i == 21 ? 35581 : i == 22 ? 25357 : i == 23 ? 35949 : i == 24 ? 26909 : i == 25 ? 107181 : i == 26 ? 28845 : i == 27 ? 33245 : i == 28 ? 37453 : i == 29 ? 29773 : 0;

effect(mmap)
fn suite_rel(sbase:int, i:int) -> int = i == 1 ? (sbase + 1080) : i == 2 ? (sbase + 1216) : i == 3 ? (sbase + 1328) : i == 4 ? (sbase + 1440) : i == 5 ? (sbase + 1560) : i == 6 ? (sbase + 1672) : i == 7 ? (sbase + 1784) : i == 8 ? (sbase + 1896) : i == 9 ? (sbase + 2008) : i == 10 ? (sbase + 2128) : i == 11 ? (sbase + 2240) : i == 12 ? (sbase + 2360) : i == 13 ? (sbase + 2480) : i == 14 ? (sbase + 2600) : i == 15 ? (sbase + 2720) : i == 16 ? (sbase + 2832) : i == 17 ? (sbase + 2960) : i == 18 ? (sbase + 3080) : i == 19 ? (sbase + 3200) : i == 20 ? (sbase + 3320) : i == 21 ? (sbase + 3440) : i == 22 ? (sbase + 3560) : i == 23 ? (sbase + 3680) : i == 24 ? (sbase + 3808) : i == 25 ? (sbase + 3920) : i == 26 ? (sbase + 4032) : i == 27 ? (sbase + 4144) : i == 28 ? (sbase + 4264) : i == 29 ? (sbase + 4392) : 0;

effect(mmap)
fn suite_sha(sbase:int, i:int) -> int = i == 1 ? (sbase + 1144) : i == 2 ? (sbase + 1256) : i == 3 ? (sbase + 1368) : i == 4 ? (sbase + 1488) : i == 5 ? (sbase + 1600) : i == 6 ? (sbase + 1712) : i == 7 ? (sbase + 1824) : i == 8 ? (sbase + 1936) : i == 9 ? (sbase + 2056) : i == 10 ? (sbase + 2168) : i == 11 ? (sbase + 2288) : i == 12 ? (sbase + 2408) : i == 13 ? (sbase + 2528) : i == 14 ? (sbase + 2648) : i == 15 ? (sbase + 2760) : i == 16 ? (sbase + 2888) : i == 17 ? (sbase + 3008) : i == 18 ? (sbase + 3128) : i == 19 ? (sbase + 3248) : i == 20 ? (sbase + 3368) : i == 21 ? (sbase + 3488) : i == 22 ? (sbase + 3608) : i == 23 ? (sbase + 3736) : i == 24 ? (sbase + 3848) : i == 25 ? (sbase + 3960) : i == 26 ? (sbase + 4072) : i == 27 ? (sbase + 4192) : i == 28 ? (sbase + 4320) : i == 29 ? (sbase + 4440) : 0;

effect(mmap)
fn reason_ptr(sbase:int, rid:int) -> int = 
  rid == 1 ? (sbase + 848) :
  rid == 2 ? (sbase + 864) :
  rid == 3 ? (sbase + 880) :
  rid == 4 ? (sbase + 904) :
  rid == 5 ? (sbase + 920) :
  rid == 6 ? (sbase + 944) :
  rid == 7 ? (sbase + 960) :
  rid == 8 ? (sbase + 976) :
  rid == 9 ? (sbase + 1000) :
  rid == 10 ? (sbase + 1016) :
  rid == 11 ? (sbase + 1032) :
  rid == 12 ? (sbase + 1048) :
  rid == 13 ? (sbase + 1064) :
  (sbase + 136);

// Returns 0 on ok, else reason_id (1..10)
effect(mmap, fs_ro, read)
fn read_and_verify(sbase:int, box:int, sha_ctx:int, sha_hex:int, ec:int, stbuf:int, fbuf:int, rc_box:int, path:int, exp_sz:int, exp_sha:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 1 :
  let fs = sys_fstat(fd, stbuf) in
  fs < 0 ? (let _c = sys_close(fd) in 2 + (_c & 0)) :
  let mode = rd32le(stbuf, 24) in
  (mode & 61440) != 32768 ? (let _c = sys_close(fd) in 3 + (_c & 0)) :
  (mode & 73) == 0 ? (let _c = sys_close(fd) in 4 + (_c & 0)) :
  let sz = rd64le(stbuf, 48) in
  (sz <= 0 || u_gt(sz, 131072) != 0) ? (let _c = sys_close(fd) in 5 + (_c & 0)) :
  (exp_sz >= 0 && sz != exp_sz) ? (let _c = sys_close(fd) in 6 + (_c & 0)) :
  let _r0 = wr64le(rc_box, 0, fd) in
  let _r1 = wr64le(rc_box + (_r0 & 0), 8, sz) in
  let _r2 = wr64le(rc_box + (_r1 & 0), 16, 0) in
  let _r3 = wr64le(rc_box + (_r2 & 0), 24, 0) in
  let _r4 = wr64le(rc_box + (_r3 & 0), 32, fbuf) in
  let _ri = iterate(read_exact_step, 128, rc_box + (_r4 & 0)) in
  let _cl = sys_close(fd + (_ri & 0)) in
  rd64le(rc_box, 16) != sz ? (7 + (_cl & 0)) :
  check_elf64_static(ec, fbuf + (_cl & 0), sz) != 0 ? 8 :
  let _sh = sha256_hex(sha_ctx, fbuf, sz, sha_hex) in
  c_streq(box + (_sh & 0), sha_hex, exp_sha) == 0 ? 9 : 0;

effect(mmap, fs_ro, proc)
fn run_selftest_child(sbase:int, path:int, av:int) -> int =
  let dw = sys_openat(0 - 100, (sbase + 120), 1, 0) in
  let _d1 = dw >= 0 ? sys_dup2(dw, 1) : 0 in
  let _d2 = dw >= 0 ? sys_dup2(dw + (_d1 & 0), 2) : (_d1 & 0) in
  let _cw = dw > 2 ? sys_close(dw + (_d2 & 0)) : (_d2 & 0) in
  let dr = sys_openat(0 - 100, (sbase + 120), 0, 0) in
  let _d0 = dr >= 0 ? sys_dup2(dr + (_cw & 0), 0) : (_cw & 0) in
  let _cr = dr > 2 ? sys_close(dr + (_d0 & 0)) : (_d0 & 0) in
  let _a0 = wr64le(av + (_cr & 0), 0, path) in
  let _a1 = wr64le(av + (_a0 & 0), 8, (sbase + 0)) in
  let _a2 = wr64le(av + (_a1 & 0), 16, 0) in
  let _e0 = wr64le(av + (_a2 & 0), 32, 0) in
  let _ex = sys_execve(path, av + (_e0 & 0), av + 32) in
  sys_exit(127 + (_ex & 0));

effect(mmap, fs_ro, proc)
fn run_selftest_empty_env(sbase:int, path:int, av:int, wstat:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 11 :
  pid == 0 ? run_selftest_child(sbase, path, av) :
  let _w0 = wr64le(wstat, 0, 0) in
  let wr = sys_wait4(pid, wstat + (_w0 & 0), 0, 0) in
  wr < 0 ? 12 :
  let ws = rd32le(wstat, 0) in
  ((ws & 127) != 0 || ((ws >> 8) & 255) != 0) ? 13 : 0;

// va_ctx @ 10400: 0:sbase, 8:box, 16:sha_ctx, 24:sha_hex, 32:ec, 40:stbuf, 48:fbuf, 56:rc_box, 64:path_buf, 72:cs, 80:root, 88:av, 96:wstat, 104:passed, 112:failed, 120:first_p, 128:first_r
effect(mmap, fs_ro, proc, read)
fn va_step(vc:int, i:int) -> int =
  let pn = i + 1 in
  let sbase = rd64le(vc, 0) in
  let box = rd64le(vc, 8) in
  let path_buf = rd64le(vc, 64) in
  let jok = join_path(box, rd64le(vc, 72), rd64le(vc, 80), suite_rel(sbase, pn), path_buf) in
  let r1 = jok == 0 ? 10 :
           read_and_verify(sbase, box, rd64le(vc, 16), rd64le(vc, 24), rd64le(vc, 32), rd64le(vc, 40), rd64le(vc, 48), rd64le(vc, 56), path_buf, suite_size(pn), suite_sha(sbase, pn)) in
  let r = r1 != 0 ? r1 : run_selftest_empty_env(sbase, path_buf, rd64le(vc, 88), rd64le(vc, 96)) in
  r == 0 ? (let _0 = wr64le(vc, 104, rd64le(vc, 104) + 1) in vc + (_0 & 0)) :
  let f = rd64le(vc, 112) in
  let _0 = f == 0 ? wr64le(vc, 120, pn) : 0 in
  let _1 = f == 0 ? wr64le(vc + (_0 & 0), 128, r) : (_0 & 0) in
  let _2 = wr64le(vc + (_1 & 0), 112, f + 1) in
  vc + (_2 & 0);

effect(mmap)
fn zero128(p:int, i:int) -> int =
  let _0 = buf_set_byte(p, i, 0) in
  p + (_0 & 0);

effect(mmap, write)
fn write_u64_d(fd:int, box:int, tmp:int, v:int) -> int =
  v == 0 ? (let _0 = buf_set_byte(tmp, 0, 48) in fx_write(fd, tmp + (_0 & 0), 1)) :
  let _a = wr64le(box, 0, v) in
  let _b = wr64le(box + (_a & 0), 8, 0) in
  let _c = wr64le(box + (_b & 0), 16, tmp) in
  let _d = wr64le(box + (_c & 0), 24, 0) in
  let _e = iterate(u64_dig_step, 24, box + (_d & 0)) in
  let n = rd64le(box + (_e & 0), 8) in
  fx_write(fd, tmp + (32 - n), n);

effect(mmap)
fn u64_dig_step(box:int, i:int) -> int =
  rd64le(box, 24) != 0 ? box :
  let v = rd64le(box, 0) in
  let n = rd64le(box, 8) in
  let buf = rd64le(box, 16) in
  let _0 = buf_set_byte(buf, 31 - n, 48 + (v % 10)) in
  let nv = v / 10 in
  let _1 = wr64le(box + (_0 & 0), 0, nv) in
  let _2 = wr64le(box + (_1 & 0), 8, n + 1) in
  nv == 0 ? (let _3 = wr64le(box + (_2 & 0), 24, 1) in box + (_3 & 0)) : (box + (_2 & 0));

effect(mmap, write)
fn do_selftest(sbase:int) -> int =
  let box = sbase + 8192 in
  let ec = sbase + 8320 in
  let sha_hex = sbase + 9100 in
  let sha_ctx = sbase + 9280 in
  let synth = sbase + 10560 in
  let _a0 = buf_set_byte(synth, 0, 97) in
  let _a1 = buf_set_byte(synth + (_a0 & 0), 1, 98) in
  let _a2 = buf_set_byte(synth + (_a1 & 0), 2, 99) in
  let _sh = sha256_hex(sha_ctx, synth + (_a2 & 0), 3, sha_hex) in
  c_streq(box + (_sh & 0), sha_hex, (sbase + 776)) == 0 ?
    (let _w = fx_write(2, (sbase + 344), 44) in 3 + (_w & 0)) :
  let _z = iterate(zero128, 128, synth) in
  let _e0 = buf_set_byte(synth + (_z & 0), 0, 127) in
  let _e1 = buf_set_byte(synth + (_e0 & 0), 1, 69) in
  let _e2 = buf_set_byte(synth + (_e1 & 0), 2, 76) in
  let _e3 = buf_set_byte(synth + (_e2 & 0), 3, 70) in
  let _e4 = buf_set_byte(synth + (_e3 & 0), 4, 2) in
  let _e5 = buf_set_byte(synth + (_e4 & 0), 5, 1) in
  let _e6 = buf_set_byte(synth + (_e5 & 0), 18, 62) in
  let _e7 = buf_set_byte(synth + (_e6 & 0), 32, 64) in
  let _e8 = buf_set_byte(synth + (_e7 & 0), 54, 56) in
  let _e9 = buf_set_byte(synth + (_e8 & 0), 56, 1) in
  let _ea = buf_set_byte(synth + (_e9 & 0), 64, 1) in
  check_elf64_static(ec, synth + (_ea & 0), 128) != 0 ?
    (let _w = fx_write(2, (sbase + 392), 47) in 3 + (_w & 0)) :
  let _eb = buf_set_byte(synth, 64, 3) in
  (check_elf64_static(ec, synth + (_eb & 0), 128) == 0 || rd64le(ec, 24) != 1) ?
    (let _w = fx_write(2, (sbase + 440), 50) in 3 + (_w & 0)) :
  (let _w = fx_write(1, (sbase + 264), 75) in _w & 0);

effect(mmap, fs_ro, read, write)
fn do_check_file(sbase:int) -> int =
  let box = sbase + 8192 in
  let r = read_and_verify(sbase, box, sbase + 9280, sbase + 9100, sbase + 8320, sbase + 10000, sbase + 16384, sbase + 10720, argv_ptr(box, 2), 0 - 1, argv_ptr(box, 3)) in
  r == 0 ? (let _w = fx_write(1, (sbase + 496), 26) in _w & 0) :
  let _0 = fx_write(2, (sbase + 528), 22) in
  let _1 = wr_cstr(2, box + (_0 & 0), reason_ptr(sbase, r)) in
  let _2 = fx_write(2, (sbase + 552) + (_1 & 0), 3) in
  3 + (_2 & 0);

effect(mmap, fs_ro, proc, read, write)
fn do_verify_phase(sbase:int, argc:int) -> int =
  let box = sbase + 8192 in
  let tmp = sbase + 8256 in
  let pb = sbase + 10800 in
  let path_buf = sbase + 9400 in
  let ok = parse_u32_b(pb, argv_ptr(box, 2)) in
  let pn = rd64le(pb + (ok & 0), 8) in
  (ok == 0 || pn < 1 || pn > 29) ? (let _w = fx_write(2, (sbase + 224), 38) in 2 + (_w & 0)) :
  let root = argc == 4 ? argv_ptr(box, 3) : (sbase + 64) in
  let jok = join_path(box, sbase + 9920, root, suite_rel(sbase, pn), path_buf) in
  let r1 = jok == 0 ? 10 :
           read_and_verify(sbase, box, sbase + 9280, sbase + 9100, sbase + 8320, sbase + 10000, sbase + 16384, sbase + 10720, path_buf, suite_size(pn), suite_sha(sbase, pn)) in
  let r = r1 != 0 ? r1 : run_selftest_empty_env(sbase, path_buf, sbase + 10260, sbase + 10340) in
  let fd = r == 0 ? 1 : 2 in
  let _0 = r == 0 ? fx_write(fd, (sbase + 560), 19) : fx_write(fd, (sbase + 584), 20) in
  let _1 = write_u64_d(fd, box + (_0 & 0), tmp, pn) in
  let _2 = fx_write(fd, (sbase + 608) + (_1 & 0), 11) in
  let _3 = wr_cstr(fd, box + (_2 & 0), reason_ptr(sbase, r)) in
  let _4 = fx_write(fd, (sbase + 624) + (_3 & 0), 3) in
  r == 0 ? (_4 & 0) : (3 + (_4 & 0));

effect(mmap, fs_ro, proc, read, write)
fn do_verify_all(sbase:int, argc:int) -> int =
  let box = sbase + 8192 in
  let tmp = sbase + 8256 in
  let vc = sbase + 10400 in
  let root = argc == 3 ? argv_ptr(box, 2) : (sbase + 64) in
  let _v0 = wr64le(vc, 0, sbase) in
  let _v1 = wr64le(vc + (_v0 & 0), 8, box) in
  let _v2 = wr64le(vc + (_v1 & 0), 16, sbase + 9280) in
  let _v3 = wr64le(vc + (_v2 & 0), 24, sbase + 9100) in
  let _v4 = wr64le(vc + (_v3 & 0), 32, sbase + 8320) in
  let _v5 = wr64le(vc + (_v4 & 0), 40, sbase + 10000) in
  let _v6 = wr64le(vc + (_v5 & 0), 48, sbase + 16384) in
  let _v7 = wr64le(vc + (_v6 & 0), 56, sbase + 10720) in
  let _v8 = wr64le(vc + (_v7 & 0), 64, sbase + 9400) in
  let _v9 = wr64le(vc + (_v8 & 0), 72, sbase + 9920) in
  let _va = wr64le(vc + (_v9 & 0), 80, root) in
  let _vb = wr64le(vc + (_va & 0), 88, sbase + 10260) in
  let _vc = wr64le(vc + (_vb & 0), 96, sbase + 10340) in
  let _vd = wr64le(vc + (_vc & 0), 104, 0) in
  let _ve = wr64le(vc + (_vd & 0), 112, 0) in
  let _vf = wr64le(vc + (_ve & 0), 120, 0) in
  let _vg = wr64le(vc + (_vf & 0), 128, 0) in
  let _vi = iterate(va_step, 29, vc + (_vg & 0)) in
  let passed = rd64le(vc + (_vi & 0), 104) in
  let failed = rd64le(vc, 112) in
  let fd = failed == 0 ? 1 : 2 in
  let _0 = failed == 0 ? fx_write(fd, (sbase + 632), 31) : fx_write(fd, (sbase + 664), 32) in
  let _1 = write_u64_d(fd, box + (_0 & 0), tmp, passed) in
  let _2 = fx_write(fd, (sbase + 704) + (_1 & 0), 10) in
  let _3 = write_u64_d(fd, box + (_2 & 0), tmp, failed) in
  let _4 = failed == 0 ? fx_write(fd, (sbase + 760) + (_3 & 0), 2) : (
    let _a = fx_write(fd, (sbase + 720) + (_3 & 0), 20) in
    let _b = write_u64_d(fd, box + (_a & 0), tmp, rd64le(vc, 120)) in
    let _c = fx_write(fd, (sbase + 744) + (_b & 0), 11) in
    let _d = wr_cstr(fd, box + (_c & 0), reason_ptr(sbase, rd64le(vc, 128))) in
    fx_write(fd, (sbase + 768) + (_d & 0), 3)
  ) in
  failed == 0 ? (_4 & 0) : (3 + (_4 & 0));

effect(mmap, fs_ro, proc, read, write)
fn main() -> int =
  let mem = sys_mmap_rw(262144) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 8192 in
  let sha_ctx = sbase + 9280 in
  let _sk = sha_init_k(sbase + 8400) in
  let _c0 = wr64le(sha_ctx + (_sk & 0), 0, sbase + 8400) in
  let _c1 = wr64le(sha_ctx + (_c0 & 0), 8, sbase + 8700) in
  let _c2 = wr64le(sha_ctx + (_c1 & 0), 16, sbase + 8768) in
  let _c3 = wr64le(sha_ctx + (_c2 & 0), 96, sbase + 9024) in
  let argc = count_argc(box + (_c3 & 0)) in
  argc < 2 ? (let _w = fx_write(2, (sbase + 144), 37) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  (c_streq(box, cmd, (sbase + 0)) != 0 && argc == 2) ? do_selftest(sbase) :
  (c_streq(box, cmd, (sbase + 16)) != 0 && argc == 4) ? do_check_file(sbase) :
  (c_streq(box, cmd, (sbase + 32)) != 0 && (argc == 3 || argc == 4)) ? do_verify_phase(sbase, argc) :
  (c_streq(box, cmd, (sbase + 48)) != 0 && (argc == 2 || argc == 3)) ? do_verify_all(sbase, argc) :
  (let _w = fx_write(2, (sbase + 184), 33) in 2 + (_w & 0));
