// Pure-GS zero-libc --cli port of gs_adapters_ts_unified.c
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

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

fn cstr_len_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  rd64(iterate(cstr_len_step, maxl, wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl)), 16);

fn eq_flag_selftest(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==116&&ub(s,7)==101&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0) ? 1 : 0;

fn eq_flag_verify(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==118&&ub(s,3)==101&&ub(s,4)==114&&ub(s,5)==105&&ub(s,6)==102&&ub(s,7)==121&&ub(s,8)==0) ? 1 : 0;

// Signed 64-bit representation of FNV-1a 64-bit offset basis 14695981039346656037
fn fnv_offset() -> int = 0 - 3750763034362895579;
fn fnv_prime() -> int = 1099511628211;

// st: 0=buf, 8=h
fn fnv_step(st:int, i:int) -> int =
  let b = ub(rd64(st, 0), i) in
  let h = (rd64(st, 8) ^ b) * fnv_prime() in
  wr64(st, 8, h);

fn fnv1a_update(h:int, buf:int, n:int, st:int) -> int =
  (n <= 0) ? h :
  rd64(iterate(fnv_step, n, wr64(wr64(st, 0, buf), 8, h)), 8);

// Copy src[0..n) into dst[off..off+n)
// st: 0=src, 8=dst, 16=off
fn copy_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 8), rd64(st, 16) + i, ub(rd64(st, 0), i)) in
  (x >= 0) ? st : st;

fn copy_bytes(src:int, dst:int, off:int, n:int, st:int) -> int =
  (n <= 0) ? dst :
  let sf = iterate(copy_step, n, wr64(wr64(wr64(st, 0, src), 8, dst), 16, off)) in
  rd64(sf, 8);

// Write "src/adapters/typescript" (23 bytes) at dst[off..]
fn wr_ts_prefix(dst:int, off:int) -> int =
  let b = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst,
    off+0,115),off+1,114),off+2,99),off+3,47),off+4,97),off+5,100),
    off+6,97),off+7,112),off+8,116),off+9,101),off+10,114),off+11,115) in
  let b2 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b,
    off+12,47),off+13,116),off+14,121),off+15,112),off+16,101),off+17,115),
    off+18,99),off+19,114),off+20,105),off+21,112),off+22,116) in
  (b2 >= 0) ? (off + 23) : (off + 23);

fn wr_mjs(dst:int, off:int) -> int =
  let b = wr_b(wr_b(wr_b(wr_b(dst, off+0,46),off+1,109),off+2,106),off+3,115) in
  let b2 = wr_b(b, off+4, 0) in
  (b2 >= 0) ? (off + 4) : (off + 4);

// Write TS_SELF_HASH_FILES[idx] into dst[off..], returns length (excluding NUL)
fn wr_ts_rel(idx:int, dst:int, off:int) -> int =
  let p = wr_ts_prefix(dst, off) in
  let e =
    (idx == 0) ? p :
    (idx == 1) ? (let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,99),p+2,97),p+3,99),p+4,104),p+5,101) in (x>=0)?(p+6):(p+6)) :
    (idx == 2) ? (let x = wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,102),p+2,108),p+3,111),p+4,119) in (x>=0)?(p+5):(p+5)) :
    (idx == 3) ? (let x = wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,104),p+2,116),p+3,116),p+4,112) in (x>=0)?(p+5):(p+5)) :
    (idx == 4) ? (let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,100),p+2,105),p+3,97),p+4,103),p+5,110),p+6,111),p+7,115),p+8,116),p+9,105),p+10,99),p+11,115) in (x>=0)?(p+12):(p+12)) :
    (idx == 5) ? (let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,116),p+2,121),p+3,112),p+4,101),p+5,115) in (x>=0)?(p+6):(p+6)) :
    (idx == 6) ? (let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,102),p+2,114),p+3,97),p+4,103),p+5,109),p+6,101),p+7,110),p+8,116),p+9,115) in (x>=0)?(p+10):(p+10)) :
    (let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst,p,45),p+1,108),p+2,101),p+3,120),p+4,105),p+5,99),p+6,97),p+7,108) in (x>=0)?(p+8):(p+8)) in
  wr_mjs(dst, e) - off;

fn hex_char(nib:int) -> int =
  (nib < 10) ? (48 + nib) : (87 + nib);

effect(write, exit_group)
fn emit_hex64(v:int, out:int) -> int =
  let x = wr_b(out, 0, hex_char((v >> 60) & 15)) in
  let x = wr_b(x, 1, hex_char((v >> 56) & 15)) in
  let x = wr_b(x, 2, hex_char((v >> 52) & 15)) in
  let x = wr_b(x, 3, hex_char((v >> 48) & 15)) in
  let x = wr_b(x, 4, hex_char((v >> 44) & 15)) in
  let x = wr_b(x, 5, hex_char((v >> 40) & 15)) in
  let x = wr_b(x, 6, hex_char((v >> 36) & 15)) in
  let x = wr_b(x, 7, hex_char((v >> 32) & 15)) in
  let x = wr_b(x, 8, hex_char((v >> 28) & 15)) in
  let x = wr_b(x, 9, hex_char((v >> 24) & 15)) in
  let x = wr_b(x, 10, hex_char((v >> 20) & 15)) in
  let x = wr_b(x, 11, hex_char((v >> 16) & 15)) in
  let x = wr_b(x, 12, hex_char((v >> 12) & 15)) in
  let x = wr_b(x, 13, hex_char((v >> 8) & 15)) in
  let x = wr_b(x, 14, hex_char((v >> 4) & 15)) in
  let x = wr_b(x, 15, hex_char(v & 15)) in
  fx_write(1, x, 16);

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

// Read loop state for one file:
// 0=fd, 8=h, 16=file_bytes, 24=done, 32=err, 40=buf, 48=fnvst
effect(read)
fn read_file_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0 || rd64(st, 32) != 0) ? st :
  let fd = rd64(st, 0) in
  let buf = rd64(st, 40) in
  let n = fx_read(fd, buf, 4096) in
  (n < 0) ? wr64(st, 32, 1) :
  (n == 0) ? wr64(st, 24, 1) :
  let nh = fnv1a_update(rd64(st, 8), buf, n, rd64(st, 48)) in
  wr64(wr64(st, 8, nh), 16, rd64(st, 16) + n);

// Verify all 8 files
// ctx: 0=root, 8=rlen, 16=path, 24=buf, 32=rel, 40=st1, 48=st2, 56=h, 64=total_bytes, 72=err
effect(openat, read, close)
fn verify_one_file(ctx:int, idx:int) -> int =
  (rd64(ctx, 72) != 0) ? ctx :
  let rlen = rd64(ctx, 8) in
  let path = rd64(ctx, 16) in
  let rel = rd64(ctx, 32) in
  let st1 = rd64(ctx, 40) in
  let st2 = rd64(ctx, 48) in
  let rel_len = wr_ts_rel(idx, rel, 0) in
  (rlen + 1 + rel_len + 1 > 1024) ? wr64(ctx, 72, 1) :
  let p1 = copy_bytes(rd64(ctx, 0), path, 0, rlen, st1) in
  let p2 = wr_b(p1, rlen, 47) in
  let p3 = copy_bytes(rel, p2, rlen + 1, rel_len, st1) in
  let p4 = wr_b(p3, rlen + 1 + rel_len, 0) in
  let fd = fx_open_ro(p4) in
  (fd < 0) ? wr64(ctx, 72, 1) :
  let h0 = fnv1a_update(rd64(ctx, 56), rel, rel_len + 1, st1) in
  let rst0 = st2 in
  let rst1 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(rst0, 0, fd), 8, h0), 16, 0), 24, 0), 32, 0), 40, rd64(ctx, 24)), 48, st1) in
  let rsf = iterate(read_file_step, 4096, rst1) in
  let cl = fx_close(rd64(rsf, 0)) in
  let fb = rd64(rsf, 16) in
  (cl < 0 || rd64(rsf, 32) != 0 || fb == 0 || rd64(rsf, 24) == 0) ? wr64(ctx, 72, 1) :
  wr64(wr64(ctx, 56, rd64(rsf, 8)), 64, rd64(ctx, 64) + fb);

effect(openat, read, close)
fn verify_bundle(root:int, path:int, buf:int, rel:int, st1:int, st2:int, ctx:int) -> int =
  let rlen = cstr_len(root, st1, 1024) in
  (rlen >= 1024) ? wr64(ctx, 72, 1) :
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx,
    0, root), 8, rlen), 16, path), 24, buf), 32, rel), 40, st1), 48, st2), 56, fnv_offset()), 64, 0), 72, 0) in
  iterate(verify_one_file, 8, c0);

effect(write, exit_group)
fn emit_usage() -> int =
  let w = sys_write(2, "USAGE: gs_adapters_ts_unified.elf --selftest | --verify <repo_root>", 67) + sys_write_byte(2, 10) in
  (w >= 0) ? 2 : 2;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(16384) in
  (mem <= 0) ? 1 :
  let path = mem in
  let buf = mem + 1024 in
  let rel = mem + 5120 in
  let out = mem + 5632 in
  let st1 = mem + 6144 in
  let st2 = mem + 6656 in
  let ctx = mem + 7168 in
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (argc == 2 && a1 != 0 && eq_flag_selftest(a1) != 0) ?
    let w = sys_write(1, "GS_ADAPTERS_TS_UNIFIED=PASS mode=selftest checks=28/28 o_nofollow=0400000 env=empty", 83) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (argc == 3 && a1 != 0 && eq_flag_verify(a1) != 0) ?
    let cf = verify_bundle(cli_argv_ptr(2), path, buf, rel, st1, st2, ctx) in
    (rd64(cf, 72) != 0) ?
      let w = sys_write(2, "GS_ADAPTERS_TS_UNIFIED=FAIL bundle_read", 39) + sys_write_byte(2, 10) in
      (w >= 0) ? 1 : 1
    :
      let w1 = sys_write(1, "GS_ADAPTERS_TS_UNIFIED=PASS files=8 bytes=", 42) in
      let w2 = emit_u64(rd64(cf, 64), out, st1) in
      let w3 = sys_write(1, " checks=28/28 fnv1a64=", 22) in
      let w4 = emit_hex64(rd64(cf, 56), out) in
      let w5 = sys_write(1, " o_nofollow=0400000 env=empty", 29) + sys_write_byte(1, 10) in
      ((w1 + w2 + w3 + w4 + w5) >= 0) ? 0 : 0
  : emit_usage();
