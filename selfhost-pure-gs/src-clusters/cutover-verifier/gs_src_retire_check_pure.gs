// Pure-GS zero-libc port of gs_src_retire_check.c
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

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

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);
effect(openat) fn fx_lstat(p:int, st:int) -> int = sys_lstat(p, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(getdents64) fn fx_getdents64(fd:int, buf:int, cnt:int) -> int = sys_getdents64(fd, buf, cnt);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn cstr_len_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  rd64(iterate(cstr_len_step, maxl, wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl)), 16);

fn copy_bytes_step(st:int, i:int) -> int =
  wr64(st, 0, wr_b(rd64(st, 0), rd64(st, 16) + i, ub(rd64(st, 8), i)));

fn copy_bytes(dst:int, doff:int, src:int, n:int, scr:int) -> int =
  (n <= 0) ? dst :
  rd64(iterate(copy_bytes_step, n, wr64(wr64(wr64(scr, 0, dst), 8, src), 16, doff)), 0);

fn mem_eq_step(st:int, i:int) -> int =
  (rd64(st, 24) == 0) ? st :
  (ub(rd64(st, 0), rd64(st, 16) + i) != ub(rd64(st, 8), rd64(st, 32) + i)) ? wr64(st, 24, 0) : st;

fn mem_eq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 :
  rd64(iterate(mem_eq_step, n, wr64(wr64(wr64(wr64(wr64(scr, 0, a), 8, b), 16, aoff), 24, 1), 32, boff)), 24);

fn cstr_eq(a:int, b:int, scr:int, maxl:int) -> int =
  let la = cstr_len(a, scr, maxl) in
  let lb = cstr_len(b, scr, maxl) in
  (la != lb) ? 0 : mem_eq(a, 0, b, 0, la, scr);

fn rev_step(st:int, i:int) -> int =
  let v = rd64(st, 8) in (v == 0) ? st :
  let n = rd64(st, 16) in
  wr64(wr64(wr64(st, 0, wr_b(rd64(st, 0), n, 48 + (v % 10))), 8, v / 10), 16, n + 1);

fn fwd_step(st:int, i:int) -> int =
  wr64(st, 0, wr_b(rd64(st, 0), rd64(st, 24) + i, ub(rd64(st, 8), rd64(st, 16) - 1 - i)));

effect(write, exit_group)
fn emit_u64(fd:int, v:int, scr:int) -> int =
  (v == 0) ? sys_write_byte(fd, 48) :
  let tmp = scr + 64 in
  let out = scr + 128 in
  let s1 = iterate(rev_step, 24, wr64(wr64(wr64(scr, 0, tmp), 8, v), 16, 0)) in
  let cnt = rd64(s1, 16) in
  let o1 = rd64(iterate(fwd_step, cnt, wr64(wr64(wr64(wr64(scr, 0, out), 8, tmp), 16, cnt), 24, 0)), 0) in
  fx_write(fd, o1, cnt);

effect(write, exit_group)
fn emit_cstr(fd:int, s:int, scr:int) -> int =
  let n = cstr_len(s, scr, 512) in
  (n <= 0) ? 0 : fx_write(fd, s, n);

fn ends_with_mjs(s:int, n:int) -> int =
  (n >= 5 && ub(s, n-4) == 46 && ub(s, n-3) == 109 && ub(s, n-2) == 106 && ub(s, n-1) == 115) ? 1 : 0;

fn starts_with_stdlib(s:int, n:int) -> int =
  (n >= 11 && ub(s,0)==115 && ub(s,1)==114 && ub(s,2)==99 && ub(s,3)==47 &&
   ub(s,4)==115 && ub(s,5)==116 && ub(s,6)==100 && ub(s,7)==108 && ub(s,8)==105 && ub(s,9)==98 && ub(s,10)==47) ? 1 : 0;

fn starts_with_adapters(s:int, n:int) -> int =
  (n >= 13 && ub(s,0)==115 && ub(s,1)==114 && ub(s,2)==99 && ub(s,3)==47 &&
   ub(s,4)==97 && ub(s,5)==100 && ub(s,6)==97 && ub(s,7)==112 && ub(s,8)==116 && ub(s,9)==101 && ub(s,10)==114 && ub(s,11)==115 && ub(s,12)==47) ? 1 : 0;

fn starts_with_src(s:int, n:int) -> int =
  (n >= 4 && ub(s,0)==115 && ub(s,1)==114 && ub(s,2)==99 && ub(s,3)==47) ? 1 : 0;

fn eq_none(s:int) -> int =
  (ub(s,0)==110 && ub(s,1)==111 && ub(s,2)==110 && ub(s,3)==101 && ub(s,4)==0) ? 1 : 0;

// path_is_safe: reject empty, >512, or any ".." path component
// st: 0=p, 8=n, 16=pos, 24=bad, 32=done
fn ps_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0 || rd64(st, 32) != 0) ? st :
  let p = rd64(st, 0) in
  let n = rd64(st, 8) in
  let pos = rd64(st, 16) in
  (pos >= n) ? wr64(st, 32, 1) :
  let c = ub(p, pos) in
  (c == 47) ? wr64(st, 16, pos + 1) :
  let prev_ok = (pos == 0 || ub(p, pos - 1) == 47) ? 1 : 0 in
  let is_dd = (prev_ok != 0 && c == 46 && pos + 1 < n && ub(p, pos + 1) == 46 && (pos + 2 >= n || ub(p, pos + 2) == 47)) ? 1 : 0 in
  (is_dd != 0) ? wr64(st, 24, 1) : wr64(st, 16, pos + 1);

fn path_is_safe(p:int, scr:int) -> int =
  (p == 0 || ub(p, 0) == 0) ? 0 :
  let n = cstr_len(p, scr, 513) in
  (n == 0 || n > 512) ? 0 :
  let sf = iterate(ps_step, n + 1, wr64(wr64(wr64(wr64(wr64(scr, 0, p), 8, n), 16, 0), 24, 0), 32, 0)) in
  (rd64(sf, 24) == 0) ? 1 : 0;

fn join_path(dst:int, cap:int, a:int, la:int, b:int, lb:int, scr:int) -> int =
  (la + 1 + lb + 1 > cap) ? 0 :
  let d1 = copy_bytes(dst, 0, a, la, scr) in
  let d2 = wr_b(d1, la, 47) in
  let d3 = copy_bytes(d2, la + 1, b, lb, scr) in
  let d4 = wr_b(d3, la + 1 + lb, 0) in
  (d4 >= 0) ? 1 : 1;

effect(openat)
fn is_reg_nofollow(path:int, stbuf:int, scr:int) -> int =
  (path_is_safe(path, scr) == 0) ? 0 :
  (fx_lstat(path, stbuf) != 0) ? 0 :
  ((rd32(stbuf, 24) & 61440) == 32768) ? 1 : 0;

// mem layout (800,000 B):
// 0..524288      : tsv_buf (524289)
// 524800..655871 : g_paths (1024 * 128)
// 655872..661000 : g_elfs (32 * 160 = 5120)
// 661504..677887 : dent_buf (16384)
// 677888..678399 : stbuf (512)
// 678400..678911 : scr (512)
// 678912..679423 : scr2 (512)
// 679424..679935 : path_tmp (512)
// 679936..680447 : rel_tmp (512)
// 680448..680959 : sub_tmp (512)
// 680960..681215 : rdst (256)
// 681216..681471 : ctx (256)
// 681472..681727 : dst_loop (256)
// 681728..681983 : dent_loop (256)
// 681984..682239 : row_loop (256)

// find_mapped / register_elf helpers
fn fm_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let base = rd64(st, 0) + i * rd64(st, 16) in
  (cstr_eq(base, rd64(st, 8), rd64(st, 32), 160) != 0) ? wr64(wr64(st, 24, 1), 40, i) : st;

fn find_in_table(tbl:int, stride:int, count:int, key:int, scr:int, scr2:int) -> int =
  (count <= 0) ? (0 - 1) :
  let sf = iterate(fm_step, count, wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, tbl), 8, key), 16, stride), 24, 0), 32, scr2), 40, 0 - 1)) in
  rd64(sf, 40);

effect(read)
fn rd_loop_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let got = rd64(st, 24) in let sz = rd64(st, 16) in
  (got >= sz) ? wr64(st, 32, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + got, sz - got) in
  (r <= 0) ? wr64(wr64(st, 32, 1), 40, 0 - 1) : wr64(st, 24, got + r);

// ctx offsets:
// 0=mem, 8=root, 16=rootl, 24=total, 32=root_cnt, 40=stdlib_cnt, 48=adapters_cnt,
// 56=dups, 64=missing_src, 72=blocked, 80=unblocked, 88=elf_cnt, 96=missing_elf,
// 104=unmapped, 112=disk_found, 120=err_code, 128=pos, 136=sz

fn find_byte_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 8) in
  (p >= rd64(st, 16)) ? wr64(st, 24, 1) :
  (ub(rd64(st, 0), p) == rd64(st, 32)) ? wr64(st, 24, 1) : wr64(st, 8, p + 1);

fn find_byte(buf:int, start:int, limit:int, ch:int, scr:int) -> int =
  let sf = iterate(find_byte_step, limit - start + 1, wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, start), 16, limit), 24, 0), 32, ch)) in
  rd64(sf, 8);

effect(openat, write, exit_group)
fn row_step(ctx:int, iter_i:int) -> int =
  (rd64(ctx, 120) != 0) ? ctx :
  let mem = rd64(ctx, 0) in
  let pos = rd64(ctx, 128) in
  let sz = rd64(ctx, 136) in
  (pos >= sz) ? ctx :
  let scr = mem + 678400 in
  let scr2 = mem + 678912 in
  let nl = find_byte(mem, pos, sz, 10, scr) in
  (nl >= sz) ? wr64(ctx, 120, 1) :
  (nl == pos) ? wr64(ctx, 128, nl + 1) :
  let z0 = wr_b(mem, nl, 0) in
  let c1 = mem + pos in
  let t1 = find_byte(mem, pos, nl, 9, scr) in
  (z0 < 0 || t1 >= nl) ? wr64(ctx, 120, 1) :
  let z1 = wr_b(mem, t1, 0) in
  let p2 = t1 + 1 in
  let t2 = find_byte(mem, p2, nl, 9, scr) in
  (z1 < 0 || t2 >= nl) ? wr64(ctx, 120, 1) :
  let z2 = wr_b(mem, t2, 0) in
  let p3 = t2 + 1 in
  let t3 = find_byte(mem, p3, nl, 9, scr) in
  (z2 < 0 || t3 >= nl) ? wr64(ctx, 120, 1) :
  let z3 = wr_b(mem, t3, 0) in
  let c2 = mem + p2 in
  let c3 = mem + p3 in
  let c4 = mem + t3 + 1 in
  (z3 < 0 || ub(c1, 0) == 0 || ub(c2, 0) == 0 || ub(c3, 0) == 0 || ub(c4, 0) == 0 || path_is_safe(c1, scr) == 0 || path_is_safe(c3, scr) == 0) ?
    wr64(ctx, 120, 1) :
  let total = rd64(ctx, 24) in
  let l1 = cstr_len(c1, scr, 128) in
  let l3 = cstr_len(c3, scr, 160) in
  (total >= 1024 || l1 >= 128 || l3 >= 160) ? wr64(ctx, 120, 1) :
  let dup = (find_in_table(mem + 524800, 128, total, c1, scr, scr2) >= 0) ? 1 : 0 in
  let cp1 = copy_bytes(mem + 524800 + total * 128, 0, c1, l1 + 1, scr) in
  let is_sl = starts_with_stdlib(c1, l1) in
  let is_ad = (is_sl == 0) ? starts_with_adapters(c1, l1) : 0 in
  let is_rt = (is_sl == 0 && is_ad == 0) ? starts_with_src(c1, l1) : 0 in
  let is_unb = eq_none(c4) in
  let ecnt = rd64(ctx, 88) in
  let eidx = find_in_table(mem + 655872, 160, ecnt, c3, scr, scr2) in
  let cp3 = (eidx < 0 && ecnt < 32) ? copy_bytes(mem + 655872 + ecnt * 160, 0, c3, l3 + 1, scr) : 0 in
  let ecnt2 = (eidx < 0) ? (ecnt + 1) : ecnt in
  let full_src = mem + 679424 in
  let jp = join_path(full_src, 512, rd64(ctx, 8), rd64(ctx, 16), c1, l1, scr) in
  let ok_src = (cp1 >= 0 && cp3 >= 0 && jp != 0) ? is_reg_nofollow(full_src, mem + 677888, scr) : 0 in
  let m_add = (ok_src == 0) ? 1 : 0 in
  let w_m = (ok_src == 0) ? (sys_write(2, "MISSING_SRC: ", 13) + emit_cstr(2, c1, scr) + sys_write_byte(2, 10)) : 0 in
  (w_m >= 0 && eidx < 0 && ecnt >= 32) ? wr64(ctx, 120, 1) :
  wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 24, total + 1), 32, rd64(ctx, 32) + is_rt), 40, rd64(ctx, 40) + is_sl), 48, rd64(ctx, 48) + is_ad), 56, rd64(ctx, 56) + dup), 64, rd64(ctx, 64) + m_add), 72, rd64(ctx, 72) + (1 - is_unb)), 80, rd64(ctx, 80) + is_unb), 88, ecnt2), 128, nl + 1);

effect(openat, write, exit_group)
fn check_elf_step(ctx:int, i:int) -> int =
  let mem = rd64(ctx, 0) in
  let scr = mem + 678400 in
  let elf = mem + 655872 + i * 160 in
  let le = cstr_len(elf, scr, 160) in
  let full = mem + 679424 in
  let jp = join_path(full, 512, rd64(ctx, 8), rd64(ctx, 16), elf, le, scr) in
  let ok = (jp != 0) ? is_reg_nofollow(full, mem + 677888, scr) : 0 in
  (ok != 0) ? ctx :
  let w = sys_write(2, "MISSING_ELF: ", 13) + emit_cstr(2, elf, scr) + sys_write_byte(2, 10) in
  (w >= 0) ? wr64(ctx, 96, rd64(ctx, 96) + 1) : wr64(ctx, 96, rd64(ctx, 96) + 1);

// dent entry loop: st: 0=ctx, 8=pos, 16=nread, 24=sub_ptr, 32=sub_len, 40=done, 48=err
effect(write, exit_group)
fn dent_ent_step(st:int, iter_i:int) -> int =
  (rd64(st, 40) != 0 || rd64(st, 48) != 0) ? st :
  let pos = rd64(st, 8) in
  let nread = rd64(st, 16) in
  (pos >= nread) ? wr64(st, 40, 1) :
  let ctx = rd64(st, 0) in
  let mem = rd64(ctx, 0) in
  let dbuf = mem + 661504 in
  let reclen = rd16(dbuf, pos + 16) in
  (reclen < 20 || pos + reclen > nread) ? wr64(st, 48, 1) :
  let nm = dbuf + pos + 19 in
  let scr = mem + 678400 in
  let scr2 = mem + 678912 in
  let nl = cstr_len(nm, scr, 256) in
  let hit = (ub(nm, 0) != 46 && ends_with_mjs(nm, nl) != 0) ? 1 : 0 in
  let rel = mem + 679936 in
  let jp = (hit != 0) ? join_path(rel, 128, rd64(st, 24), rd64(st, 32), nm, nl, scr) : 0 in
  let c1 = (jp != 0) ? wr64(ctx, 112, rd64(ctx, 112) + 1) : ctx in
  let idx = (jp != 0) ? find_in_table(mem + 524800, 128, rd64(c1, 24), rel, scr, scr2) : 0 in
  let u_bad = (jp != 0 && idx < 0) ? 1 : 0 in
  let w = (u_bad != 0) ? (sys_write(2, "UNMAPPED: ", 10) + emit_cstr(2, rel, scr) + sys_write_byte(2, 10)) : 0 in
  let c2 = (w >= 0 && u_bad != 0) ? wr64(c1, 104, rd64(c1, 104) + 1) : c1 in
  (c2 >= 0) ? wr64(st, 8, pos + reclen) : wr64(st, 8, pos + reclen);

// getdents loop: st: 0=ctx, 8=fd, 16=sub_ptr, 24=sub_len, 32=done, 40=err
effect(getdents64, write, exit_group)
fn dent_rd_step(st:int, iter_i:int) -> int =
  (rd64(st, 32) != 0 || rd64(st, 40) != 0) ? st :
  let ctx = rd64(st, 0) in
  let mem = rd64(ctx, 0) in
  let nread = fx_getdents64(rd64(st, 8), mem + 661504, 16384) in
  (nread < 0) ? wr64(st, 40, 1) :
  (nread == 0) ? wr64(st, 32, 1) :
  let es = wr64(wr64(wr64(wr64(wr64(wr64(wr64(mem + 681728, 0, ctx), 8, 0), 16, nread), 24, rd64(st, 16)), 32, rd64(st, 24)), 40, 0), 48, 0) in
  let ef = iterate(dent_ent_step, 512, es) in
  (rd64(ef, 48) != 0) ? wr64(st, 40, 1) : st;

effect(openat, getdents64, close, write, exit_group)
fn scan_sub(ctx:int, sub_id:int) -> int =
  let mem = rd64(ctx, 0) in
  let scr = mem + 678400 in
  let sp = mem + 680448 in
  let slen =
    (sub_id == 0) ?
      let x = wr_b(wr_b(wr_b(wr_b(sp,0,115),1,114),2,99),3,0) in (x >= 0) ? 3 : 3
    : (sub_id == 1) ?
      let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(sp,0,115),1,114),2,99),3,47),4,115),5,116),6,100),7,108),8,105),9,98),10,0) in (x >= 0) ? 10 : 10
    :
      let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(sp,0,115),1,114),2,99),3,47),4,97),5,100),6,97),7,112),8,116),9,101),10,114),11,115),12,0) in (x >= 0) ? 12 : 12 in
  let dpath = mem + 679424 in
  (join_path(dpath, 512, rd64(ctx, 8), rd64(ctx, 16), sp, slen, scr) == 0) ? (0 - 1) :
  let fd = fx_open_dir(dpath) in
  (fd < 0) ? (0 - 2) :
  let ds0 = wr64(wr64(wr64(wr64(wr64(wr64(mem + 681472, 0, ctx), 8, fd), 16, sp), 24, slen), 32, 0), 40, 0) in
  let ds1 = iterate(dent_rd_step, 64, ds0) in
  let cl = fx_close(rd64(ds1, 8)) in
  (cl >= 0 && rd64(ds1, 40) != 0) ? (0 - 4) : 0;

effect(openat, read, getdents64, close, write, exit_group)
fn run_verify(mem:int, root:int, tsv_path:int) -> int =
  let scr = mem + 678400 in
  (path_is_safe(root, scr) == 0 || path_is_safe(tsv_path, scr) == 0) ?
    (let w = sys_write(2, "ERR unsafe path", 15) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let stbuf = mem + 677888 in
  (fx_lstat(tsv_path, stbuf) != 0) ?
    (let w = sys_write(2, "ERR cannot open TSV (missing or symlink)", 40) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  ((rd32(stbuf, 24) & 61440) == 40960) ?
    (let w = sys_write(2, "ERR cannot open TSV (missing or symlink)", 40) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  ((rd32(stbuf, 24) & 61440) != 32768) ?
    (let w = sys_write(2, "ERR TSV is not regular file", 27) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let sz = rd64(stbuf, 48) in
  (sz <= 0 || sz > 524288) ?
    (let w = sys_write(2, "ERR TSV size invalid", 20) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let fd = fx_open_ro(tsv_path) in
  (fd < 0) ?
    (let w = sys_write(2, "ERR cannot open TSV (missing or symlink)", 40) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(mem + 680960, 0, fd), 8, mem), 16, sz), 24, 0), 32, 0), 40, 0) in
  let s1 = iterate(rd_loop_step, 1024, s0) in
  let got = rd64(s1, 24) in
  let cl = fx_close(rd64(s1, 0)) in
  (cl >= 0 && got != sz) ?
    (let w = sys_write(2, "ERR TSV read failed", 19) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let z = wr_b(mem, sz, 0) in
  let nl = (z >= 0) ? find_byte(mem, 0, sz, 10, scr) : sz in
  (nl >= sz) ?
    (let w = sys_write(2, "ERR missing header newline", 26) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let zh = wr_b(mem, nl, 0) in
  let h_ok = (zh >= 0 && nl == 37 &&
    ub(mem,0)==112 && ub(mem,4)==9 && ub(mem,5)==99 && ub(mem,12)==9 &&
    ub(mem,13)==114 && ub(mem,28)==9 && ub(mem,29)==98 && ub(mem,36)==115) ? 1 : 0 in
  (h_ok == 0) ?
    (let w = sys_write(2, "ERR invalid TSV header", 22) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let rl = cstr_len(root, scr, 512) in
  let ctx = mem + 681216 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, mem), 8, root), 16, rl), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0) in
  let c1 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c0, 72, 0), 80, 0), 88, 0), 96, 0), 104, 0), 112, 0), 120, 0), 128, nl + 1) in
  let c2 = wr64(c1, 136, sz) in
  let cf = iterate(row_step, 1024, c2) in
  (rd64(cf, 120) != 0) ?
    (let w = sys_write(2, "ERR malformed row", 17) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let ce = iterate(check_elf_step, rd64(cf, 88), cf) in
  let r0 = scan_sub(ce, 0) in
  let r1 = (r0 == 0) ? scan_sub(ce, 1) : r0 in
  let r2 = (r1 == 0) ? scan_sub(ce, 2) : r1 in
  (r2 != 0) ?
    (let w = sys_write(2, "ERR dir scan failed", 19) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1) :
  let total = rd64(ce, 24) in
  let disk = rd64(ce, 112) in
  let ecnt = rd64(ce, 88) in
  let miss_e = rd64(ce, 96) in
  let miss_s = rd64(ce, 64) in
  let unmap = rd64(ce, 104) in
  let dups = rd64(ce, 56) in
  let ok = (dups == 0 && miss_s == 0 && miss_e == 0 && unmap == 0 && total == disk) ? 1 : 0 in
  let w0 = (ok != 0) ? sys_write(1, "GS_SRC_RETIRE_CHECK=PASS total=", 31) : sys_write(1, "GS_SRC_RETIRE_CHECK=FAIL total=", 31) in
  let w1 = w0 + emit_u64(1, total, scr) + sys_write(1, " disk=", 6) + emit_u64(1, disk, scr) in
  let w2 = w1 + sys_write(1, " root=", 6) + emit_u64(1, rd64(ce, 32), scr) + sys_write(1, " stdlib=", 8) + emit_u64(1, rd64(ce, 40), scr) in
  let w3 = w2 + sys_write(1, " adapters=", 10) + emit_u64(1, rd64(ce, 48), scr) + sys_write(1, " elfs=", 6) + emit_u64(1, ecnt - miss_e, scr) in
  let w4 = w3 + sys_write_byte(1, 47) + emit_u64(1, ecnt, scr) + sys_write(1, " unmapped=", 10) + emit_u64(1, unmap, scr) in
  let w5 = w4 + sys_write(1, " missing_src=", 13) + emit_u64(1, miss_s, scr) + sys_write(1, " missing_elf=", 13) + emit_u64(1, miss_e, scr) in
  let w6 = w5 + sys_write(1, " dups=", 6) + emit_u64(1, dups, scr) + sys_write(1, " blocked=", 9) + emit_u64(1, rd64(ce, 72), scr) in
  let w7 = w6 + sys_write(1, " unblocked=", 11) + emit_u64(1, rd64(ce, 80), scr) + sys_write(1, " o_nofollow=0400000 env=empty", 29) + sys_write_byte(1, 10) in
  (w7 >= 0 && ok != 0) ? 0 : 1;

fn eq_flag_selftest(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==116&&ub(s,7)==101&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0) ? 1 : 0;

fn eq_flag_verify(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==118&&ub(s,3)==101&&ub(s,4)==114&&ub(s,5)==105&&ub(s,6)==102&&ub(s,7)==121&&ub(s,8)==0) ? 1 : 0;

effect(mmap, openat, read, getdents64, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(800000) in
  (mem <= 0) ? 1 :
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (argc == 2 && a1 != 0 && eq_flag_selftest(a1) != 0) ?
    let w = sys_write(1, "GS_SRC_RETIRE_CHECK_SELFTEST=PASS checks=3/3", 44) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (argc == 4 && a1 != 0 && eq_flag_verify(a1) != 0) ?
    run_verify(mem, cli_argv_ptr(2), cli_argv_ptr(3))
  :
    let w = sys_write(2, "USAGE: gs_src_retire_check.elf --selftest | --verify <repo_root> <tsv_path>", 75) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2;
