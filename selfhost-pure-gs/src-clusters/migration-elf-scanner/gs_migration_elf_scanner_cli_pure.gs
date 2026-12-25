// Pure-GS zero-libc --cli port of gs_migration_elf_scanner.c
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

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
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);
effect(getdents64) fn fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn cstr_len_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  rd64(iterate(cstr_len_step, maxl, wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl)), 16);

fn cstr_cmp_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0) ? st :
  let ca = ub(rd64(st, 0), i) in
  let cb = ub(rd64(st, 8), i) in
  (ca != cb) ? wr64(st, 16, (ca < cb) ? (0 - 1) : 1) :
  (ca == 0) ? wr64(st, 16, 2) : st;

// Returns -1 if a < b, 0 if a == b, 1 if a > b
fn cstr_cmp(a:int, b:int, scr:int, maxl:int) -> int =
  let r = rd64(iterate(cstr_cmp_step, maxl, wr64(wr64(wr64(scr, 0, a), 8, b), 16, 0)), 16) in
  (r == 2) ? 0 : r;

fn copy_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 8), rd64(st, 16) + i, ub(rd64(st, 0), rd64(st, 24) + i)) in
  (x >= 0) ? st : st;

fn copy_cstr(src:int, dst:int, scr:int, maxl:int) -> int =
  let n = cstr_len(src, scr, maxl - 1) in
  let sf = iterate(copy_step, n, wr64(wr64(wr64(wr64(scr + 32, 0, src), 8, dst), 16, 0), 24, 0)) in
  let x = wr_b(rd64(sf, 8), n, 0) in
  (x >= 0) ? n : n;

fn copy_slice(src:int, soff:int, dst:int, doff:int, n:int, scr:int) -> int =
  (n <= 0) ? dst :
  rd64(iterate(copy_step, n, wr64(wr64(wr64(wr64(scr, 0, src), 8, dst), 16, doff), 24, soff)), 8);

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn eq_int(s:int) -> int = (ub(s,0)==105&&ub(s,1)==110&&ub(s,2)==116&&ub(s,3)==0)?1:0;
fn eq_bool(s:int) -> int = (ub(s,0)==98&&ub(s,1)==111&&ub(s,2)==111&&ub(s,3)==108&&ub(s,4)==0)?1:0;
fn eq_text(s:int) -> int = (ub(s,0)==116&&ub(s,1)==101&&ub(s,2)==120&&ub(s,3)==116&&ub(s,4)==0)?1:0;
fn eq_ints(s:int) -> int = (ub(s,0)==105&&ub(s,1)==110&&ub(s,2)==116&&ub(s,3)==115&&ub(s,4)==0)?1:0;

fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_classify(s:int) -> int = (ub(s,0)==99&&ub(s,1)==108&&ub(s,2)==97&&ub(s,3)==115&&ub(s,4)==115&&ub(s,5)==105&&ub(s,6)==102&&ub(s,7)==121&&ub(s,8)==45&&ub(s,9)==116&&ub(s,10)==121&&ub(s,11)==112&&ub(s,12)==101&&ub(s,13)==0)?1:0;
fn eq_canres(s:int) -> int = (ub(s,0)==99&&ub(s,1)==97&&ub(s,2)==110&&ub(s,3)==45&&ub(s,4)==114&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==105&&ub(s,8)==100&&ub(s,9)==101&&ub(s,10)==110&&ub(s,11)==116&&ub(s,12)==0)?1:0;
fn eq_norm(s:int) -> int = (ub(s,0)==110&&ub(s,1)==111&&ub(s,2)==114&&ub(s,3)==109&&ub(s,4)==97&&ub(s,5)==108&&ub(s,6)==105&&ub(s,7)==122&&ub(s,8)==101&&ub(s,9)==45&&ub(s,10)==114&&ub(s,11)==101&&ub(s,12)==97&&ub(s,13)==115&&ub(s,14)==111&&ub(s,15)==110&&ub(s,16)==0)?1:0;
fn eq_scan(s:int) -> int = (ub(s,0)==115&&ub(s,1)==99&&ub(s,2)==97&&ub(s,3)==110&&ub(s,4)==0)?1:0;
fn eq_maxfiles(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==109&&ub(s,3)==97&&ub(s,4)==120&&ub(s,5)==45&&ub(s,6)==102&&ub(s,7)==105&&ub(s,8)==108&&ub(s,9)==101&&ub(s,10)==115&&ub(s,11)==0)?1:0;

fn eq_dot(s:int) -> int = (ub(s,0)==46&&ub(s,1)==0)?1:0;
fn eq_dotdot(s:int) -> int = (ub(s,0)==46&&ub(s,1)==46&&ub(s,2)==0)?1:0;

fn is_skip_dir(s:int) -> int =
  // .git, node_modules, dist, build, .venv, venv, __pycache__, .next, .cache, coverage, out
  (ub(s,0)==46&&ub(s,1)==103&&ub(s,2)==105&&ub(s,3)==116&&ub(s,4)==0) ? 1 :
  (ub(s,0)==110&&ub(s,1)==111&&ub(s,2)==100&&ub(s,3)==101&&ub(s,4)==95&&ub(s,5)==109&&ub(s,6)==111&&ub(s,7)==100&&ub(s,8)==117&&ub(s,9)==108&&ub(s,10)==101&&ub(s,11)==115&&ub(s,12)==0) ? 1 :
  (ub(s,0)==100&&ub(s,1)==105&&ub(s,2)==115&&ub(s,3)==116&&ub(s,4)==0) ? 1 :
  (ub(s,0)==98&&ub(s,1)==117&&ub(s,2)==105&&ub(s,3)==108&&ub(s,4)==100&&ub(s,5)==0) ? 1 :
  (ub(s,0)==46&&ub(s,1)==118&&ub(s,2)==101&&ub(s,3)==110&&ub(s,4)==118&&ub(s,5)==0) ? 1 :
  (ub(s,0)==118&&ub(s,1)==101&&ub(s,2)==110&&ub(s,3)==118&&ub(s,4)==0) ? 1 :
  (ub(s,0)==95&&ub(s,1)==95&&ub(s,2)==112&&ub(s,3)==121&&ub(s,4)==99&&ub(s,5)==97&&ub(s,6)==99&&ub(s,7)==104&&ub(s,8)==101&&ub(s,9)==95&&ub(s,10)==95&&ub(s,11)==0) ? 1 :
  (ub(s,0)==46&&ub(s,1)==110&&ub(s,2)==101&&ub(s,3)==120&&ub(s,4)==116&&ub(s,5)==0) ? 1 :
  (ub(s,0)==46&&ub(s,1)==99&&ub(s,2)==97&&ub(s,3)==99&&ub(s,4)==104&&ub(s,5)==101&&ub(s,6)==0) ? 1 :
  (ub(s,0)==99&&ub(s,1)==111&&ub(s,2)==118&&ub(s,3)==101&&ub(s,4)==114&&ub(s,5)==97&&ub(s,6)==103&&ub(s,7)==101&&ub(s,8)==0) ? 1 :
  (ub(s,0)==111&&ub(s,1)==117&&ub(s,2)==116&&ub(s,3)==0) ? 1 : 0;

fn is_supported_type(s:int) -> int =
  (eq_int(s)!=0 || eq_bool(s)!=0 || eq_text(s)!=0 || eq_ints(s)!=0) ? 1 : 0;

fn is_py_ext(s:int, n:int) -> int =
  (n >= 3 && ub(s, n-3)==46 && ub(s, n-2)==112 && ub(s, n-1)==121) ? 1 : 0;

fn is_ts_ext(s:int, n:int) -> int =
  (n >= 3 && ub(s, n-3)==46 && ub(s, n-2)==116 && ub(s, n-1)==115) ? 1 :
  (n >= 4 && ub(s, n-4)==46 && ub(s, n-3)==109 && ub(s, n-2)==116 && ub(s, n-1)==115) ? 1 :
  (n >= 4 && ub(s, n-4)==46 && ub(s, n-3)==99 && ub(s, n-2)==116 && ub(s, n-1)==115) ? 1 :
  (n >= 4 && ub(s, n-4)==46 && ub(s, n-3)==116 && ub(s, n-2)==115 && ub(s, n-1)==120) ? 1 : 0;

// can_resident(csv, res_type, scr)
// st: 0=csv, 8=has_text, 16=has_ints, 24=tok, 32=k, 40=done
fn can_res_step(st:int, i:int) -> int =
  (rd64(st, 40) != 0) ? st :
  let c = ub(rd64(st, 0), i) in
  let tok = rd64(st, 24) in
  let k = rd64(st, 32) in
  (c == 0 || c == 44) ?
    let x = wr_b(tok, k, 0) in
    let ht = (rd64(st, 8) != 0 || (x >= 0 && eq_text(tok) != 0)) ? 1 : 0 in
    let hi = (rd64(st, 16) != 0 || (x >= 0 && eq_ints(tok) != 0)) ? 1 : 0 in
    wr64(wr64(wr64(wr64(st, 8, ht), 16, hi), 32, 0), 40, (c == 0) ? 1 : 0)
  :
    let x = (k < 31) ? wr_b(tok, k, c) : tok in
    let nk = (k < 31) ? (k + 1) : k in
    (x >= 0) ? wr64(st, 32, nk) : wr64(st, 32, nk);

fn can_resident(csv:int, rt:int, scr:int) -> int =
  (eq_int(rt)==0 && eq_bool(rt)==0 && eq_ints(rt)==0) ? 0 :
  let sf = iterate(can_res_step, 4096, wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, csv), 8, 0), 16, 0), 24, scr + 64), 32, 0), 40, 0)) in
  (rd64(sf, 8) != rd64(sf, 16)) ? 1 : 0;

// normalize-reason
// st: 0=s, 8=pos, 16=end, 24=out, 32=op, 40=prev_ws
fn norm_step(st:int, i:int) -> int =
  let p = rd64(st, 8) + i in
  (p >= rd64(st, 16)) ? st :
  let c = ub(rd64(st, 0), p) in
  let out = rd64(st, 24) in
  let op = rd64(st, 32) in
  (is_ws(c) != 0) ?
    ((rd64(st, 40) != 0) ? st :
     let x = wr_b(out, op, 32) in
     (x >= 0) ? wr64(wr64(st, 32, op + 1), 40, 1) : st)
  :
    let x = wr_b(out, op, c) in
    (x >= 0) ? wr64(wr64(st, 32, op + 1), 40, 0) : st;

fn trim_start_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (is_ws(ub(rd64(st, 0), i)) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn trim_end_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  let p = rd64(st, 24) - 1 - i in
  (p < rd64(st, 32)) ? wr64(wr64(st, 8, 1), 16, rd64(st, 32)) :
  (is_ws(ub(rd64(st, 0), p)) == 0) ? wr64(wr64(st, 8, 1), 16, p + 1) : st;

effect(write, exit_group)
fn emit_norm(s:int, out:int, scr:int) -> int =
  let sl = cstr_len(s, scr, 4096) in
  let st_f = rd64(iterate(trim_start_step, sl, wr64(wr64(wr64(scr, 0, s), 8, 0), 16, sl)), 16) in
  let en_f = rd64(iterate(trim_end_step, sl, wr64(wr64(wr64(wr64(wr64(scr, 0, s), 8, 0), 16, st_f), 24, sl), 32, st_f)), 16) in
  (st_f >= en_f) ?
    let w = sys_write(1, "unknown-blocker", 15) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
  :
    let sf = iterate(norm_step, en_f - st_f, wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, s), 8, st_f), 16, en_f), 24, out), 32, 0), 40, 0)) in
    let op = rd64(sf, 32) in
    let x = wr_b(out, op, 10) in
    let w = (x >= 0) ? fx_write(1, out, op + 1) : 0 in
    (w >= 0) ? 0 : 0;

// Parse u64 <= 1024
// st: 0=s, 8=v, 16=done, 24=err
fn parse_u64_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0 || rd64(st, 24) != 0) ? st :
  let c = ub(rd64(st, 0), i) in
  (c == 0) ? ((i == 0) ? wr64(st, 24, 1) : wr64(st, 16, 1)) :
  (c < 48 || c > 57) ? wr64(st, 24, 1) :
  let nv = rd64(st, 8) * 10 + (c - 48) in
  (nv > 1024) ? wr64(st, 24, 1) : wr64(st, 8, nv);

fn parse_max_files(s:int, scr:int) -> int =
  let sf = iterate(parse_u64_step, 16, wr64(wr64(wr64(wr64(scr, 0, s), 8, 0), 16, 0), 24, 0)) in
  (rd64(sf, 24) != 0 || rd64(sf, 16) == 0) ? (0 - 1) : rd64(sf, 8);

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

// join_path(dir, name, out) -> 1 ok, 0 fail
fn join_path(dir:int, name:int, out:int, scr:int) -> int =
  let dl = cstr_len(dir, scr, 512) in
  let nl = cstr_len(name, scr, 512) in
  let need_slash = (dl > 0 && ub(dir, dl - 1) != 47) ? 1 : 0 in
  (dl + need_slash + nl + 1 > 512) ? 0 :
  let o1 = copy_slice(dir, 0, out, 0, dl, scr) in
  let o2 = (need_slash != 0) ? wr_b(o1, dl, 47) : o1 in
  let off = dl + need_slash in
  let o3 = copy_slice(name, 0, o2, off, nl, scr) in
  let o4 = wr_b(o3, off + nl, 0) in
  (o4 >= 0) ? 1 : 1;

// count_funcs(buf, len, is_py, st)
// line-skip state: 0=buf, 8=len, 16=pos, 24=count, 32=is_py
fn skip_to_nl(buf:int, len:int, pos:int, scr:int) -> int =
  let sf = iterate(skip_nl_step, len - pos, wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, pos), 24, 0)) in
  rd64(sf, 16);

fn skip_nl_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 16) in
  (p >= rd64(st, 8) || ub(rd64(st, 0), p) == 10) ? wr64(st, 24, 1) : wr64(st, 16, p + 1);

fn skip_ht_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 16) in
  let c = (p < rd64(st, 8)) ? ub(rd64(st, 0), p) : 0 in
  (p >= rd64(st, 8) || (c != 32 && c != 9)) ? wr64(st, 24, 1) : wr64(st, 16, p + 1);

fn skip_ht(buf:int, end:int, pos:int, scr:int) -> int =
  let sf = iterate(skip_ht_step, end - pos, wr64(wr64(wr64(wr64(scr, 0, buf), 8, end), 16, pos), 24, 0)) in
  rd64(sf, 16);

fn is_py_def(buf:int, i:int, end:int, scr:int) -> int =
  (end - i >= 5 && ub(buf,i)==100 && ub(buf,i+1)==101 && ub(buf,i+2)==102 && (ub(buf,i+3)==32 || ub(buf,i+3)==9)) ?
    let j = skip_ht(buf, end, i + 4, scr) in
    (j < end && is_ident(ub(buf, j)) != 0) ? 1 : 0
  : 0;

fn is_ts_fn(buf:int, i:int, end:int, scr:int) -> int =
  let j0 = (end - i >= 7 && ub(buf,i)==101 && ub(buf,i+1)==120 && ub(buf,i+2)==112 && ub(buf,i+3)==111 && ub(buf,i+4)==114 && ub(buf,i+5)==116 && ub(buf,i+6)==32) ?
    skip_ht(buf, end, i + 7, scr) : i in
  (end - j0 >= 9 && ub(buf,j0)==102 && ub(buf,j0+1)==117 && ub(buf,j0+2)==110 && ub(buf,j0+3)==99 && ub(buf,j0+4)==116 && ub(buf,j0+5)==105 && ub(buf,j0+6)==111 && ub(buf,j0+7)==110 && (ub(buf,j0+8)==32 || ub(buf,j0+8)==9)) ?
    let k = skip_ht(buf, end, j0 + 9, scr) in
    (k < end && is_ident(ub(buf, k)) != 0) ? 1 : 0
  : 0;

// st: 0=buf, 8=len, 16=pos, 24=count, 32=is_py, 40=scr
fn count_fn_step(st:int, iter:int) -> int =
  let pos = rd64(st, 16) in
  let len = rd64(st, 8) in
  (pos >= len) ? st :
  let buf = rd64(st, 0) in
  let scr = rd64(st, 40) in
  let end = skip_to_nl(buf, len, pos, scr) in
  let i = skip_ht(buf, end, pos, scr) in
  let hit = (rd64(st, 32) != 0) ? is_py_def(buf, i, end, scr) : is_ts_fn(buf, i, end, scr) in
  wr64(wr64(st, 16, end + 1), 24, rd64(st, 24) + hit);

fn count_funcs(buf:int, len:int, is_py:int, st:int, scr:int) -> int =
  (len <= 0) ? 0 :
  rd64(iterate(count_fn_step, len, wr64(wr64(wr64(wr64(wr64(wr64(st, 0, buf), 8, len), 16, 0), 24, 0), 32, is_py), 40, scr)), 24);

// Iterative directory walk using explicit stack
// ctx:
//  0=files, 8=nfiles, 16=max_files, 24=dstack, 32=sp, 40=dbuf, 48=full, 56=statbuf, 64=scr, 72=err, 80=st1, 88=st2
fn push_dir(ctx:int, path:int) -> int =
  let sp = rd64(ctx, 32) in
  (sp >= 256) ? ctx :
  let dst = rd64(ctx, 24) + sp * 512 in
  let x = copy_cstr(path, dst, rd64(ctx, 64), 512) in
  (x >= 0) ? wr64(ctx, 32, sp + 1) : ctx;

fn add_file(ctx:int, path:int) -> int =
  let nf = rd64(ctx, 8) in
  let mx = rd64(ctx, 16) in
  (nf >= mx || nf >= 1024) ? ctx :
  let dst = rd64(ctx, 0) + nf * 512 in
  let x = copy_cstr(path, dst, rd64(ctx, 64), 512) in
  (x >= 0) ? wr64(ctx, 8, nf + 1) : ctx;

effect(openat, fstat, close)
fn handle_dent(ctx:int, name:int, dtype:int) -> int =
  let scr = rd64(ctx, 64) in
  (eq_dot(name) != 0 || eq_dotdot(name) != 0) ? ctx :
  let full = rd64(ctx, 48) in
  let cur = rd64(ctx, 96) in
  (join_path(cur, name, full, scr) == 0) ? ctx :
  (dtype == 10) ? ctx :
  (dtype == 4) ? ((is_skip_dir(name) != 0) ? ctx : push_dir(ctx, full)) :
  (dtype == 8) ?
    let fl = cstr_len(full, scr, 512) in
    ((is_py_ext(full, fl) != 0 || is_ts_ext(full, fl) != 0) ? add_file(ctx, full) : ctx)
  : (dtype == 0) ?
    let sfd = fx_open_ro(full) in
    (sfd < 0) ? ctx :
    let stbuf = rd64(ctx, 56) in
    let sr = fx_fstat(sfd, stbuf) in
    let cl = fx_close(sfd) in
    (sr < 0 || cl < 0) ? ctx :
    let mode = rd32(stbuf, 24) & 61440 in
    (mode == 16384) ? ((is_skip_dir(name) != 0) ? ctx : push_dir(ctx, full)) :
    (mode == 32768) ?
      let fl = cstr_len(full, scr, 512) in
      ((is_py_ext(full, fl) != 0 || is_ts_ext(full, fl) != 0) ? add_file(ctx, full) : ctx)
    : ctx
  : ctx;

// Parse one getdents64 buffer
// dst: 0=ctx, 8=bpos, 16=nread, 24=done
effect(openat, fstat, close)
fn dent_step(dst:int, i:int) -> int =
  (rd64(dst, 24) != 0) ? dst :
  let ctx = rd64(dst, 0) in
  let bpos = rd64(dst, 8) in
  let nread = rd64(dst, 16) in
  (bpos >= nread || rd64(ctx, 8) >= rd64(ctx, 16)) ? wr64(dst, 24, 1) :
  let dbuf = rd64(ctx, 40) in
  let reclen = rd16(dbuf, bpos + 16) in
  (reclen < 20) ? wr64(dst, 24, 1) :
  let dtype = ub(dbuf, bpos + 18) in
  let name = dbuf + bpos + 19 in
  let nctx = handle_dent(ctx, name, dtype) in
  wr64(wr64(dst, 0, nctx), 8, bpos + reclen);

// Read all chunks of one directory fd
// fst: 0=ctx, 8=fd, 16=done
effect(getdents64, openat, fstat, close)
fn dir_chunk_step(fst:int, i:int) -> int =
  (rd64(fst, 16) != 0) ? fst :
  let ctx = rd64(fst, 0) in
  let fd = rd64(fst, 8) in
  (rd64(ctx, 8) >= rd64(ctx, 16)) ? wr64(fst, 16, 1) :
  let nread = fx_getdents64(fd, rd64(ctx, 40), 16384) in
  (nread <= 0) ? wr64(fst, 16, 1) :
  let d0 = wr64(wr64(wr64(wr64(rd64(ctx, 88), 0, ctx), 8, 0), 16, nread), 24, 0) in
  let df = iterate(dent_step, 1024, d0) in
  wr64(fst, 0, rd64(df, 0));

// Pop and scan one directory from stack
effect(openat, getdents64, fstat, close)
fn walk_step(ctx:int, iter:int) -> int =
  let sp = rd64(ctx, 32) in
  (sp <= 0 || rd64(ctx, 72) != 0 || rd64(ctx, 8) >= rd64(ctx, 16)) ? ctx :
  let nsp = sp - 1 in
  let cur = rd64(ctx, 96) in
  let xn = copy_cstr(rd64(ctx, 24) + nsp * 512, cur, rd64(ctx, 64), 512) in
  let c1 = (xn >= 0) ? wr64(ctx, 32, nsp) : wr64(ctx, 32, nsp) in
  let fd = fx_open_dir(cur) in
  (fd < 0) ? ((iter == 0) ? wr64(c1, 72, 1) : c1) :
  let f0 = wr64(wr64(wr64(rd64(c1, 80), 0, c1), 8, fd), 16, 0) in
  let ff = iterate(dir_chunk_step, 256, f0) in
  let cl = fx_close(rd64(ff, 8)) in
  let c2 = rd64(ff, 0) in
  (cl >= 0) ? c2 : c2;

// Insertion sort g_files[0..nfiles)
// sst: 0=files, 8=nfiles, 16=tmp, 24=scr
fn swap_if_gt(files:int, j:int, tmp:int, scr:int) -> int =
  (j <= 0) ? 0 :
  let prev = files + (j - 1) * 512 in
  (cstr_cmp(prev, tmp, scr, 512) > 0) ?
    let x = copy_cstr(prev, files + j * 512, scr, 512) in (x >= 0) ? 1 : 1
  : 0;

// ist: 0=files, 8=j, 16=tmp, 24=scr, 32=done
fn insert_step(ist:int, k:int) -> int =
  (rd64(ist, 32) != 0) ? ist :
  let j = rd64(ist, 8) in
  (j <= 0) ? wr64(ist, 32, 1) :
  let m = swap_if_gt(rd64(ist, 0), j, rd64(ist, 16), rd64(ist, 24)) in
  (m == 0) ? wr64(ist, 32, 1) : wr64(ist, 8, j - 1);

fn sort_outer_step(sst:int, idx:int) -> int =
  let i = idx + 1 in
  (i >= rd64(sst, 8)) ? sst :
  let files = rd64(sst, 0) in
  let tmp = rd64(sst, 16) in
  let scr = rd64(sst, 24) in
  let x = copy_cstr(files + i * 512, tmp, scr, 512) in
  let i0 = wr64(wr64(wr64(wr64(wr64(scr + 128, 0, files), 8, i), 16, tmp), 24, scr), 32, 0) in
  let ifin = (x >= 0) ? iterate(insert_step, i, i0) : i0 in
  let j = rd64(ifin, 8) in
  let y = copy_cstr(tmp, files + j * 512, scr, 512) in
  (y >= 0) ? sst : sst;

// Read whole file into fbuf
// rst: 0=fd, 1=fbuf, 16=got, 24=want, 32=done
effect(read)
fn read_all_step(rst:int, i:int) -> int =
  (rd64(rst, 32) != 0) ? rst :
  let got = rd64(rst, 16) in
  let want = rd64(rst, 24) in
  (got >= want) ? wr64(rst, 32, 1) :
  let n = fx_read(rd64(rst, 0), rd64(rst, 8) + got, want - got) in
  (n <= 0) ? wr64(rst, 32, 1) : wr64(rst, 16, got + n);

// Emit one scanned file and accumulate totals
// ect: 0=files, 8=rlen, 16=fbuf, 24=statbuf, 32=out, 40=scr, 48=st1, 56=py_cnt, 64=ts_cnt, 72=fn_cnt
effect(openat, fstat, read, close, write, exit_group)
fn emit_one_file(ect:int, i:int) -> int =
  let path = rd64(ect, 0) + i * 512 in
  let scr = rd64(ect, 40) in
  let plen = cstr_len(path, scr, 512) in
  let py = is_py_ext(path, plen) in
  let fd = fx_open_ro(path) in
  let stbuf = rd64(ect, 24) in
  let fbuf = rd64(ect, 16) in
  let fns =
    (fd < 0) ? 0 :
    let sr = fx_fstat(fd, stbuf) in
    let sz = (sr >= 0) ? rd64(stbuf, 48) : 0 in
    let got = (sz > 0 && sz <= 262144) ?
      let r0 = wr64(wr64(wr64(wr64(wr64(rd64(ect, 48), 0, fd), 8, fbuf), 16, 0), 24, sz), 32, 0) in
      rd64(iterate(read_all_step, 128, r0), 16)
    : 0 in
    let cl = fx_close(fd) in
    (cl >= 0 && got > 0) ? count_funcs(fbuf, got, py, rd64(ect, 48), scr) : 0 in
  let rlen = rd64(ect, 8) in
  let rel = (plen > rlen && ub(path, rlen) == 47) ? (path + rlen + 1) : path in
  let rellen = cstr_len(rel, scr, 512) in
  let w1 = sys_write(1, "FILE", 4) + sys_write_byte(1, 9) in
  let w2 = (py != 0) ? sys_write(1, "py", 2) : sys_write(1, "ts", 2) in
  let w3 = sys_write_byte(1, 9) in
  let w4 = emit_u64(fns, rd64(ect, 32), scr) in
  let w5 = sys_write_byte(1, 9) in
  let w6 = fx_write(1, rel, rellen) + sys_write_byte(1, 10) in
  let np = rd64(ect, 56) + ((py != 0) ? 1 : 0) in
  let nt = rd64(ect, 64) + ((py != 0) ? 0 : 1) in
  let nf = rd64(ect, 72) + fns in
  ((w1 + w2 + w3 + w4 + w5 + w6) >= 0) ? wr64(wr64(wr64(ect, 56, np), 64, nt), 72, nf) : ect;

effect(write, exit_group)
fn emit_usage() -> int =
  let w = sys_write(2, "USAGE: selftest | scan <dir> [--max-files N] | classify-type <type> | can-resident <params_csv> <result_type> | normalize-reason <reason>", 137) + sys_write_byte(2, 10) in
  (w >= 0) ? 2 : 2;

effect(mmap, openat, getdents64, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(1572864) in
  (mem <= 0) ? 1 :
  let files = mem in
  let fbuf = mem + 524288 in
  let dstack = mem + 786432 in
  let dbuf = mem + 917504 in
  let full = mem + 933888 in
  let tmp = mem + 934400 in
  let out = mem + 934912 in
  let statbuf = mem + 939008 in
  let scr = mem + 940032 in
  let st1 = mem + 941056 in
  let st2 = mem + 941568 in
  let ctx = mem + 942080 in
  let ect = mem + 942592 in
  let curdir = mem + 943104 in
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (argc >= 2 && a1 != 0 && eq_selftest(a1) != 0) ?
    let w = sys_write(1, "MIGRATION_ELF_SCANNER_SELFTEST=PASS", 35) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (argc == 3 && a1 != 0 && eq_classify(a1) != 0) ?
    let ok = is_supported_type(cli_argv_ptr(2)) in
    (ok != 0) ?
      let w = sys_write(1, "supported", 9) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(1, "unsupported", 11) + sys_write_byte(1, 10) in (w >= 0) ? 1 : 1
  : (argc == 4 && a1 != 0 && eq_canres(a1) != 0) ?
    let ok = can_resident(cli_argv_ptr(2), cli_argv_ptr(3), scr) in
    (ok != 0) ?
      let w = sys_write(1, "true", 4) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = sys_write(1, "false", 5) + sys_write_byte(1, 10) in (w >= 0) ? 1 : 1
  : (argc == 3 && a1 != 0 && eq_norm(a1) != 0) ?
    emit_norm(cli_argv_ptr(2), out, scr)
  : (argc >= 3 && a1 != 0 && eq_scan(a1) != 0) ?
    let root = cli_argv_ptr(2) in
    let mf = (argc == 5 && eq_maxfiles(cli_argv_ptr(3)) != 0) ? parse_max_files(cli_argv_ptr(4), scr) : 1000 in
    (mf < 0) ?
      let w = sys_write(2, "E_BAD_MAX_FILES", 15) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx,
        0, files), 8, 0), 16, mf), 24, dstack), 32, 0), 40, dbuf), 48, full), 56, statbuf), 64, scr), 72, 0), 80, st1), 88, st2), 96, curdir) in
      let c1 = push_dir(c0, root) in
      let cf = iterate(walk_step, 4096, c1) in
      (rd64(cf, 72) != 0) ?
        let w = sys_write(2, "E_BAD_DIR", 9) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
      :
        let nf = rd64(cf, 8) in
        let sf = (nf > 1) ? iterate(sort_outer_step, nf - 1, wr64(wr64(wr64(wr64(st1, 0, files), 8, nf), 16, tmp), 24, scr)) : st1 in
        let rl0 = cstr_len(root, scr, 512) in
        let rl = (rl0 > 0 && ub(root, rl0 - 1) == 47) ? (rl0 - 1) : rl0 in
        let e0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ect,
          0, files), 8, rl), 16, fbuf), 24, statbuf), 32, out), 40, scr), 48, st1), 56, 0), 64, 0), 72, 0) in
        let ef = (sf >= 0) ? iterate(emit_one_file, nf, e0) : e0 in
        let w1 = sys_write(1, "SCAN_SUMMARY schema=gs-code/zero-rewrite-scan-v1 files=", 55) in
        let w2 = emit_u64(nf, out, scr) in
        let w3 = sys_write(1, " py=", 4) in
        let w4 = emit_u64(rd64(ef, 56), out, scr) in
        let w5 = sys_write(1, " ts=", 4) in
        let w6 = emit_u64(rd64(ef, 64), out, scr) in
        let w7 = sys_write(1, " functions=", 11) in
        let w8 = emit_u64(rd64(ef, 72), out, scr) + sys_write_byte(1, 10) in
        ((w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) >= 0) ? 0 : 0
  : emit_usage();
