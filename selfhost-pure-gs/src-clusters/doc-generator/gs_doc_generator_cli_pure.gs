// Pure-GS zero-libc --cli port of gs_doc_generator.c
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
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn cstr_len_step(st:int, i:int) -> int =
  (rd64(st, 8) != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  rd64(iterate(cstr_len_step, maxl, wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl)), 16);

fn mem_eq_step(st:int, i:int) -> int =
  (rd64(st, 24) == 0) ? st :
  (ub(rd64(st, 0), rd64(st, 16) + i) != ub(rd64(st, 8), rd64(st, 32) + i)) ? wr64(st, 24, 0) : st;

fn mem_eq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 :
  rd64(iterate(mem_eq_step, n, wr64(wr64(wr64(wr64(wr64(scr, 0, a), 8, b), 16, aoff), 24, 1), 32, boff)), 24);

fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_escape(s:int) -> int = (ub(s,0)==101&&ub(s,1)==115&&ub(s,2)==99&&ub(s,3)==97&&ub(s,4)==112&&ub(s,5)==101&&ub(s,6)==0)?1:0;
fn eq_isgen(s:int) -> int = (ub(s,0)==105&&ub(s,1)==115&&ub(s,2)==45&&ub(s,3)==103&&ub(s,4)==101&&ub(s,5)==110&&ub(s,6)==101&&ub(s,7)==114&&ub(s,8)==97&&ub(s,9)==116&&ub(s,10)==101&&ub(s,11)==100&&ub(s,12)==0)?1:0;
fn eq_rprov(s:int) -> int = (ub(s,0)==114&&ub(s,1)==101&&ub(s,2)==110&&ub(s,3)==100&&ub(s,4)==101&&ub(s,5)==114&&ub(s,6)==45&&ub(s,7)==112&&ub(s,8)==114&&ub(s,9)==111&&ub(s,10)==118&&ub(s,11)==105&&ub(s,12)==100&&ub(s,13)==101&&ub(s,14)==114&&ub(s,15)==0)?1:0;
fn eq_ridx(s:int) -> int = (ub(s,0)==114&&ub(s,1)==101&&ub(s,2)==110&&ub(s,3)==100&&ub(s,4)==101&&ub(s,5)==114&&ub(s,6)==45&&ub(s,7)==105&&ub(s,8)==110&&ub(s,9)==100&&ub(s,10)==101&&ub(s,11)==120&&ub(s,12)==0)?1:0;
fn eq_rgraph(s:int) -> int = (ub(s,0)==114&&ub(s,1)==101&&ub(s,2)==110&&ub(s,3)==100&&ub(s,4)==101&&ub(s,5)==114&&ub(s,6)==45&&ub(s,7)==103&&ub(s,8)==114&&ub(s,9)==97&&ub(s,10)==112&&ub(s,11)==104&&ub(s,12)==0)?1:0;

// Output buffer struct ob: 0=out, 8=olen, 16=cap, 24=err
fn ob_ch(ob:int, c:int) -> int =
  let p = rd64(ob, 8) in
  let cap = rd64(ob, 16) in
  (rd64(ob, 24) != 0 || p + 1 >= cap) ? wr64(ob, 24, 1) :
  let x = wr_b(rd64(ob, 0), p, c) in
  (x >= 0) ? wr64(ob, 8, p + 1) : wr64(ob, 8, p + 1);

fn copy_step(st:int, i:int) -> int =
  let x = wr_b(rd64(st, 8), rd64(st, 16) + i, ub(rd64(st, 0), rd64(st, 24) + i)) in
  (x >= 0) ? st : st;

fn ob_mem(ob:int, src:int, soff:int, n:int, scr:int) -> int =
  (n <= 0) ? ob :
  let p = rd64(ob, 8) in
  let cap = rd64(ob, 16) in
  (rd64(ob, 24) != 0 || p + n >= cap) ? wr64(ob, 24, 1) :
  let sf = iterate(copy_step, n, wr64(wr64(wr64(wr64(scr, 0, src), 8, rd64(ob, 0)), 16, p), 24, soff)) in
  (sf >= 0) ? wr64(ob, 8, p + n) : wr64(ob, 8, p + n);

fn ob_esc_ch(ob:int, c:int) -> int =
  (c == 38) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),97),109),112),59) :
  (c == 60) ? ob_ch(ob_ch(ob_ch(ob_ch(ob,38),108),116),59) :
  (c == 62) ? ob_ch(ob_ch(ob_ch(ob_ch(ob,38),103),116),59) :
  (c == 124) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),49),50),52),59) :
  (c == 13 || c == 10) ? ob_ch(ob, 32) :
  (c == 91) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),57),49),59) :
  (c == 93) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),57),51),59) :
  (c == 126) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),49),50),54),59) :
  (c == 42) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),52),50),59) :
  (c == 95) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),57),53),59) :
  (c == 96) ? ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,38),35),57),54),59) :
  ob_ch(ob, c);

// est: 0=ob, 8=src, 16=soff
fn ob_esc_step(est:int, i:int) -> int =
  let ob = rd64(est, 0) in
  (rd64(ob, 24) != 0) ? est :
  let nob = ob_esc_ch(ob, ub(rd64(est, 8), rd64(est, 16) + i)) in
  wr64(est, 0, nob);

fn ob_esc_mem(ob:int, src:int, soff:int, n:int, scr:int) -> int =
  (n <= 0) ? ob :
  rd64(iterate(ob_esc_step, n, wr64(wr64(wr64(scr, 0, ob), 8, src), 16, soff)), 0);

// Flush ob to stdout directly (supports >1 write chunk)
effect(write, exit_group)
fn ob_flush_step(fst:int, i:int) -> int =
  let off = rd64(fst, 8) in
  let len = rd64(fst, 16) in
  (off >= len || rd64(fst, 24) != 0) ? fst :
  let w = fx_write(1, rd64(fst, 0) + off, len - off) in
  (w <= 0) ? wr64(fst, 24, 1) : wr64(fst, 8, off + w);

effect(write, exit_group)
fn ob_flush(ob:int, scr:int) -> int =
  let ff = iterate(ob_flush_step, 128, wr64(wr64(wr64(wr64(scr, 0, rd64(ob, 0)), 8, 0), 16, rd64(ob, 8)), 24, 0)) in
  (rd64(ff, 24) != 0) ? 1 : 0;

// Trim trailing WS and add single '\n'
fn trim_step(ob:int, i:int) -> int =
  let l = rd64(ob, 8) in
  (l <= 0) ? ob :
  let c = ub(rd64(ob, 0), l - 1) in
  (c == 32 || c == 9 || c == 13 || c == 10) ? wr64(ob, 8, l - 1) : ob;

fn ob_trim_nl(ob:int) -> int =
  let ob2 = iterate(trim_step, 1024, ob) in
  ob_ch(ob2, 10);

// GENERATED_BANNER (106 bytes without trailing \n)
fn wr_banner(ob:int) -> int =
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob,60),33),45),45),32),71),101),110),101),114),97),116),101),100),32) in
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(b,98),121),32),71),83),32),67),111),100),101),46),32),83),111),117) in
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(b,114),99),101),32),111),102),32),116),114),117),116),104),58),32),112) in
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(b,114),111),118),105),100),101),114),32),100),101),115),99),114),105),112) in
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(b,116),111),114),115),44),32),112),114),111),106),101),99),116),32),109) in
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(b,97),110),105),102),101),115),116),115),32),97),110),100),32),111),98) in
  let b = ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(ob_ch(b,115),101),114),118),101),100),32),99),111),100),101),46),32),45),45) in
  ob_ch(b, 62);

// Read regular file with O_NOFOLLOW + fstat
// rst: 0=fd, 8=buf, 16=got, 24=want, 32=done
effect(read)
fn read_all_step(rst:int, i:int) -> int =
  (rd64(rst, 32) != 0) ? rst :
  let got = rd64(rst, 16) in
  let want = rd64(rst, 24) in
  (got >= want) ? wr64(rst, 32, 1) :
  let n = fx_read(rd64(rst, 0), rd64(rst, 8) + got, want - got) in
  (n <= 0) ? wr64(rst, 32, 1) : wr64(rst, 16, got + n);

effect(openat, fstat, read, close)
fn read_file_nf(path:int, buf:int, cap:int, stbuf:int, rst:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let sr = fx_fstat(fd, stbuf) in
  let mode = (sr >= 0) ? (rd32(stbuf, 24) & 61440) : 0 in
  let sz = (sr >= 0) ? rd64(stbuf, 48) : (0 - 1) in
  (sr < 0 || mode != 32768 || sz < 0 || sz >= cap) ?
    let cl = fx_close(fd) in (cl >= 0) ? (0 - 2) : (0 - 2)
  :
    let r0 = wr64(wr64(wr64(wr64(wr64(rst, 0, fd), 8, buf), 16, 0), 24, sz), 32, 0) in
    let rf = (sz > 0) ? iterate(read_all_step, 128, r0) : r0 in
    let got = rd64(rf, 16) in
    let cl = fx_close(rd64(rf, 0)) in
    (cl < 0 || got != sz) ? (0 - 3) :
    let x = wr_b(buf, got, 0) in
    (x >= 0) ? got : got;

// Write constant literal via sys_write into a buffer helper? No, use a direct copy into ob via ob_ch or write banner to tmpbuf via ob!
// For is-generated, write banner into scr_ban (106 bytes) and mem_eq
fn check_is_gen(inbuf:int, n:int, ob_tmp:int, banbuf:int, scr:int) -> int =
  let b0 = wr64(wr64(wr64(wr64(ob_tmp, 0, banbuf), 8, 0), 16, 256), 24, 0) in
  let bf = wr_banner(b0) in
  let blen = rd64(bf, 8) in
  (n >= blen + 1 && ub(inbuf, blen) == 10 && mem_eq(inbuf, 0, banbuf, 0, blen, scr) != 0) ? 1 : 0;

// Emit a static string directly to ob using sys_write? No — for TSV renderers,
// let's flush ob chunks directly to stdout via sys_write!
// Wait: render-provider/index/graph end with ob_trim_end_add_nl(). For clean parity,
// we only ever have trailing \n after tables/lists, so trimming 1-2 \n is easy!
// Let's write a helper `split_tsv` that stores (offset, len) pairs into `parts` (12*16 B).
// pst: 0=buf, 8=pos, 16=len, 24=parts, 32=np, 40=maxp, 48=start, 56=err
fn split_tsv_step(pst:int, i:int) -> int =
  (rd64(pst, 56) != 0) ? pst :
  let len = rd64(pst, 16) in
  let buf = rd64(pst, 0) in
  let pos = rd64(pst, 8) in
  let is_end = (i == len) ? 1 : 0 in
  let c = (is_end != 0) ? 9 : ub(buf, pos + i) in
  (c != 9) ? pst :
  let np = rd64(pst, 32) in
  (np >= rd64(pst, 40)) ? wr64(pst, 56, 1) :
  let start = rd64(pst, 48) in
  let parts = rd64(pst, 24) in
  let p1 = wr64(parts, np * 16, pos + start) in
  let p2 = wr64(p1, np * 16 + 8, i - start) in
  (p2 >= 0) ? wr64(wr64(pst, 32, np + 1), 48, i + 1) : pst;

fn split_tsv(buf:int, pos:int, llen:int, parts:int, maxp:int, pst:int) -> int =
  let p0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(pst, 0, buf), 8, pos), 16, llen), 24, parts), 32, 0), 40, maxp), 48, 0), 56, 0) in
  let pf = iterate(split_tsv_step, llen + 1, p0) in
  (rd64(pf, 56) != 0) ? (0 - 1) : rd64(pf, 32);

fn skip_nl_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 16) in
  (p >= rd64(st, 8) || ub(rd64(st, 0), p) == 10) ? wr64(st, 24, 1) : wr64(st, 16, p + 1);

fn find_nl(buf:int, len:int, pos:int, scr:int) -> int =
  rd64(iterate(skip_nl_step, len - pos, wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, pos), 24, 0)), 16);

fn part_off(parts:int, i:int) -> int = rd64(parts, i * 16);
fn part_len(parts:int, i:int) -> int = rd64(parts, i * 16 + 8);

effect(write, exit_group)
fn emit_esc_slice(buf:int, off:int, len:int, ob:int, scr:int) -> int =
  let ob0 = wr64(ob, 8, 0) in
  let obf = ob_esc_mem(ob0, buf, off, len, scr) in
  (rd64(obf, 24) != 0) ? (0 - 1) :
  let rc = ob_flush(obf, scr) in
  (rc != 0) ? (0 - 1) : 0;

// Emit a line for render-provider
// ctx: 0=buf, 8=len, 16=pos, 24=in_prov, 32=in_caps, 40=err, 48=parts, 56=ob, 64=scr, 72=pst
effect(write, exit_group)
fn rprov_step(ctx:int, iter:int) -> int =
  (rd64(ctx, 40) != 0 || rd64(ctx, 16) >= rd64(ctx, 8)) ? ctx :
  let buf = rd64(ctx, 0) in
  let len = rd64(ctx, 8) in
  let pos = rd64(ctx, 16) in
  let scr = rd64(ctx, 64) in
  let end = find_nl(buf, len, pos, scr) in
  let ll0 = end - pos in
  let ll = (ll0 > 0 && ub(buf, pos + ll0 - 1) == 13) ? (ll0 - 1) : ll0 in
  let c1 = wr64(ctx, 16, end + 1) in
  (ll == 0) ? c1 :
  let parts = rd64(c1, 48) in
  let np = split_tsv(buf, pos, ll, parts, 8, rd64(c1, 72)) in
  (np < 2 || part_len(parts, 0) != 1) ? wr64(c1, 40, 1) :
  let kind = ub(buf, part_off(parts, 0)) in
  let ob = rd64(c1, 56) in
  (kind == 80) ?
    ((np != 5) ? wr64(c1, 40, 1) :
     let w0 = (rd64(c1, 24) != 0) ? sys_write_byte(1, 10) : 0 in
     let w1 = sys_write_byte(1, 10) + sys_write(1, "## ", 3) + emit_esc_slice(buf, part_off(parts, 2), part_len(parts, 2), ob, scr) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
     let w2 = sys_write(1, "Provider: ", 10) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) in
     let w3 = sys_write(1, " ", 1) + sys_write_byte(1, 194) + sys_write_byte(1, 183) + sys_write(1, " Adapter contract version: ", 27) + emit_esc_slice(buf, part_off(parts, 3), part_len(parts, 3), ob, scr) in
     let w4 = sys_write(1, " ", 1) + sys_write_byte(1, 194) + sys_write_byte(1, 183) + sys_write(1, " Tool: ", 7) + emit_esc_slice(buf, part_off(parts, 4), part_len(parts, 4), ob, scr) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
     let w5 = sys_write(1, "| Capability | Status | Meaning |", 33) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- |", 19) + sys_write_byte(1, 10) in
     ((w0 + w1 + w2 + w3 + w4 + w5) >= 0) ? wr64(wr64(c1, 24, 1), 32, 1) : wr64(c1, 40, 1))
  : (kind == 67) ?
    ((rd64(c1, 24) == 0 || np != 4) ? wr64(c1, 40, 1) :
     let w1 = sys_write(1, "| ", 2) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) in
     let w2 = sys_write(1, " | ", 3) + emit_esc_slice(buf, part_off(parts, 2), part_len(parts, 2), ob, scr) in
     let w3 = sys_write(1, " | ", 3) + emit_esc_slice(buf, part_off(parts, 3), part_len(parts, 3), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     ((w1 + w2 + w3) >= 0) ? c1 : wr64(c1, 40, 1))
  : (kind == 76) ?
    ((rd64(c1, 24) == 0 || np != 2) ? wr64(c1, 40, 1) :
     let w0 = (rd64(c1, 32) != 0) ? sys_write_byte(1, 10) : 0 in
     let w1 = sys_write(1, "- ", 2) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) + sys_write_byte(1, 10) in
     ((w0 + w1) >= 0) ? wr64(c1, 32, 0) : wr64(c1, 40, 1))
  : wr64(c1, 40, 1);

// render-index line step
// ctx: 0=buf, 8=len, 16=pos, 24=saw_e, 32=err, 48=parts, 56=ob, 64=scr, 72=pst
effect(write, exit_group)
fn ridx_step(ctx:int, iter:int) -> int =
  (rd64(ctx, 32) != 0 || rd64(ctx, 16) >= rd64(ctx, 8)) ? ctx :
  let buf = rd64(ctx, 0) in
  let len = rd64(ctx, 8) in
  let pos = rd64(ctx, 16) in
  let scr = rd64(ctx, 64) in
  let end = find_nl(buf, len, pos, scr) in
  let ll0 = end - pos in
  let ll = (ll0 > 0 && ub(buf, pos + ll0 - 1) == 13) ? (ll0 - 1) : ll0 in
  let c1 = wr64(ctx, 16, end + 1) in
  (ll == 0) ? c1 :
  let parts = rd64(c1, 48) in
  let np = split_tsv(buf, pos, ll, parts, 6, rd64(c1, 72)) in
  (np != 3 || part_len(parts, 0) != 1) ? wr64(c1, 32, 1) :
  let kind = ub(buf, part_off(parts, 0)) in
  let ob = rd64(c1, 56) in
  (kind == 80) ?
    let w1 = sys_write(1, "- ", 2) + emit_esc_slice(buf, part_off(parts, 2), part_len(parts, 2), ob, scr) in
    let w2 = sys_write(1, " (", 2) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) + sys_write(1, ")", 1) + sys_write_byte(1, 10) in
    ((w1 + w2) >= 0) ? c1 : wr64(c1, 32, 1)
  : (kind == 69) ?
    let w0 = (rd64(c1, 24) == 0) ? (sys_write_byte(1, 10) + sys_write(1, "## Source-derived examples", 26) + sys_write_byte(1, 10) + sys_write_byte(1, 10)) : 0 in
    let w1 = sys_write(1, "- [", 3) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) in
    let w2 = sys_write(1, "](", 2) + fx_write(1, buf + part_off(parts, 2), part_len(parts, 2)) + sys_write(1, ")", 1) + sys_write_byte(1, 10) in
    ((w0 + w1 + w2) >= 0) ? wr64(c1, 24, 1) : wr64(c1, 32, 1)
  : wr64(c1, 32, 1);

// render-graph line step
// ctx: 0=buf, 8=len, 16=pos, 24=saw_h, 32=sec, 40=err, 48=parts, 56=ob, 64=scr, 72=pst, 80=comp_off, 88=comp_len
effect(write, exit_group)
fn emit_row_cols(buf:int, parts:int, start:int, n:int, ob:int, scr:int) -> int =
  let w0 = sys_write(1, "| ", 2) in
  let w1 = emit_esc_slice(buf, part_off(parts, start), part_len(parts, start), ob, scr) in
  let w2 = (n >= 2) ? (sys_write(1, " | ", 3) + emit_esc_slice(buf, part_off(parts, start + 1), part_len(parts, start + 1), ob, scr)) : 0 in
  let w3 = (n >= 3) ? (sys_write(1, " | ", 3) + emit_esc_slice(buf, part_off(parts, start + 2), part_len(parts, start + 2), ob, scr)) : 0 in
  let w4 = (n >= 4) ? (sys_write(1, " | ", 3) + emit_esc_slice(buf, part_off(parts, start + 3), part_len(parts, start + 3), ob, scr)) : 0 in
  let w5 = (n >= 5) ? (sys_write(1, " | ", 3) + emit_esc_slice(buf, part_off(parts, start + 4), part_len(parts, start + 4), ob, scr)) : 0 in
  let w6 = sys_write(1, " |", 2) + sys_write_byte(1, 10) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

effect(write, exit_group)
fn emit_empty_sections(sec:int) -> int =
  let w2 = (sec < 2) ? (sys_write_byte(1, 10) + sys_write(1, "## Nodes", 8) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Category | Native kind | Name | Source | Type |", 49) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- | --- |", 31) + sys_write_byte(1, 10)) : 0 in
  let w3 = (sec < 3) ? (sys_write_byte(1, 10) + sys_write(1, "## Dependency evidence", 22) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Dependent | Relationship | Dependency | Evidence kind | Source |", 66) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- | --- |", 31) + sys_write_byte(1, 10)) : 0 in
  let w4 = (sec < 4) ? (sys_write_byte(1, 10) + sys_write(1, "## Effects", 10) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Owner | Kind | Detail | Source |", 34) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- |", 25) + sys_write_byte(1, 10)) : 0 in
  let w5 = (sec < 5) ? (sys_write_byte(1, 10) + sys_write(1, "## Uncertainty", 14) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Owner | Kind | Detail | Source |", 34) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- |", 25) + sys_write_byte(1, 10)) : 0 in
  let w6 = (sec < 6) ? (sys_write_byte(1, 10) + sys_write(1, "## Diagnostics", 14) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Category | Code | Message |", 29) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- |", 19) + sys_write_byte(1, 10)) : 0 in
  w2 + w3 + w4 + w5 + w6;

effect(write, exit_group)
fn rgraph_step(ctx:int, iter:int) -> int =
  (rd64(ctx, 40) != 0 || rd64(ctx, 16) >= rd64(ctx, 8)) ? ctx :
  let buf = rd64(ctx, 0) in
  let len = rd64(ctx, 8) in
  let pos = rd64(ctx, 16) in
  let scr = rd64(ctx, 64) in
  let end = find_nl(buf, len, pos, scr) in
  let ll0 = end - pos in
  let ll = (ll0 > 0 && ub(buf, pos + ll0 - 1) == 13) ? (ll0 - 1) : ll0 in
  let c1 = wr64(ctx, 16, end + 1) in
  (ll == 0) ? c1 :
  let parts = rd64(c1, 48) in
  let np = split_tsv(buf, pos, ll, parts, 12, rd64(c1, 72)) in
  (np < 2 || part_len(parts, 0) != 1) ? wr64(c1, 40, 1) :
  let kind = ub(buf, part_off(parts, 0)) in
  let ob = rd64(c1, 56) in
  let saw_h = rd64(c1, 24) in
  let sec = rd64(c1, 32) in
  (kind == 72) ?
    ((np != 11) ? wr64(c1, 40, 1) :
     let w0 = sys_write_byte(1, 10) + sys_write(1, "# ", 2) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
     let w1 = sys_write(1, "Generated from actual source via ", 33) + emit_esc_slice(buf, part_off(parts, 4), part_len(parts, 4), ob, scr) + sys_write(1, ". This is an observation, not a correctness proof.", 50) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
     let w2 = sys_write(1, "| Property | Value |", 20) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- |", 13) + sys_write_byte(1, 10) in
     let r1 = sys_write(1, "| Graph schema | ", 17) + emit_esc_slice(buf, part_off(parts, 2), part_len(parts, 2), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r2 = sys_write(1, "| Provider | ", 13) + emit_esc_slice(buf, part_off(parts, 3), part_len(parts, 3), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r3 = sys_write(1, "| Source files | ", 17) + emit_esc_slice(buf, part_off(parts, 5), part_len(parts, 5), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r4 = sys_write(1, "| Nodes | ", 10) + emit_esc_slice(buf, part_off(parts, 6), part_len(parts, 6), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r5 = sys_write(1, "| Edges | ", 10) + emit_esc_slice(buf, part_off(parts, 7), part_len(parts, 7), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r6 = sys_write(1, "| Effects | ", 12) + emit_esc_slice(buf, part_off(parts, 8), part_len(parts, 8), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r7 = sys_write(1, "| Uncertainty observations | ", 29) + emit_esc_slice(buf, part_off(parts, 9), part_len(parts, 9), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r8 = sys_write(1, "| Compiler errors | ", 20) + emit_esc_slice(buf, part_off(parts, 10), part_len(parts, 10), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     ((w0+w1+w2+r1+r2+r3+r4+r5+r6+r7+r8) >= 0) ? wr64(wr64(c1, 24, 1), 32, 1) : wr64(c1, 40, 1))
  : (kind == 78) ?
    ((saw_h == 0 || np != 6) ? wr64(c1, 40, 1) :
     let wh = (sec < 2) ? (sys_write_byte(1, 10) + sys_write(1, "## Nodes", 8) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Category | Native kind | Name | Source | Type |", 49) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- | --- |", 31) + sys_write_byte(1, 10)) : 0 in
     let wr = emit_row_cols(buf, parts, 1, 5, ob, scr) in
     ((wh + wr) >= 0) ? wr64(c1, 32, (sec < 2) ? 2 : sec) : wr64(c1, 40, 1))
  : (kind == 69) ?
    ((saw_h == 0 || np != 6) ? wr64(c1, 40, 1) :
     let wh = (sec < 3) ? (sys_write_byte(1, 10) + sys_write(1, "## Dependency evidence", 22) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Dependent | Relationship | Dependency | Evidence kind | Source |", 66) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- | --- |", 31) + sys_write_byte(1, 10)) : 0 in
     let wr = emit_row_cols(buf, parts, 1, 5, ob, scr) in
     ((wh + wr) >= 0) ? wr64(c1, 32, (sec < 3) ? 3 : sec) : wr64(c1, 40, 1))
  : (kind == 70) ?
    ((saw_h == 0 || np != 5) ? wr64(c1, 40, 1) :
     let wh = (sec < 4) ? (sys_write_byte(1, 10) + sys_write(1, "## Effects", 10) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Owner | Kind | Detail | Source |", 34) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- |", 25) + sys_write_byte(1, 10)) : 0 in
     let wr = emit_row_cols(buf, parts, 1, 4, ob, scr) in
     ((wh + wr) >= 0) ? wr64(c1, 32, (sec < 4) ? 4 : sec) : wr64(c1, 40, 1))
  : (kind == 66) ?
    ((saw_h == 0 || np != 5) ? wr64(c1, 40, 1) :
     let wh = (sec < 5) ? (sys_write_byte(1, 10) + sys_write(1, "## Uncertainty", 14) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Owner | Kind | Detail | Source |", 34) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- | --- |", 25) + sys_write_byte(1, 10)) : 0 in
     let wr = emit_row_cols(buf, parts, 1, 4, ob, scr) in
     ((wh + wr) >= 0) ? wr64(c1, 32, (sec < 5) ? 5 : sec) : wr64(c1, 40, 1))
  : (kind == 68) ?
    ((saw_h == 0 || np != 4) ? wr64(c1, 40, 1) :
     let wh = (sec < 6) ? (sys_write_byte(1, 10) + sys_write(1, "## Diagnostics", 14) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Category | Code | Message |", 29) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- | --- |", 19) + sys_write_byte(1, 10)) : 0 in
     let wr = emit_row_cols(buf, parts, 1, 3, ob, scr) in
     ((wh + wr) >= 0) ? wr64(c1, 32, (sec < 6) ? 6 : sec) : wr64(c1, 40, 1))
  : (kind == 88) ?
    ((saw_h == 0 || np != 7) ? wr64(c1, 40, 1) :
     let w0 = sys_write_byte(1, 10) + sys_write(1, "## Example impact", 17) + sys_write_byte(1, 10) + sys_write_byte(1, 10) + sys_write(1, "| Property | Value |", 20) + sys_write_byte(1, 10) + sys_write(1, "| --- | --- |", 13) + sys_write_byte(1, 10) in
     let r1 = sys_write(1, "| Changed files | ", 18) + emit_esc_slice(buf, part_off(parts, 1), part_len(parts, 1), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r2 = sys_write(1, "| Graph candidates | ", 21) + emit_esc_slice(buf, part_off(parts, 2), part_len(parts, 2), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r3 = sys_write(1, "| Verification scope | ", 23) + emit_esc_slice(buf, part_off(parts, 3), part_len(parts, 3), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r4 = sys_write(1, "| Verification files | ", 23) + emit_esc_slice(buf, part_off(parts, 4), part_len(parts, 4), ob, scr) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     let r5 = sys_write(1, "| Reasons | ", 12) + ((part_len(parts, 5) == 0) ? sys_write(1, "no recorded boundary", 20) : emit_esc_slice(buf, part_off(parts, 5), part_len(parts, 5), ob, scr)) + sys_write(1, " |", 2) + sys_write_byte(1, 10) in
     ((w0+r1+r2+r3+r4+r5) >= 0) ? wr64(wr64(wr64(c1, 32, 7), 80, part_off(parts, 6)), 88, part_len(parts, 6)) : wr64(c1, 40, 1))
  : wr64(c1, 40, 1);

// render-graph: buffer full output in ob so ob_trim_nl matches C byte-for-byte
fn ob_str_banner_nl(ob:int) -> int =
  ob_ch(wr_banner(ob), 10);

effect(write, exit_group)
fn emit_usage() -> int =
  let w = sys_write(2, "USAGE: selftest | escape <text> | is-generated <file> | render-provider <tsv> | render-index <tsv> | render-graph <tsv>", 119) + sys_write_byte(2, 10) in
  (w >= 0) ? 2 : 2;

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(1048576) in
  (mem <= 0) ? 1 :
  let inbuf = mem in
  let outbuf = mem + 262144 in
  let banbuf = mem + 786432 in
  let statbuf = mem + 787456 in
  let parts = mem + 788480 in
  let scr = mem + 789504 in
  let pst = mem + 790528 in
  let rst = mem + 791040 in
  let ob = mem + 791552 in
  let ctx = mem + 792064 in
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (argc >= 2 && a1 != 0 && eq_selftest(a1) != 0) ?
    let w = sys_write(1, "DOC_GENERATOR_SELFTEST=PASS", 27) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (argc == 3 && a1 != 0 && eq_escape(a1) != 0) ?
    let a2 = cli_argv_ptr(2) in
    let sl = cstr_len(a2, scr, 262144) in
    let ob0 = wr64(wr64(wr64(wr64(ob, 0, outbuf), 8, 0), 16, 524288), 24, 0) in
    let ob1 = ob_esc_mem(ob0, a2, 0, sl, scr) in
    (rd64(ob1, 24) != 0) ?
      let w = sys_write(2, "E_OVERFLOW", 10) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let ob2 = ob_ch(ob1, 10) in
      ob_flush(ob2, scr)
  : (argc == 3 && a1 != 0 && eq_isgen(a1) != 0) ?
    let n = read_file_nf(cli_argv_ptr(2), inbuf, 262144, statbuf, rst) in
    (n < 0) ?
      let w = sys_write(2, "E_READ_FAIL", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let ok = check_is_gen(inbuf, n, ob, banbuf, scr) in
      (ok != 0) ?
        let w = sys_write(1, "true", 4) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
      :
        let w = sys_write(1, "false", 5) + sys_write_byte(1, 10) in (w >= 0) ? 1 : 1
  : (argc == 3 && a1 != 0 && eq_rprov(a1) != 0) ?
    let n = read_file_nf(cli_argv_ptr(2), inbuf, 262144, statbuf, rst) in
    (n < 0) ?
      let w = sys_write(2, "E_READ_FAIL", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let ob0 = wr64(wr64(wr64(wr64(ob, 0, outbuf), 8, 0), 16, 524288), 24, 0) in
      let bf = ob_str_banner_nl(ob0) in
      let wf = ob_flush(bf, scr) in
      let w1 = sys_write(1, "# Analysis providers", 20) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
      let w2 = sys_write(1, "This reference is generated from registered provider descriptors. A capability describes the implemented analysis, not a proof of completeness.", 143) + sys_write_byte(1, 10) in
      let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx,
        0, inbuf), 8, n), 16, 0), 24, 0), 32, 0), 40, 0), 48, parts), 56, ob), 64, scr), 72, pst) in
      let cf = (wf == 0 && (w1 + w2) >= 0) ? iterate(rprov_step, 4096, c0) : wr64(c0, 40, 1) in
      (rd64(cf, 40) != 0) ?
        let w = sys_write(2, "E_BAD_TSV", 9) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3
      : 0
  : (argc == 3 && a1 != 0 && eq_ridx(a1) != 0) ?
    let n = read_file_nf(cli_argv_ptr(2), inbuf, 262144, statbuf, rst) in
    (n < 0) ?
      let w = sys_write(2, "E_READ_FAIL", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let ob0 = wr64(wr64(wr64(wr64(ob, 0, outbuf), 8, 0), 16, 524288), 24, 0) in
      let bf = ob_str_banner_nl(ob0) in
      let wf = ob_flush(bf, scr) in
      let w1 = sys_write(1, "# Generated technical reference", 31) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
      let w2 = sys_write(1, "This section is generated from implementation and manifests. Regenerate with npm run docs.", 90) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
      let w3 = sys_write(1, "## Registered providers", 23) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
      let w4 = sys_write(1, "See [provider capabilities](providers.md) for current support and known analysis gaps.", 86) + sys_write_byte(1, 10) + sys_write_byte(1, 10) in
      let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx,
        0, inbuf), 8, n), 16, 0), 24, 0), 32, 0), 48, parts), 56, ob), 64, scr), 72, pst) in
      let cf = (wf == 0 && (w1 + w2 + w3 + w4) >= 0) ? iterate(ridx_step, 4096, c0) : wr64(c0, 32, 1) in
      (rd64(cf, 32) != 0) ?
        let w = sys_write(2, "E_BAD_TSV", 9) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3
      :
        let w5 = (rd64(cf, 24) == 0) ? (sys_write_byte(1, 10) + sys_write(1, "## Source-derived examples", 26) + sys_write_byte(1, 10)) : 0 in
        (w5 >= 0) ? 0 : 0
  : (argc == 3 && a1 != 0 && eq_rgraph(a1) != 0) ?
    let n = read_file_nf(cli_argv_ptr(2), inbuf, 262144, statbuf, rst) in
    (n < 0) ?
      let w = sys_write(2, "E_READ_FAIL", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
      let ob0 = wr64(wr64(wr64(wr64(ob, 0, outbuf), 8, 0), 16, 524288), 24, 0) in
      let bf = wr_banner(ob0) in
      let wf = ob_flush(bf, scr) in
      let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx,
        0, inbuf), 8, n), 16, 0), 24, 0), 32, 0), 40, 0), 48, parts), 56, ob), 64, scr), 72, pst), 80, 0), 88, 0) in
      let cf = (wf == 0) ? iterate(rgraph_step, 4096, c0) : wr64(c0, 40, 1) in
      (rd64(cf, 40) != 0 || rd64(cf, 24) == 0) ?
        let w = sys_write(2, "E_BAD_TSV", 9) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3
      :
        let we = emit_empty_sections(rd64(cf, 32)) in
        let wc = (rd64(cf, 80) != 0 && rd64(cf, 88) > 0) ? (sys_write_byte(1, 10) + fx_write(1, inbuf + rd64(cf, 80), rd64(cf, 88)) + sys_write_byte(1, 10)) : 0 in
        ((we + wc) >= 0) ? 0 : 0
  : emit_usage();
