// Pure-GS zero-libc CLI replacement for src/gs_detect_scalars.c
// Built with: gs_driver_p3.elf --det-compile src/gs_detect_scalars_cli_pure.gs bin/gs_detect_scalars.elf --cli --no-isolate

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);

fn is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn is_meta_flag(s:int, scr:int) -> int =
  (cstr_len(s, scr) != 6) ? 0 :
  (ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 109 &&
   ub(s, 3) == 101 && ub(s, 4) == 116 && ub(s, 5) == 97) ? 1 : 0;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_u64(v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(1, "0", 1) :
  let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
  let pos = rd64le(sf, 8) in
  sys_write(1, out + pos, 24 - pos);

fn has_sig_step(st:int, i:int) -> int =
  let ph = rd64le(st, 80) in
  (ph == 3) ? st :
  let s = rd64le(st, 16) in
  let fl = rd64le(st, 40) in
  (i >= fl) ? st :
  let c = ub(s, i) in
  (ph == 0) ? ((c == 40) ? wr64le(st, 80, 1) : st) :
  (ph == 1) ? ((c == 41) ? wr64le(st, 80, 2) : st) :
  ((i + 1 < fl && c == 45 && ub(s, i + 1) == 62) ? wr64le(st, 80, 3) : st);

fn has_sig_pattern(st:int) -> int =
  let fl = rd64le(st, 40) in
  (fl < 4) ? 0 :
  let sf = iterate(has_sig_step, fl, wr64le(st, 80, 0)) in
  (rd64le(sf, 80) == 3) ? 1 : 0;

fn copy_fnbuf_step(st:int, i:int) -> int =
  let src = rd64le(st, 64) in
  let dst = rd64le(st, 16) in
  let fl = rd64le(st, 40) in
  (fl >= 65535) ? st :
  let x = wr_b(dst, fl, ub(src, i)) in
  (x >= 0) ? wr64le(st, 40, fl + 1) : st;

fn append_fn_buf(st:int, t:int, tlen:int, add_sp:int) -> int =
  let fl0 = rd64le(st, 40) in
  let _sp = (add_sp != 0 && fl0 + 1 < 65536) ?
    (let x = wr_b(rd64le(st, 16), fl0, 32) in
     (x >= 0) ? wr64le(st, 40, fl0 + 1) : st) : st in
  let st1 = wr64le(wr64le(st + (_sp & 0), 64, t), 72, tlen) in
  iterate(copy_fnbuf_step, tlen, st1);

fn copy_sig_step(st:int, i:int) -> int =
  let x = wr_b(rd64le(st, 24), i, ub(rd64le(st, 16), i)) in
  (x >= 0) ? st : st;

fn trim_step(st:int, i:int) -> int =
  (rd64le(st, 88) != 0) ? st :
  let len = rd64le(st, 72) in
  (i >= len) ? wr64le(wr64le(st, 80, len), 88, 1) :
  (is_space(ub(rd64le(st, 64), i)) != 0) ? st :
  wr64le(wr64le(st, 80, i), 88, 1);

fn process_line(st:int) -> int =
  let line = rd64le(st, 8) in
  let len0 = rd64le(st, 32) in
  let len = (len0 > 0 && ub(line, len0 - 1) == 13) ? (len0 - 1) : len0 in
  let st_t = iterate(trim_step, len, wr64le(wr64le(wr64le(wr64le(st, 64, line), 72, len), 80, 0), 88, 0)) in
  let start = rd64le(st_t, 80) in
  (start >= len) ? st_t :
  let t = line + start in
  let tlen = len - start in
  (tlen >= 2 && ub(t, 0) == 47 && ub(t, 1) == 47) ? st_t :
  let is_fn = (tlen >= 3 && ub(t, 0) == 102 && ub(t, 1) == 110 && (ub(t, 2) == 32 || ub(t, 2) == 9)) ? 1 : 0 in
  let st1 = (is_fn != 0) ?
    append_fn_buf(wr64le(wr64le(st_t, 56, 1), 40, 0), t, tlen, 0) :
    ((rd64le(st_t, 56) != 0) ? append_fn_buf(st_t, t, tlen, 1) : st_t) in
  (rd64le(st1, 56) != 0 && has_sig_pattern(st1) != 0) ?
    (let fl = rd64le(st1, 40) in
     let _cs = iterate(copy_sig_step, fl, st1) in
     wr64le(wr64le(wr64le(st1 + (_cs & 0), 48, fl), 56, 0), 40, 0)) :
    st1;

fn scan_chunk_step(st:int, i:int) -> int =
  let c = ub(rd64le(st, 0), i) in
  (c == 10) ?
    (let s1 = process_line(st) in wr64le(s1, 32, 0)) :
    (let ll = rd64le(st, 32) in
     (ll + 1 < 65536) ?
       (let x = wr_b(rd64le(st, 8), ll, c) in
        (x >= 0) ? wr64le(st, 32, ll + 1) : st) :
       st);

effect(read)
fn read_loop_step(rs:int, i:int) -> int =
  (rd64le(rs, 8) != 0) ? rs :
  let fd = rd64le(rs, 0) in
  let st = rs - 112 in
  let n = fx_read(fd, rd64le(st, 0), 65536) in
  (n < 0) ? wr64le(wr64le(rs, 16, 1), 8, 1) :
  (n == 0) ? wr64le(rs, 8, 1) :
  let _sc = iterate(scan_chunk_step, n, st) in
  rs + (_sc & 0);

fn metric_step(m:int, i:int) -> int =
  let ph = rd64le(m, 16) in
  (ph == 2) ? m :
  let c = ub(rd64le(m, 0), i) in
  (ph == 0) ? ((c == 40) ? wr64le(m, 16, 1) : m) :
  (c == 41) ? wr64le(m, 16, 2) :
  (is_space(c) != 0) ? m :
  let m1 = wr64le(m, 32, rd64le(m, 32) + 1) in
  let m2 = (c == 44) ? wr64le(m1, 24, rd64le(m1, 24) + 1) : m1 in
  (c == 58) ? wr64le(m2, 40, 1) : m2;

effect(fstat)
fn file_size(fd:int, st:int) -> int =
  let rc = fx_fstat(fd, st) in
  (rc == 0) ? rd64le(st, 48) : (0 - 1);

effect(write)
fn emit_usage(out:int) -> int =
  let _w1 = sys_write(2, "usage: gs_detect_scalars [--meta] <file.gs>\n", 44) in
  let _b = wr_b(out, 0, 0) in
  let _w2 = sys_write(2, out + (_b & 0), 1) in
  1 + ((_w1 + _w2) & 0);

effect(mmap, openat, fstat, read, write, close)
fn main() -> int =
  let ac = cli_argc() in
  let mem = fx_mmap(270336) in
  (mem < 0) ? 1 :
  let scr = mem + 266240 in
  let out = mem + 266368 in
  let stbuf = mem + 266496 in
  let meta = (ac == 3 && is_meta_flag(cli_argv_ptr(1), scr) != 0) ? 1 : 0 in
  (ac != 2 && meta == 0) ? emit_usage(out) :
  let path = (meta != 0) ? cli_argv_ptr(2) : cli_argv_ptr(1) in
  let fd = fx_open_nf(path) in
  (fd < 0) ?
    (let _w = sys_write(2, "ERR: cannot open file\n", 22) in 1 + (_w & 0)) :
  let fsz = file_size(fd, stbuf) in
  let src_sz = (fsz >= 0) ? fsz : 0 in
  let st = mem + 262144 in
  let st0 = wr64le(wr64le(wr64le(wr64le(st, 0, mem), 8, mem + 65536), 16, mem + 131072), 24, mem + 196608) in
  let st1 = wr64le(wr64le(wr64le(wr64le(st0, 32, 0), 40, 0), 48, 0), 56, 0) in
  let rs0 = wr64le(wr64le(wr64le(st1 + 112, 0, fd + (fsz & 0)), 8, 0), 16, 0) in
  let rs1 = iterate(read_loop_step, 4096, rs0) in
  let _c = fx_close(fd) in
  (rd64le(rs1, 16) != 0) ?
    (let _w = sys_write(2, "ERR: read failed\n", 17) in 1 + ((_w + _c) & 0)) :
  let st_end = (rd64le(st1, 32) > 0) ? process_line(st1) : st1 in
  let sig_len = rd64le(st_end, 48) in
  let has_sig = (sig_len > 0) ? 1 : 0 in
  let m0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(st_end + 144, 0, mem + 196608), 8, sig_len), 16, 0), 24, 0), 32, 0), 40, 0) in
  let mf = (has_sig != 0) ? iterate(metric_step, sig_len, m0) : m0 in
  let commas = rd64le(mf, 24) in
  let pbytes = rd64le(mf, 32) in
  let hcol = rd64le(mf, 40) in
  let empty = (pbytes == 0) ? 1 : 0 in
  let scalars = (empty != 0) ? 0 : (commas + 1) in
  let _e = (meta != 0) ?
    (let _1 = emit_u64(has_sig, out, scr) in
     let _2 = sys_write(1, " ", 1) in
     let _3 = emit_u64(empty, out, scr) in
     let _4 = sys_write(1, " ", 1) in
     let _5 = emit_u64(commas, out, scr) in
     let _6 = sys_write(1, " ", 1) in
     let _7 = emit_u64(pbytes, out, scr) in
     let _8 = sys_write(1, " ", 1) in
     let _9 = emit_u64(hcol, out, scr) in
     let _10 = sys_write(1, " ", 1) in
     let _11 = emit_u64(src_sz, out, scr) in
     let _12 = sys_write(1, " ", 1) in
     let _13 = emit_u64(scalars, out, scr) in
     let _14 = sys_write(1, "\n", 1) in
     (_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14) & 0) :
    (let _1 = emit_u64(scalars, out, scr) in
     let _2 = sys_write(1, "\n", 1) in
     (_1+_2) & 0) in
  (_e + _c) & 0;
