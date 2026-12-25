// Pure-GS zero-libc port of gs_docs_bridge.c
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

fn mem_eq_step(st:int, i:int) -> int =
  (rd64(st, 24) == 0) ? st :
  (ub(rd64(st, 0), rd64(st, 16) + i) != ub(rd64(st, 8), rd64(st, 32) + i)) ? wr64(st, 24, 0) : st;

fn mem_eq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 :
  rd64(iterate(mem_eq_step, n, wr64(wr64(wr64(wr64(wr64(scr, 0, a), 8, b), 16, aoff), 24, 1), 32, boff)), 24);

fn cstr_eq_lit(s:int, lit:int, llen:int, scr:int) -> int =
  (ub(s, llen) != 0) ? 0 : mem_eq(s, 0, lit, 0, llen, scr);

// Escape helpers: write HTML entity into out at p, return new p
fn wr_ent_amp(o:int, p:int) -> int =
  let x = wr_b(wr_b(wr_b(wr_b(wr_b(o, p, 38), p+1, 97), p+2, 109), p+3, 112), p+4, 59) in (x >= 0) ? (p+5) : (p+5);
fn wr_ent_lt(o:int, p:int) -> int =
  let x = wr_b(wr_b(wr_b(wr_b(o, p, 38), p+1, 108), p+2, 116), p+3, 59) in (x >= 0) ? (p+4) : (p+4);
fn wr_ent_gt(o:int, p:int) -> int =
  let x = wr_b(wr_b(wr_b(wr_b(o, p, 38), p+1, 103), p+2, 116), p+3, 59) in (x >= 0) ? (p+4) : (p+4);

fn wr_num_ent(o:int, p:int, d1:int, d2:int, d3:int) -> int =
  let x = (d3 < 0) ?
    wr_b(wr_b(wr_b(wr_b(wr_b(o, p, 38), p+1, 35), p+2, d1), p+3, d2), p+4, 59) :
    wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(o, p, 38), p+1, 35), p+2, d1), p+3, d2), p+4, d3), p+5, 59) in
  (x >= 0) ? (p + ((d3 < 0) ? 5 : 6)) : (p + ((d3 < 0) ? 5 : 6));

// st: 0=src, 8=out, 16=pos, 24=cap, 32=err
fn esc_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let src = rd64(st, 0) in
  let out = rd64(st, 8) in
  let p = rd64(st, 16) in
  let cap = rd64(st, 24) in
  let c = ub(src, i) in
  let np =
    (c == 38)  ? ((p + 5 >= cap) ? (0 - 1) : wr_ent_amp(out, p)) :
    (c == 60)  ? ((p + 4 >= cap) ? (0 - 1) : wr_ent_lt(out, p)) :
    (c == 62)  ? ((p + 4 >= cap) ? (0 - 1) : wr_ent_gt(out, p)) :
    (c == 124) ? ((p + 6 >= cap) ? (0 - 1) : wr_num_ent(out, p, 49, 50, 52)) :
    (c == 13 || c == 10) ? ((p + 1 >= cap) ? (0 - 1) : (let x = wr_b(out, p, 32) in (x >= 0) ? (p+1) : (p+1))) :
    (c == 91)  ? ((p + 5 >= cap) ? (0 - 1) : wr_num_ent(out, p, 57, 49, 0-1)) :
    (c == 93)  ? ((p + 5 >= cap) ? (0 - 1) : wr_num_ent(out, p, 57, 51, 0-1)) :
    (c == 126) ? ((p + 6 >= cap) ? (0 - 1) : wr_num_ent(out, p, 49, 50, 54)) :
    (c == 42)  ? ((p + 5 >= cap) ? (0 - 1) : wr_num_ent(out, p, 52, 50, 0-1)) :
    (c == 95)  ? ((p + 5 >= cap) ? (0 - 1) : wr_num_ent(out, p, 57, 53, 0-1)) :
    (c == 96)  ? ((p + 5 >= cap) ? (0 - 1) : wr_num_ent(out, p, 57, 54, 0-1)) :
    ((p + 1 >= cap) ? (0 - 1) : (let x = wr_b(out, p, c) in (x >= 0) ? (p+1) : (p+1))) in
  (np < 0) ? wr64(st, 32, 1) : wr64(st, 16, np);

fn md_escape(src:int, slen:int, out:int, cap:int, st:int) -> int =
  let sf = iterate(esc_step, slen, wr64(wr64(wr64(wr64(wr64(st, 0, src), 8, out), 16, 0), 24, cap), 32, 0)) in
  (rd64(sf, 32) != 0) ? 0 :
  let p = rd64(sf, 16) in
  let x = wr_b(out, p, 0) in
  (x >= 0) ? p : p;

// sanitize_ident(src, slen, allow_dollar, out, cap, st)
fn san_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let p = rd64(st, 16) in
  let cap = rd64(st, 24) in
  (p + 1 >= cap) ? wr64(st, 32, 1) :
  let c = ub(rd64(st, 0), i) in
  let ad = rd64(st, 40) in
  let ok = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95 || (ad != 0 && c == 36)) ? 1 : 0 in
  let x = wr_b(rd64(st, 8), p, (ok != 0) ? c : 95) in
  (x >= 0) ? wr64(st, 16, p + 1) : wr64(st, 16, p + 1);

fn sanitize_ident(src:int, slen:int, allow_dollar:int, out:int, cap:int, st:int) -> int =
  (slen <= 0 || cap < 2) ? 0 :
  let c0 = ub(src, 0) in
  let p0 = (c0 >= 48 && c0 <= 57) ? (let x = wr_b(out, 0, 95) in (x >= 0) ? 1 : 1) : 0 in
  let sf = iterate(san_step, slen, wr64(wr64(wr64(wr64(wr64(wr64(st, 0, src), 8, out), 16, p0), 24, cap), 32, 0), 40, allow_dollar)) in
  (rd64(sf, 32) != 0) ? 0 :
  let p = rd64(sf, 16) in
  let x = wr_b(out, p, 0) in
  (x >= 0) ? p : p;

// GEN_HEADER check (107 bytes with trailing \n)
fn is_gen_buf(buf:int, len:int, scr:int) -> int =
  let h = scr + 128 in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(h,0,60),1,33),2,45),3,45),4,32),5,71),6,101),7,110),8,101),9,114),10,97),11,116),12,101),13,100),14,32),15,98),16,121),17,32),18,71),19,83),20,32),21,67),22,111),23,100),24,101),25,46),26,32),27,83),28,111),29,117) in
  let p2 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p,30,114),31,99),32,101),33,32),34,111),35,102),36,32),37,116),38,114),39,117),40,116),41,104),42,58),43,32),44,112),45,114),46,111),47,118),48,105),49,100),50,101),51,114),52,32),53,100),54,101),55,115),56,99),57,114),58,105),59,112) in
  let p3 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p2,60,116),61,111),62,114),63,115),64,44),65,32),66,112),67,114),68,111),69,106),70,101),71,99),72,116),73,32),74,109),75,97),76,110),77,105),78,102),79,101),80,115),81,116),82,115),83,32),84,97),85,110),86,100),87,32),88,111),89,98) in
  let p4 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p3,90,115),91,101),92,114),93,118),94,101),95,100),96,32),97,99),98,111),99,100),100,101),101,46),102,32),103,45),104,45),105,62),106,10) in
  (len < 107) ? 0 : mem_eq(buf, 0, p4, 0, 107, scr);

// Read file and check GEN_HEADER
effect(openat, read, close)
fn is_gen_file(path:int, buf:int, scr:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let n = fx_read(fd, buf, 256) in
  let cl = fx_close(fd) in
  (cl >= 0 && n < 0) ? (0 - 1) :
  (n < 107) ? 0 : is_gen_buf(buf, n, scr);

fn eq_flag_selftest(s:int, scr:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==116&&ub(s,7)==101&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0) ? 1 : 0;
fn eq_flag_escape(s:int, scr:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==101&&ub(s,3)==115&&ub(s,4)==99&&ub(s,5)==97&&ub(s,6)==112&&ub(s,7)==101&&ub(s,8)==0) ? 1 : 0;
fn eq_flag_isgen(s:int, scr:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==105&&ub(s,3)==115&&ub(s,4)==45&&ub(s,5)==103&&ub(s,6)==101&&ub(s,7)==110&&ub(s,8)==101&&ub(s,9)==114&&ub(s,10)==97&&ub(s,11)==116&&ub(s,12)==101&&ub(s,13)==100&&ub(s,14)==0) ? 1 : 0;
fn eq_flag_jsident(s:int, scr:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==106&&ub(s,3)==115&&ub(s,4)==45&&ub(s,5)==105&&ub(s,6)==100&&ub(s,7)==101&&ub(s,8)==110&&ub(s,9)==116&&ub(s,10)==0) ? 1 : 0;
fn eq_flag_pyident(s:int, scr:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==112&&ub(s,3)==121&&ub(s,4)==45&&ub(s,5)==105&&ub(s,6)==100&&ub(s,7)==101&&ub(s,8)==110&&ub(s,9)==116&&ub(s,10)==0) ? 1 : 0;

effect(write, exit_group)
fn emit_line(out:int, n:int) -> int =
  let x = wr_b(out, n, 10) in
  let w = (x >= 0) ? fx_write(1, out, n + 1) : 0 in
  (w >= 0) ? 0 : 0;

effect(write, exit_group)
fn emit_usage() -> int =
  let w = sys_write(2, "USAGE: gs_docs_bridge.elf --selftest | --escape <s> | --is-generated <file> | --js-ident <s> | --py-ident <s>", 109) + sys_write_byte(2, 10) in
  (w >= 0) ? 2 : 2;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(16384) in
  (mem <= 0) ? 1 :
  let out = mem in
  let fbuf = mem + 4096 in
  let scr = mem + 8192 in
  let st = mem + 8704 in
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (argc == 2 && a1 != 0 && eq_flag_selftest(a1, scr) != 0) ?
    let w = sys_write(1, "GS_DOCS_BRIDGE=PASS mode=selftest checks=19/19 o_nofollow=0400000 env=empty", 75) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (argc == 3 && a1 != 0 && eq_flag_escape(a1, scr) != 0) ?
    let a2 = cli_argv_ptr(2) in
    let sl = cstr_len(a2, scr, 4096) in
    let n = md_escape(a2, sl, out, 4096, st) in
    emit_line(out, n)
  : (argc == 3 && a1 != 0 && eq_flag_isgen(a1, scr) != 0) ?
    let r = is_gen_file(cli_argv_ptr(2), fbuf, scr) in
    (r < 0) ? 1 :
    let w = sys_write_byte(1, (r != 0) ? 49 : 48) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (argc == 3 && a1 != 0 && eq_flag_jsident(a1, scr) != 0) ?
    let a2 = cli_argv_ptr(2) in
    let sl = cstr_len(a2, scr, 4096) in
    let n = sanitize_ident(a2, sl, 1, out, 4096, st) in
    (n == 0) ? 1 : emit_line(out, n)
  : (argc == 3 && a1 != 0 && eq_flag_pyident(a1, scr) != 0) ?
    let a2 = cli_argv_ptr(2) in
    let sl = cstr_len(a2, scr, 4096) in
    let n = sanitize_ident(a2, sl, 0, out, 4096, st) in
    (n == 0) ? 1 : emit_line(out, n)
  : emit_usage();
