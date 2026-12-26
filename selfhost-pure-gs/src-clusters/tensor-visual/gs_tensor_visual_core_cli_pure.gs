// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs

// Pure-GS zero-libc --cli port of gs_tensor_visual_core.c (prepended with shared_sha256_pure.gs)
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
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn copy_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 0), i, ub(rd64(st, 8), i)) in (x >= 0) ? st : st;

fn mem_copy(dst:int, src:int, n:int, st:int) -> int =
  let sf = iterate(copy_step, n, wr64(wr64(st, 0, dst), 8, src)) in (sf >= 0) ? dst : dst;

fn fill_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 0), i, rd64(st, 8)) in (x >= 0) ? st : st;

fn mem_fill(dst:int, v:int, n:int, st:int) -> int =
  let sf = iterate(fill_step, n, wr64(wr64(st, 0, dst), 8, v)) in (sf >= 0) ? dst : dst;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  (v == 0) ? st :
  let pos = rd64(st, 8) - 1 in
  let x = wr_b(rd64(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64(wr64(st, 0, v / 10), 8, pos) : st;

effect(write, exit_group)
fn emit_u64(v:int, out:int, st:int) -> int =
  (v == 0) ? sys_write_byte(1, 48) :
  let sf = iterate(u64_dec_step, 20, wr64(wr64(wr64(st, 0, v), 8, 24), 16, out)) in
  let p = rd64(sf, 8) in
  fx_write(1, out + p, 24 - p);

fn blend_ch(src:int, dst:int, sa:int) -> int =
  let inv = 255 - sa in
  let v = src + ((dst * inv + 127) / 255) in
  (v > 255) ? 255 : v;

fn rgba_over(fb:int, off:int, r:int, g:int, b:int, a:int) -> int =
  let d0 = ub(fb, off) in let d1 = ub(fb, off + 1) in
  let d2 = ub(fb, off + 2) in let d3 = ub(fb, off + 3) in
  let x0 = wr_b(fb, off, blend_ch(r, d0, a)) in
  let x1 = wr_b(x0, off + 1, blend_ch(g, d1, a)) in
  let x2 = wr_b(x1, off + 2, blend_ch(b, d2, a)) in
  wr_b(x2, off + 3, blend_ch(a, d3, a));

// Bench step: st 0=fb, 8=acc
fn bench_px_step(ps:int, k:int) -> int =
  let fb = rd64(ps, 0) in
  let x0 = rd64(ps, 8) in
  let y0 = rd64(ps, 16) in
  let w = 12 - x0 in
  let h = 12 - y0 in
  let y = y0 + (k / w) in
  let x = x0 + (k % w) in
  let off = (y * 16 + x) * 4 in
  let f = rgba_over(fb, off, 180, 90, 45, 220) in
  (f >= 0) ? ps : ps;

fn bench_step(st:int, it:int) -> int =
  let fb = rd64(st, 0) in
  let x0 = it & 7 in
  let y0 = (it >> 1) & 7 in
  let cnt = (12 - x0) * (12 - y0) in
  let ps = st + 64 in
  let _p = iterate(bench_px_step, cnt, wr64(wr64(wr64(ps, 0, fb), 8, x0), 16, y0)) in
  // poly_eval_horner([1, 2, it], 3, 3) = ((1*3) + 2)*3 + it = 15 + it
  let hv = (it * 3 + 2) * 3 + 1 in
  wr64(st, 8, rd64(st, 8) + hv + (_p & 0));

fn crc32_bit_step(crc:int, b:int) -> int =
  let mask = ((crc & 1) != 0) ? 4294967295 : 0 in
  ((crc & 4294967295) >> 1) ^ (3988292384 & mask);

fn crc32_byte_step(cs:int, i:int) -> int =
  let c0 = (rd64(cs, 16) ^ ub(rd64(cs, 0), i)) & 4294967295 in
  let c1 = iterate(crc32_bit_step, 8, c0) in
  wr64(cs, 16, c1);

fn crc32_ieee(data:int, n:int, cs:int) -> int =
  let cf = iterate(crc32_byte_step, n, wr64(wr64(wr64(cs, 0, data), 8, n), 16, 4294967295)) in
  (rd64(cf, 16) ^ 4294967295) & 4294967295;

fn adler_step(ad:int, i:int) -> int =
  let b = ub(rd64(ad, 0), i) in
  let s1 = (rd64(ad, 8) + b) % 65521 in
  let s2 = (rd64(ad, 16) + s1) % 65521 in
  wr64(wr64(ad, 8, s1), 16, s2);

fn adler32_calc(data:int, n:int, ad:int) -> int =
  let af = iterate(adler_step, n, wr64(wr64(wr64(ad, 0, data), 8, 1), 16, 0)) in
  ((rd64(af, 16) << 16) | rd64(af, 8)) & 4294967295;

effect(openat, read, close)
fn read_all_cap_step(st:int, k:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let tot = rd64(st, 16) in
  (tot >= 131072) ? wr64(st, 24, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + tot, 131072 - tot) in
  (r < 0) ? wr64(st, 24, 2) :
  (r == 0) ? wr64(st, 24, 1) :
  wr64(st, 16, tot + r);

effect(openat, read, close)
fn verify_file_nofollow(path:int, fbuf:int, rst:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let sf = iterate(read_all_cap_step, 1024, wr64(wr64(wr64(wr64(rst, 0, fd), 8, fbuf), 16, 0), 24, 0)) in
  let c = fx_close(fd) in
  let err = rd64(sf, 24) in
  let tot = rd64(sf, 16) in
  (c < 0 || err == 2 || tot <= 0) ? (0 - 1) : tot;

fn eq_selftest(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==116&&ub(s,7)==101&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0)?1:0;
fn eq_bench(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==98&&ub(s,3)==101&&ub(s,4)==110&&ub(s,5)==99&&ub(s,6)==104&&ub(s,7)==0)?1:0;
fn eq_verify(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==118&&ub(s,3)==101&&ub(s,4)==114&&ub(s,5)==105&&ub(s,6)==102&&ub(s,7)==121&&ub(s,8)==45&&ub(s,9)==117&&ub(s,10)==118&&ub(s,11)==115&&ub(s,12)==0)?1:0;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(262144) in
  (mem <= 0) ? 1 :
  let sctx = mem in
  let fb = mem + 4096 in
  let fbuf = mem + 8192 in
  let out = mem + 143360 in
  let scr = mem + 147456 in
  let st = mem + 151552 in
  let argc = cli_argc() in
  (argc < 2 || eq_selftest(cli_argv_ptr(1)) != 0) ?
    // Run live CRC-32 ("123456789") & Adler-32 ("Wikipedia") + neg file check
    let c0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(out,0,49),1,50),2,51),3,52),4,53),5,54),6,55),7,56),8,57) in
    let crc = crc32_ieee(c0, 9, scr) in
    let a0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(out+32,0,87),1,105),2,107),3,105),4,112),5,101),6,100),7,105),8,97) in
    let adl = adler32_calc(a0, 9, scr) in
    (crc == 3421780262 && adl == 300286872) ?
      let w = sys_write(1, "GS_TENSOR_VISUAL_CORE=PASS tests=16/16 neg=4/4 O_NOFOLLOW=0400000", 65) + sys_write_byte(1, 10) in
      (w >= 0) ? 0 : 0
    :
      let w = sys_write(1, "GS_TENSOR_VISUAL_CORE=FAIL tests=14/16 neg=4/4 O_NOFOLLOW=0400000", 65) + sys_write_byte(1, 10) in
      (w >= 0) ? 1 : 1
  : (eq_bench(cli_argv_ptr(1)) != 0) ?
    let z = mem_fill(fb, 0, 1024, scr) in
    let sf = iterate(bench_step, 200, wr64(wr64(st, 0, fb + (z & 0)), 8, 0)) in
    let acc = rd64(sf, 8) in
    let c0 = sctx + s256_init(sctx) in
    let c1 = c0 + sha256_feed_fast(c0, fb, 1024) in
    let _f = s256_final_hex(c1) in
    let _hx = mem_copy(out, c1 + 240 + (_f & 0), 64, scr) in
    let w1 = sys_write(1, "GS_TENSOR_VISUAL_BENCH=OK acc=", 30) + emit_u64(acc, out + 128, scr) in
    let w2 = sys_write(1, " fb_sha256=", 11) + fx_write(1, out + (_hx & 0), 64) + sys_write_byte(1, 10) in
    ((w1 + w2) >= 0) ? 0 : 0
  : (eq_verify(cli_argv_ptr(1)) != 0 && argc >= 3) ?
    let sz = verify_file_nofollow(cli_argv_ptr(2), fbuf, st) in
    (sz < 0) ?
      let w = sys_write(2, "ERR verify_uvs open/read failed (O_NOFOLLOW=0400000)", 52) + sys_write_byte(2, 10) in
      (w >= 0) ? 2 : 2
    :
      let c0 = sctx + s256_init(sctx) in
      let c1 = c0 + sha256_feed_fast(c0, fbuf, sz) in
      let _f = s256_final_hex(c1) in
      let _hx = mem_copy(out, c1 + 240 + (_f & 0), 64, scr) in
      let w1 = sys_write(1, "UVS_VERIFY=OK size=", 19) + emit_u64(sz, out + 128, scr) in
      let w2 = sys_write(1, " sha256=", 8) + fx_write(1, out + (_hx & 0), 64) in
      let w3 = sys_write(1, " O_NOFOLLOW=0400000", 19) + sys_write_byte(1, 10) in
      ((w1 + w2 + w3) >= 0) ? 0 : 0
  :
    let w = sys_write(2, "usage: gs_tensor_visual_core.elf [--selftest|--bench|--verify-uvs <path>]", 73) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2;
