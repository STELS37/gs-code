// tools/gs-gso-linker/gs_o32_backend.gs — Pure-GS zero-libc Backend .o32 Function-Section Emitter v2
// Contour 1 / Mission 1.2: Compiles multi-module .gs sources directly into variable-length x86-64
// SysV ABI function sections + deterministic E8 <rel32> call relocation tables + manifest.o32
// feeding directly into tools/gs-gso-linker/gs_chunk_cache.gs (link|link-verify).
//
// Supported per function (expression or block body):
//   fn f(p0:int, ..., p5:int) -> int = <expr>;
//   fn f(p0:int, ..., p5:int) -> int = {
//     let x = <expr>;
//     x = <expr>;
//     if (<cond>) { ... } else { ... }
//     while (<cond>) { ... }
//     return <expr>;
//   };
//   <expr>: ints, unary '-', vars/params, parens, + - * & | ^ == != < <= > >=, calls f(a0..a5)
//   Entry function `main` is always assigned sym_id = 0 for _start linkage.
//
// Zero external hand-written manifest, zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc.
//
// Memory map in 2 MB mmap arena (b):
//   0..255        : scalar state
//     48=n_fns, 56=src_len, 64=scan_pos, 72=err, 80=total_relocs, 88=total_bytes,
//     96=cdir_len, 104=sec_dir_len, 112=man_len, 120=cur_fn, 128=code_len,
//     136=n_relocs, 144=op_top, 152=call_top, 160=t0, 168=expr_end, 176=expr_pos,
//     184=cur_n_vars, 192=tok_len, 200=tok_off, 208=main_idx, 216=cf_top, 224=tmp0,
//     232=expect_operand, 240=stmt_end, 248=has_ret
//   256..271      : clock_gettime timespec
//   272..335      : decimal scratch
//   4096..4607    : cache_dir string
//   4608..5119    : sec_dir string (<cache_dir>/sec)
//   5120..5631    : cur_path scratch
//   5632..6143    : src_path scratch
//   8192..139263  : concatenated source buffer (128 KB)
//   2097152..2230271: fn table (1040 * 128 B):
//     +0 sym_id, +4 name_len, +8 name_off, +12 n_params, +16 body_off, +20 body_len,
//     +24 p_name_off[0..5], +48 p_name_len[0..5], +72 is_block
//   212992..229375: operator stack (2048 * 8 B): +0 kind (1=op,2=lparen), +1 prec, +4 val
//   229376..245759: call frame stack (512 * 16 B): +0 target_sid, +8 arg_count
//   245760..246783: local/param var table for current fn (64 * 16 B): +0 name_off (u32), +4 name_len (u32)
//   249856..258047: control-flow stack (64 * 16 B): +0 kind (1=if_then,2=if_else,3=while), +4 p0 (u32), +8 p1 (u32)
//   262144..327679: emitted x86-64 code buffer for current fn (64 KB)
//   327680..360447: reloc table for current fn (4096 * 8 B): +0 patch_off, +4 target_sid
//   393216..524287: manifest.o32 output buffer (128 KB)

effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn wr32(b:int, o:int, v:int) -> int =
  let _0 = sb(b, o, v) in
  let _1 = sb(b, o + 1, v >> 8) in
  let _2 = sb(b, o + 2, v >> 16) in
  let _3 = sb(b, o + 3, v >> 24) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn wr64(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;

effect(mmap)
fn rd32(b:int, o:int) -> int =
  gb(b, o) | (gb(b, o + 1) << 8) | (gb(b, o + 2) << 16) | (gb(b, o + 3) << 24);

effect(mmap)
fn rd64(b:int, o:int) -> int =
  buf_u64(b, o);

effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  let src = rd64(b, 8) in
  sb(b, dst + i, gb(b, src + i)) != 999999999 ? b : b;

effect(mmap)
fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b :
  (dst > src && dst < src + n) ?
    (let _p = wr64(b, 0, dst) + wr64(b, 8, src) in
     _p != 999999999 ? iterate(memcpy_step, n, b) : b) :
    (buf_copy(b + dst, b + src, n) != 0 ? b : b);

effect(mmap)
fn cstrlen_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (gb(b, rd64(b, 0) + i) == 0 ? i : acc);

effect(mmap)
fn cstrlen(b:int, off:int, maxn:int) -> int =
  let _p = wr64(b, 0, off) in
  let r = _p != 999999999 ? iterate(cstrlen_step, maxn, -1, b) : -1 in
  r < 0 ? maxn : r;

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  let src = rd64(b, 8) in
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let c = buf_byte(src, i) & 255 in
    let _w = sb(b, dst + i, c) in
    (c == 0 ? ((_w + wr64(b, 16, 1)) != 999999999 ? b : b) : (_w != 999999999 ? b : b))
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let p = cli_argv_ptr(idx) in
  let _s = wr64(b, 0, dst) + wr64(b, 8, p) + wr64(b, 16, 0) in
  let b1 = _s != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  sb(b1, dst + maxn - 1, 0) != 999999999 ? b1 : b1;

effect(mmap, openat, read, close)
fn read_nofollow(b:int, path_off:int, dst_off:int, maxn:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, b + dst_off, maxn) in
    let _c = sys_close(fd) in
    _c != 999999999 ? n : n
  );

effect(mmap, openat, write, close)
fn write_nofollow(b:int, path_off:int, src_off:int, n:int, mode:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131649, mode) in
  fd < 0 ? -1 : (
    let w = sys_write(fd, b + src_off, n) in
    let _c = sys_close(fd) in
    _c != 999999999 ? w : w
  );

effect(mmap, clock_gettime)
fn now_us(b:int) -> int =
  let rc = sys_clock_gettime(1, b + 256) in
  rc != 0 ? 0 : (rd64(b, 256) * 1000000 + rd64(b, 264) / 1000);

effect(mmap)
fn fmt_dec_step(b:int, i:int) -> int =
  let v = rd64(b, 272) in
  let n = rd64(b, 280) in
  (v == 0 && n > 0) ? b : (
    let d = v % 10 in
    let _w0 = sb(b, 288 + n, 48 + d) in
    let _w1 = _w0 != 999999999 ? wr64(b, 272, v / 10) : 0 in
    let _w2 = _w1 != 999999999 ? wr64(b, 280, n + 1) : 0 in
    _w2 != 999999999 ? b : b
  );

effect(mmap)
fn fmt_dec_rev(b:int, i:int) -> int =
  let n = rd64(b, 280) in
  let dst = rd64(b, 24) in
  sb(b, dst + i, gb(b, 288 + n - 1 - i)) != 999999999 ? b : b;

effect(mmap)
fn append_dec(b:int, dst:int, v:int) -> int =
  let uv = v < 0 ? 0 : v in
  let _s = wr64(b, 272, uv) + wr64(b, 280, 0) + wr64(b, 24, dst) in
  let b1 = _s != 999999999 ? iterate(fmt_dec_step, 20, b) : b in
  let n = rd64(b1, 280) in
  let b2 = iterate(fmt_dec_rev, n, b1) in
  b2 != 999999999 ? (dst + n) : (dst + n);

effect(mmap)
fn emit_u8(b:int, v:int) -> int =
  let pos = rd64(b, 128) in
  let _w = sb(b, 262144 + pos, v) + wr64(b, 128, pos + 1) in
  _w != 999999999 ? b : b;

effect(mmap)
fn emit_u32(b:int, v:int) -> int =
  let pos = rd64(b, 128) in
  let _w = wr32(b, 262144 + pos, v) + wr64(b, 128, pos + 4) in
  _w != 999999999 ? b : b;

effect(mmap)
fn emit_b2(b:int, v0:int, v1:int) -> int = emit_u8(emit_u8(b, v0), v1);
effect(mmap)
fn emit_b3(b:int, v0:int, v1:int, v2:int) -> int = emit_u8(emit_b2(b, v0, v1), v2);
effect(mmap)
fn emit_b4(b:int, v0:int, v1:int, v2:int, v3:int) -> int = emit_u8(emit_b3(b, v0, v1, v2), v3);
effect(mmap)
fn emit_b5(b:int, v0:int, v1:int, v2:int, v3:int, v4:int) -> int = emit_u8(emit_b4(b, v0, v1, v2, v3), v4);
effect(mmap)
fn emit_b6(b:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int) -> int = emit_u8(emit_b5(b, v0, v1, v2, v3, v4), v5);

effect(mmap)
fn is_space(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
effect(mmap)
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
effect(mmap)
fn is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
effect(mmap)
fn is_ident_cont(c:int) -> int =
  (is_ident_start(c) == 1 || is_digit(c) == 1) ? 1 : 0;

effect(mmap)
fn skip_ws_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  p >= lim ? b : (
    let c = gb(b, 8192 + p) in
    rd64(b, 224) == 1 ? (
      let _u = wr64(b, 64, p + 1) + (c == 10 ? wr64(b, 224, 0) : 0) in
      _u != 999999999 ? b : b
    ) : (
      is_space(c) == 1 ? (wr64(b, 64, p + 1) != 999999999 ? b : b) : (
        (c == 47 && p + 1 < lim && gb(b, 8192 + p + 1) == 47) ? (
          let _u = wr64(b, 64, p + 2) + wr64(b, 224, 1) in
          _u != 999999999 ? b : b
        ) : b
      )
    )
  );

effect(mmap)
fn skip_ws(b:int, pos:int, lim:int) -> int =
  (pos >= lim || (gb(b, 8192 + pos) != 32 && gb(b, 8192 + pos) != 10 && gb(b, 8192 + pos) != 13 && gb(b, 8192 + pos) != 9 && gb(b, 8192 + pos) != 47)) ? pos : (
    let rem = lim - pos + 1 in
    let _s = wr64(b, 64, pos) + wr64(b, 56, lim) + wr64(b, 224, 0) in
    let n1 = rem > 64 ? 64 : rem in
    let b1 = _s != 999999999 ? iterate(skip_ws_step, n1, b) : b in
    let p1 = rd64(b1, 64) in
    (rem > 64 && p1 < lim && (gb(b1, 8192 + p1) == 32 || gb(b1, 8192 + p1) == 10 || gb(b1, 8192 + p1) == 13 || gb(b1, 8192 + p1) == 9 || gb(b1, 8192 + p1) == 47)) ? (
      let b2 = iterate(skip_ws_step, lim - p1 + 1, b1) in
      rd64(b2, 64)
    ) : p1
  );

effect(mmap)
fn scan_ident_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  (p < lim && is_ident_cont(gb(b, 8192 + p)) == 1) ? (wr64(b, 64, p + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn scan_ident_end(b:int, pos:int, lim:int) -> int =
  let _s = wr64(b, 64, pos) + wr64(b, 56, lim) in
  let b1 = _s != 999999999 ? iterate(scan_ident_step, 64, b) : b in
  rd64(b1, 64);

effect(mmap)
fn scan_num_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  (p < lim && is_digit(gb(b, 8192 + p)) == 1) ? (
    let v = rd64(b, 224) * 10 + (gb(b, 8192 + p) - 48) in
    let _u = wr64(b, 64, p + 1) + wr64(b, 224, v) in
    _u != 999999999 ? b : b
  ) : b;

effect(mmap)
fn scan_until_char_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  let ch = rd64(b, 224) in
  (p < lim && gb(b, 8192 + p) != ch) ? (wr64(b, 64, p + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn scan_until_char(b:int, pos:int, lim:int, ch:int) -> int =
  let rem = lim - pos + 1 in
  let _s = wr64(b, 64, pos) + wr64(b, 56, lim) + wr64(b, 224, ch) in
  let n1 = rem > 128 ? 128 : rem in
  let b1 = _s != 999999999 ? iterate(scan_until_char_step, n1, b) : b in
  let p1 = rd64(b1, 64) in
  (rem > 128 && p1 < lim && gb(b1, 8192 + p1) != ch) ? (
    let b2 = iterate(scan_until_char_step, lim - p1 + 1, b1) in
    rd64(b2, 64)
  ) : p1;

// Match balanced { ... } starting at '{' (pos), returns offset of matching '}' or lim
effect(mmap)
fn match_brace_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  let d = rd64(b, 224) in
  (p >= lim || d == 0) ? b : (
    let c = gb(b, 8192 + p) in
    let d2 = c == 123 ? (d + 1) : (c == 125 ? (d - 1) : d) in
    let _u = wr64(b, 224, d2) + wr64(b, 64, d2 == 0 ? p : (p + 1)) in
    _u != 999999999 ? b : b
  );

effect(mmap)
fn match_brace(b:int, pos:int, lim:int) -> int =
  let _s = wr64(b, 64, pos + 1) + wr64(b, 56, lim) + wr64(b, 224, 1) in
  let b1 = _s != 999999999 ? iterate(match_brace_step, lim - pos + 1, b) : b in
  rd64(b1, 64);

// Match balanced ( ... ) starting at '(' (pos), returns offset of matching ')' or lim
effect(mmap)
fn match_paren_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  let d = rd64(b, 224) in
  (p >= lim || d == 0) ? b : (
    let c = gb(b, 8192 + p) in
    let d2 = c == 40 ? (d + 1) : (c == 41 ? (d - 1) : d) in
    let _u = wr64(b, 224, d2) + wr64(b, 64, d2 == 0 ? p : (p + 1)) in
    _u != 999999999 ? b : b
  );

effect(mmap)
fn match_paren(b:int, pos:int, lim:int) -> int =
  let _s = wr64(b, 64, pos + 1) + wr64(b, 56, lim) + wr64(b, 224, 1) in
  let b1 = _s != 999999999 ? iterate(match_paren_step, lim - pos + 1, b) : b in
  rd64(b1, 64);

effect(mmap)
fn eq_bytes_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc : (gb(b, rd64(b, 0) + i) ^ gb(b, rd64(b, 8) + i));

effect(mmap)
fn name_eq(b:int, off1:int, len1:int, off2:int, len2:int) -> int =
  len1 != len2 ? 0 : (
    let _s = wr64(b, 0, 8192 + off1) + wr64(b, 8, 8192 + off2) in
    let diff = _s != 999999999 ? iterate(eq_bytes_step, len1, 0, b) : 1 in
    diff == 0 ? 1 : 0
  );

effect(mmap)
fn is_kw2(b:int, off:int, len:int, c0:int, c1:int) -> int =
  (len == 2 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1) ? 1 : 0;

effect(mmap)
fn is_kw3(b:int, off:int, len:int, c0:int, c1:int, c2:int) -> int =
  (len == 3 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2) ? 1 : 0;

effect(mmap)
fn is_kw4(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (len == 4 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2 && gb(b, 8192 + off + 3) == c3) ? 1 : 0;

effect(mmap)
fn is_kw5(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (len == 5 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2 && gb(b, 8192 + off + 3) == c3 && gb(b, 8192 + off + 4) == c4) ? 1 : 0;

effect(mmap)
fn is_kw6(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (len == 6 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2 && gb(b, 8192 + off + 3) == c3 && gb(b, 8192 + off + 4) == c4 && gb(b, 8192 + off + 5) == c5) ? 1 : 0;

effect(mmap)
fn is_kw7(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  (len == 7 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2 && gb(b, 8192 + off + 3) == c3 && gb(b, 8192 + off + 4) == c4 && gb(b, 8192 + off + 5) == c5 && gb(b, 8192 + off + 6) == c6) ? 1 : 0;

effect(mmap)
fn is_kw8(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (len == 8 && gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2 && gb(b, 8192 + off + 3) == c3 && gb(b, 8192 + off + 4) == c4 && gb(b, 8192 + off + 5) == c5 && gb(b, 8192 + off + 6) == c6 && gb(b, 8192 + off + 7) == c7) ? 1 : 0;

effect(mmap)
fn is_kw10(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, c8:int, c9:int) -> int =
  len == 10 ?
  (gb(b, 8192 + off) == c0 && gb(b, 8192 + off + 1) == c1 && gb(b, 8192 + off + 2) == c2 && gb(b, 8192 + off + 3) == c3 &&
   gb(b, 8192 + off + 4) == c4 && gb(b, 8192 + off + 5) == c5 && gb(b, 8192 + off + 6) == c6 && gb(b, 8192 + off + 7) == c7 &&
   gb(b, 8192 + off + 8) == c8 && gb(b, 8192 + off + 9) == c9) ? 1 : 0 : 0;

effect(mmap)
fn parse_params_step(b:int, i:int) -> int =
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  let done = rd64(b, 224) in
  done != 0 || p >= lim ? b : (
    let p1 = skip_ws(b, p, lim) in
    p1 >= lim ? b : (
      let c = gb(b, 8192 + p1) in
      c == 41 ? (
        let _u = wr64(b, 64, p1 + 1) + wr64(b, 224, 1) in
        _u != 999999999 ? b : b
      ) : (
        c == 44 ? (wr64(b, 64, p1 + 1) != 999999999 ? b : b) : (
          is_ident_start(c) == 1 ? (
            let e_id = scan_ident_end(b, p1, lim) in
            let plen = e_id - p1 in
            let fn_idx = rd64(b, 120) in
            let ent = 2097152 + fn_idx * 128 in
            let np = rd32(b, ent + 12) in
            let _sp = np < 6 ? (
              wr32(b, ent + 24 + np * 4, p1) +
              wr32(b, ent + 48 + np * 4, plen) +
              wr32(b, ent + 12, np + 1)
            ) : (np < 10 ? (
              wr32(b, ent + 76 + (np - 6) * 4, p1) +
              wr32(b, ent + 92 + (np - 6) * 4, plen) +
              wr32(b, ent + 12, np + 1)
            ) : 0) in
            let p2 = _sp != 999999999 ? skip_ws(b, e_id, lim) : e_id in
            let p3 = (p2 < lim && gb(b, 8192 + p2) == 58) ? (
              scan_ident_end(b, skip_ws(b, p2 + 1, lim), lim)
            ) : p2 in
            wr64(b, 64, p3) != 999999999 ? b : b
          ) : (wr64(b, 64, p1 + 1) != 999999999 ? b : b)
        )
      )
    )
  );

// Pass 1: discover all `fn <name>(...) -> int = <expr>;` OR `= { <stmts> };`
// Entrypoint priority: main (1) always wins; solve / app_main fill in if no main seen yet.
effect(mmap)
fn maybe_set_entry(b:int, off:int, nlen:int, fn_idx:int) -> int =
  is_kw4(b, off, nlen, 109, 97, 105, 110) == 1 ? wr64(b, 208, fn_idx) :
  (rd64(b, 208) < 0 && (is_kw5(b, off, nlen, 115, 111, 108, 118, 101) == 1 ||
                        is_kw8(b, off, nlen, 97, 112, 112, 95, 109, 97, 105, 110) == 1))
    ? wr64(b, 208, fn_idx) : 0;

effect(mmap)
fn parse_fns_step(b:int, i:int) -> int =
  let p = rd64(b, 176) in
  let lim = rd64(b, 168) in
  p >= lim ? b : (
    let p1 = skip_ws(b, p, lim) in
    p1 >= lim ? (wr64(b, 176, lim) != 999999999 ? b : b) : (
      (p1 + 2 < lim &&
       gb(b, 8192 + p1) == 102 &&
       gb(b, 8192 + p1 + 1) == 110 &&
       is_space(gb(b, 8192 + p1 + 2)) == 1) ? (
        let p2 = skip_ws(b, p1 + 2, lim) in
        let e_nm = scan_ident_end(b, p2, lim) in
        let nlen = e_nm - p2 in
        let fn_idx = rd64(b, 48) in
        (nlen <= 0 || fn_idx >= 1040) ? (wr64(b, 176, e_nm + 1) != 999999999 ? b : b) : (
          let ent = 2097152 + fn_idx * 128 in
          let _si = wr32(b, ent + 0, fn_idx) + wr32(b, ent + 4, nlen) + wr32(b, ent + 8, p2) + wr32(b, ent + 12, 0) + wr32(b, ent + 72, 0) + wr64(b, 120, fn_idx) in
          let p3 = _si != 999999999 ? skip_ws(b, e_nm, lim) : e_nm in
          (p3 < lim && gb(b, 8192 + p3) == 40) ? (
            let _ps = wr64(b, 64, p3 + 1) + wr64(b, 56, lim) + wr64(b, 224, 0) in
            let bp = _ps != 999999999 ? iterate(parse_params_step, 32, b) : b in
            let p4 = rd64(bp, 64) in
            let p_eq = scan_until_char(bp, p4, lim, 61) in
            let pb = skip_ws(bp, p_eq + 1, lim) in
            (p_eq < lim && pb < lim && gb(bp, 8192 + pb) == 123) ? (
              // Block body { ... }
              let p_end = match_brace(bp, pb, lim) in
              let p_after = skip_ws(bp, p_end + 1, lim) in
              let p_next = (p_after < lim && gb(bp, 8192 + p_after) == 59) ? (p_after + 1) : (p_end + 1) in
              let _sb = wr32(bp, ent + 16, pb + 1) + wr32(bp, ent + 20, p_end - (pb + 1)) + wr32(bp, ent + 72, 1) in
              let _sm = maybe_set_entry(bp, p2, nlen, fn_idx) in
              let _sn = wr64(bp, 48, fn_idx + 1) + wr64(bp, 176, p_next) in
              (_sb + _sm + _sn) != 999999999 ? bp : bp
            ) : (
              // Expression body up to ';'
              let p_sc = scan_until_char(bp, p_eq + 1, lim, 59) in
              (p_eq < lim && p_sc < lim) ? (
                let _sb = wr32(bp, ent + 16, p_eq + 1) + wr32(bp, ent + 20, p_sc - (p_eq + 1)) + wr32(bp, ent + 72, 0) in
                let _sm = maybe_set_entry(bp, p2, nlen, fn_idx) in
                let _sn = wr64(bp, 48, fn_idx + 1) + wr64(bp, 176, p_sc + 1) in
                (_sb + _sm + _sn) != 999999999 ? bp : bp
              ) : (wr64(bp, 176, lim) != 999999999 ? bp : bp)
            )
          ) : (wr64(b, 176, p3 + 1) != 999999999 ? b : b)
        )
      ) : (
        let p_nx = scan_until_char(b, p1, lim, 10) in
        wr64(b, 176, p_nx + 1) != 999999999 ? b : b
      )
    )
  );

// Bounded O(1) open-addressing symbol hash table at 2300000 (4096 * 4B = 16KB).
// Scratch: 2316384 = base slot, 2316392 = fn_idx. Stores fn_idx + 1 (0 = empty).
effect(mmap)
fn sym_zero_step(b:int, i:int) -> int =
  wr64(b, 2300000 + i * 8, 0) != 999999999 ? b : b;

effect(mmap)
fn sym_hash_step(acc:int, i:int, b:int) -> int =
  ((acc ^ gb(b, 8192 + rd64(b, 200) + i)) * 16777619) & 4294967295;

effect(mmap)
fn sym_hash(b:int, off:int, len:int) -> int =
  let _p = wr64(b, 200, off) in
  _p != 999999999 ? iterate(sym_hash_step, len, 2166136261, b) : 0;

effect(mmap)
fn sym_insert_step(acc:int, probe:int, b:int) -> int =
  acc != 0 ? acc : (
    let slot = (rd64(b, 2316384) + probe) & 4095 in
    let so = 2300000 + slot * 4 in
    rd32(b, so) == 0 ? (
      let _w = wr32(b, so, rd64(b, 2316392) + 1) in
      _w != 999999999 ? 1 : 1
    ) : 0
  );

effect(mmap)
fn assign_sym_step(b:int, i:int) -> int =
  let main_idx = rd64(b, 208) in
  let ent = 2097152 + i * 128 in
  let sid = i == main_idx ? 0 : (i < main_idx ? i + 1 : i) in
  let _ws = wr32(b, ent + 0, sid) in
  let slot0 = sym_hash(b, rd32(b, ent + 8), rd32(b, ent + 4)) & 4095 in
  let so0 = 2300000 + slot0 * 4 in
  rd32(b, so0) == 0 ? (
    (_ws + wr32(b, so0, i + 1)) != 999999999 ? b : b
  ) : (
    let _p = _ws + wr64(b, 2316384, slot0) + wr64(b, 2316392, i) in
    let r1 = _p != 999999999 ? iterate(sym_insert_step, 64, 0, b) : 0 in
    let _r2 = r1 == 0 ? iterate(sym_insert_step, 4096, 0, b) : r1 in
    _r2 != 999999999 ? b : b
  );

effect(mmap)
fn lookup_sym_step(acc:int, probe:int, b:int) -> int =
  acc != -1 ? acc : (
    let slot = (rd64(b, 2316384) + probe) & 4095 in
    let sv = rd32(b, 2300000 + slot * 4) in
    sv == 0 ? -2 : (
      let ent = 2097152 + (sv - 1) * 128 in
      let len = rd64(b, 192) in
      (rd32(b, ent + 4) == len && name_eq(b, rd64(b, 200), len, rd32(b, ent + 8), len) == 1) ? rd32(b, ent + 0) : -1
    )
  );

effect(mmap)
fn lookup_sym(b:int, off:int, len:int) -> int =
  let slot0 = sym_hash(b, off, len) & 4095 in
  let sv0 = rd32(b, 2300000 + slot0 * 4) in
  sv0 == 0 ? -1 : (
    let ent0 = 2097152 + (sv0 - 1) * 128 in
    (rd32(b, ent0 + 4) == len && name_eq(b, off, len, rd32(b, ent0 + 8), len) == 1) ? rd32(b, ent0 + 0) : (
      let _s = wr64(b, 200, off) + wr64(b, 192, len) + wr64(b, 2316384, (slot0 + 1) & 4095) in
      let r1 = _s != 999999999 ? iterate(lookup_sym_step, 64, -1, b) : -2 in
      let r2 = r1 == -1 ? iterate(lookup_sym_step, 4096, -1, b) : r1 in
      r2 < 0 ? -1 : r2
    )
  );

// Local/param variable table helpers (max 64 slots at 245760 + idx*16)
effect(mmap)
fn lookup_var_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (
    let vo = 245760 + i * 16 in
    name_eq(b, rd64(b, 200), rd64(b, 192), rd32(b, vo), rd32(b, vo + 4)) == 1 ? i : -1
  );

effect(mmap)
fn lookup_var(b:int, off:int, len:int) -> int =
  let nv = rd64(b, 184) in
  let _s = wr64(b, 200, off) + wr64(b, 192, len) in
  _s != 999999999 ? iterate(lookup_var_step, nv, -1, b) : -1;

effect(mmap)
fn add_var(b:int, off:int, len:int) -> int =
  let ex = lookup_var(b, off, len) in
  ex >= 0 ? ex : (
    let nv = rd64(b, 184) in
    nv >= 64 ? -1 : (
      let vo = 245760 + nv * 16 in
      let _w = wr32(b, vo, off) + wr32(b, vo + 4, len) + wr64(b, 184, nv + 1) in
      _w != 999999999 ? nv : nv
    )
  );


// Emit disp32 load/store for up to 64 local/param slots within sub rsp, 512 frame
effect(mmap)
fn emit_load_var_push(b:int, vidx:int) -> int =
  let disp = 0 - ((vidx + 1) * 8) in
  vidx < 16
    ? emit_b5(b, 72, 139, 69, (256 - (vidx + 1) * 8) & 255, 80)
    : emit_u8(emit_u32(emit_b3(b, 72, 139, 133), disp), 80);

effect(mmap)
fn emit_pop_store_var(b:int, vidx:int) -> int =
  let disp = 0 - ((vidx + 1) * 8) in
  vidx < 16
    ? emit_b5(b, 88, 72, 137, 69, (256 - (vidx + 1) * 8) & 255)
    : emit_u32(emit_b4(b, 88, 72, 137, 133), disp);

effect(mmap)
fn init_param_var_step(b:int, i:int) -> int =
  let ent = 2097152 + rd64(b, 120) * 128 in
  let vo = 245760 + i * 16 in
  let po = i < 6 ? rd32(b, ent + 24 + i * 4) : rd32(b, ent + 76 + (i - 6) * 4) in
  let pl = i < 6 ? rd32(b, ent + 48 + i * 4) : rd32(b, ent + 92 + (i - 6) * 4) in
  let _w = wr32(b, vo, po) + wr32(b, vo + 4, pl) in
  _w != 999999999 ? b : b;

// Emit binary op (pops rbx=rhs, rax=lhs; pushes rax)
// Supports + - * & | ^ == ('=') != ('!') < ('<') <= ('L') > ('>') >= ('G')
effect(mmap)
fn emit_cmp(b:int, setcc:int) -> int =
  // 5B 58 48 39 D8 (pop rbx; pop rax; cmp rax, rbx)
  // 0F <setcc> C0 48 0F B6 C0 50 (setcc al; movzx rax, al; push rax)
  emit_b4(emit_b4(emit_b5(b, 91, 88, 72, 57, 216), 15, setcc, 192, 72), 15, 182, 192, 80);

effect(mmap)
fn emit_binop_ext(b:int, ch:int) -> int =
  ch == 47 ? emit_b3(emit_b6(b, 91, 88, 72, 153, 72, 247), 251, 80, 144) : ( // /
  ch == 37 ? emit_b3(emit_b6(b, 91, 88, 72, 153, 72, 247), 251, 82, 144) : ( // %
  ch == 83 ? emit_b6(b, 89, 88, 72, 211, 224, 80) : (                        // <<
  ch == 82 ? emit_b6(b, 89, 88, 72, 211, 248, 80) : (                        // >>
  ch == 65 ? emit_b6(emit_b6(emit_b6(emit_b2(b, 91, 88), 72, 133, 192, 15, 149, 192), 72, 133, 219, 15, 149, 195), 32, 216, 15, 182, 192, 80) : ( // &&
  ch == 79 ? emit_b6(emit_b6(emit_b6(emit_b2(b, 91, 88), 72, 133, 192, 15, 149, 192), 72, 133, 219, 15, 149, 195), 8, 216, 15, 182, 192, 80) : b  // ||
  )))));

effect(mmap)
fn emit_binop(b:int, ch:int) -> int =
  ch == 61 ? emit_cmp(b, 148) : (      // == sete (0x94)
  ch == 33 ? emit_cmp(b, 149) : (      // != setne (0x95)
  ch == 60 ? emit_cmp(b, 156) : (      // <  setl (0x9C)
  ch == 76 ? emit_cmp(b, 158) : (      // <= setle (0x9E)
  ch == 62 ? emit_cmp(b, 159) : (      // >  setg (0x9F)
  ch == 71 ? emit_cmp(b, 157) : (      // >= setge (0x9D)
  (ch == 47 || ch == 37 || ch == 83 || ch == 82 || ch == 65 || ch == 79) ? emit_binop_ext(b, ch) : (
    let b1 = emit_b2(b, 91, 88) in
    let b2 =
      ch == 43 ? emit_b3(b1, 72, 1, 216) : (          // add rax, rbx
      ch == 45 ? emit_b3(b1, 72, 41, 216) : (         // sub rax, rbx
      ch == 42 ? emit_b4(b1, 72, 15, 175, 195) : (    // imul rax, rbx
      ch == 38 ? emit_b3(b1, 72, 33, 216) : (         // and rax, rbx
      ch == 124 ? emit_b3(b1, 72, 9, 216) : (         // or rax, rbx
      ch == 94 ? emit_b3(b1, 72, 49, 216) : b1        // xor rax, rbx
    ))))) in
    emit_u8(b2, 80)
  )))))));

effect(mmap)
fn emit_neg(b:int) -> int =
  emit_b6(b, 88, 72, 247, 216, 80, 144);

effect(mmap)
fn pop_arg_reg(b:int, reg_idx:int) -> int =
  reg_idx == 0 ? emit_u8(b, 95) : (
  reg_idx == 1 ? emit_u8(b, 94) : (
  reg_idx == 2 ? emit_u8(b, 90) : (
  reg_idx == 3 ? emit_u8(b, 89) : (
  reg_idx == 4 ? emit_b2(b, 65, 88) : (
  reg_idx == 5 ? emit_b2(b, 65, 89) : b
  )))));

effect(mmap)
fn emit_pop_args_step(b:int, i:int) -> int =
  pop_arg_reg(b, rd64(b, 224) - 1 - i);

effect(mmap)
fn emit_save_stk_arg_step(b:int, k:int) -> int =
  let disp = 0 - (136 + k * 8) in
  emit_u32(emit_b4(b, 88, 72, 137, 133), disp);

effect(mmap)
fn emit_push_stk_arg_step(b:int, k:int) -> int =
  let disp = 0 - (136 + k * 8) in
  emit_u32(emit_b2(b, 255, 181), disp);

effect(mmap)
fn emit_call(b:int, target_sid:int, nargs:int) -> int =
  target_sid == -2 ? emit_u8(emit_u32(emit_b3(b, 72, 141, 133), 0 - 456), 80) : (
  target_sid == -3 ? emit_b4(emit_b3(b, 91, 88, 72), 139, 4, 216, 80) : (
  target_sid == -4 ? emit_b4(emit_b4(b, 89, 91, 88, 72), 137, 12, 216, 81) : (
  target_sid == -5 ? emit_b5(b, 95, 88, 15, 5, 80) : (
  target_sid == -6 ? emit_b6(b, 94, 95, 88, 15, 5, 80) : (
  target_sid == -7 ? emit_b4(emit_b3(b, 90, 94, 95), 88, 15, 5, 80) : (
  target_sid == -8 ? emit_b5(emit_b4(b, 65, 90, 90, 94), 95, 88, 15, 5, 80) : (
  target_sid == -9 ? emit_u8(emit_u32(emit_b3(b, 72, 199, 192), 4259840), 80) : (
  target_sid == -10 ? emit_b4(emit_b4(b, 91, 88, 72, 15), 182, 4, 24, 80) : (
  target_sid == -11 ? emit_b3(emit_b4(b, 89, 91, 88, 136), 12, 24, 81) : (
  target_sid == -12 ? emit_b3(emit_b4(emit_b4(b, 90, 94, 95, 184), 2, 0, 0, 0), 15, 5, 80) : (
  target_sid == -13 ? emit_b4(emit_b4(b, 90, 94, 95, 49), 192, 15, 5, 80) : (
  target_sid == -14 ? emit_b3(emit_b4(emit_b4(b, 90, 94, 95, 184), 1, 0, 0, 0), 15, 5, 80) : (
  target_sid == -15 ? emit_b4(emit_b5(b, 95, 184, 3, 0, 0), 0, 15, 5, 80) : (
  target_sid == -16 ? emit_b4(emit_b6(emit_b6(b, 95, 72, 49, 192, 128, 60), 7, 0, 116, 5, 72, 255), 192, 235, 245, 80) : (
  target_sid == -17 ? emit_u8(emit_b4(emit_b6(emit_b6(b, 94, 95, 137, 242, 190, 65), 2, 0, 0, 184, 2, 0), 0, 0, 15, 5), 80) : (
  target_sid == -18 ? emit_b4(emit_b5(emit_b6(emit_b6(b, 91, 88, 129, 227, 255, 0), 0, 0, 72, 49, 216, 185), 147, 1, 0, 1, 72), 15, 175, 193, 80) : (
  target_sid == -19 ? emit_b3(emit_b6(b, 91, 88, 72, 49, 210, 72), 247, 243, 80) : (
  target_sid == -20 ? emit_b3(emit_b6(b, 91, 88, 72, 49, 210, 72), 247, 243, 82) : (
  target_sid == -21 ? emit_b6(b, 89, 88, 72, 211, 232, 80) : (
    let n_reg = nargs > 6 ? 6 : nargs in
    let n_stk = nargs > 6 ? (nargs - 6) : 0 in
    let b0 = n_stk > 0 ? iterate(emit_save_stk_arg_step, n_stk, b) : b in
    let _sa = wr64(b0, 224, n_reg) in
    let b1 = _sa != 999999999 ? iterate(emit_pop_args_step, n_reg, b0) : b0 in
    let b1b = n_stk > 0 ? iterate(emit_push_stk_arg_step, n_stk, b1) : b1 in
    let b2 = emit_u8(b1b, 232) in
    let patch_off = rd64(b2, 128) in
    let rc = rd64(b2, 136) in
    let _rr = wr32(b2, 327680 + rc * 8, patch_off) + wr32(b2, 327680 + rc * 8 + 4, target_sid) + wr64(b2, 136, rc + 1) in
    let b3 = _rr != 999999999 ? emit_u32(b2, 0) : b2 in
    let b4 = n_stk > 0 ? emit_b4(b3, 72, 131, 196, n_stk * 8) : b3 in
    emit_u8(b4, 80)
  ))))))))))))))))))));

// Operator stack helpers
effect(mmap)
fn op_push(b:int, kind:int, prec:int, val:int) -> int =
  let top = rd64(b, 144) in
  let o = 212992 + top * 8 in
  let _w = sb(b, o, kind) + sb(b, o + 1, prec) + wr32(b, o + 4, val) + wr64(b, 144, top + 1) in
  _w != 999999999 ? b : b;

effect(mmap)
fn op_prec(ch:int) -> int =
  ch == 126 ? 9 : (
  (ch == 42 || ch == 47 || ch == 37) ? 8 : (
  (ch == 43 || ch == 45) ? 7 : (
  (ch == 83 || ch == 82) ? 6 : (
  (ch == 61 || ch == 33 || ch == 60 || ch == 76 || ch == 62 || ch == 71) ? 5 : (
  ch == 38 ? 4 : (ch == 94 ? 3 : (ch == 124 ? 2 : (ch == 65 ? 1 : (ch == 79 ? 0 : -1)))))))));

effect(mmap)
fn op_pop_prec_step(b:int, i:int) -> int =
  let top = rd64(b, 144) in
  let min_prec = rd64(b, 224) in
  top <= 0 ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = gb(b, o) in
    let prec = gb(b, o + 1) in
    (kind == 1 && prec >= min_prec) ? (
      let val = rd32(b, o + 4) in
      let _pd = wr64(b, 144, top - 1) in
      let b1 = _pd != 999999999 ? b : b in
      val == 126 ? emit_neg(b1) : emit_binop(b1, val)
    ) : b
  );

effect(mmap)
fn op_pop_lparen_step(b:int, i:int) -> int =
  let top = rd64(b, 144) in
  let stop = rd64(b, 224) in
  (top <= 0 || stop != 0) ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = gb(b, o) in
    let val = rd32(b, o + 4) in
    let _pd = wr64(b, 144, top - 1) in
    let b1 = _pd != 999999999 ? b : b in
    kind == 2 ? (wr64(b1, 224, 1) != 999999999 ? b1 : b1) : (
      kind == 1 ? (val == 126 ? emit_neg(b1) : emit_binop(b1, val)) : b1
    )
  );

effect(mmap)
fn op_pop_all_step(b:int, i:int) -> int =
  let top = rd64(b, 144) in
  top <= 0 ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = gb(b, o) in
    let val = rd32(b, o + 4) in
    let _pd = wr64(b, 144, top - 1) in
    let b1 = _pd != 999999999 ? b : b in
    kind == 1 ? (val == 126 ? emit_neg(b1) : emit_binop(b1, val)) : b1
  );

// Emit position-independent .data string literal bytes starting at pos=p1+1 (after '"')
// Layout: E9 <len:u32> <bytes[0..len-1]> 48 8D 05 <-(len+7):u32> 50
// Uses scalars: 64=pos, 56=lim, 224=done, 200=str_len
effect(mmap)
fn emit_str_step(b:int, i:int) -> int =
  let done = rd64(b, 224) in
  let p = rd64(b, 64) in
  let lim = rd64(b, 56) in
  (done != 0 || p >= lim) ? b : (
    let c = gb(b, 8192 + p) in
    c == 34 ? (
      let _d = wr64(b, 224, 1) + wr64(b, 64, p + 1) in
      _d != 999999999 ? b : b
    ) : (
      (c == 92 && p + 1 < lim) ? (
        let e = gb(b, 8192 + p + 1) in
        let ch = e == 110 ? 10 : (e == 116 ? 9 : (e == 114 ? 13 : (e == 48 ? 0 : e))) in
        let b1 = emit_u8(b, ch) in
        let _u = wr64(b1, 64, p + 2) + wr64(b1, 200, rd64(b1, 200) + 1) in
        _u != 999999999 ? b1 : b1
      ) : (
        let b1 = emit_u8(b, c) in
        let _u = wr64(b1, 64, p + 1) + wr64(b1, 200, rd64(b1, 200) + 1) in
        _u != 999999999 ? b1 : b1
      )
    )
  );

effect(mmap)
fn emit_str_lit(b:int, start_after_q:int, lim:int) -> int =
  let b1 = emit_u8(b, 233) in
  let jmp_p = rd64(b1, 128) in
  let b2 = emit_u32(b1, 0) in
  let _st = wr64(b2, 64, start_after_q) + wr64(b2, 56, lim) + wr64(b2, 224, 0) + wr64(b2, 200, 0) in
  let b3 = _st != 999999999 ? iterate(emit_str_step, lim - start_after_q + 1, b2) : b2 in
  let b3z = emit_u8(b3, 0) in
  let slen = rd64(b3z, 200) + 1 in
  let _pj = wr32(b3z, 262144 + jmp_p, slen) in
  let b4 = _pj != 999999999 ? emit_u8(emit_u32(emit_b3(b3z, 72, 141, 5), 0 - (slen + 7)), 80) : b3z in
  let _out = wr64(b4, 176, rd64(b4, 64)) + wr64(b4, 232, 0) in
  _out != 999999999 ? b4 : b4;

effect(mmap)
fn op2_code(c:int, c1:int) -> int =
  (c == 38 && c1 == 38) ? 65 : (
  (c == 124 && c1 == 124) ? 79 : (
  (c == 60 && c1 == 60) ? 83 : (
  (c == 62 && c1 == 62) ? 82 : 0)));

effect(mmap)
fn push_op2(b:int, p1:int, code:int) -> int =
  let pr = op_prec(code) in
  let _sp = wr64(b, 224, pr) in
  let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
  let b2 = op_push(b1, 1, pr, code) in
  let _st = wr64(b2, 176, p1 + 2) + wr64(b2, 232, 1) in
  _st != 999999999 ? b2 : b2;

effect(mmap)
fn compile_expr_step(b:int, i:int) -> int =
  let p = rd64(b, 176) in
  let lim = rd64(b, 168) in
  let err = rd64(b, 72) in
  (err != 0 || p >= lim) ? b : (
    let p1 = skip_ws(b, p, lim) in
    p1 >= lim ? (wr64(b, 176, lim) != 999999999 ? b : b) : (
      let c = gb(b, 8192 + p1) in
      let c1 = (p1 + 1 < lim) ? gb(b, 8192 + p1 + 1) : 0 in
      is_digit(c) == 1 ? (
        let _ns = wr64(b, 64, p1) + wr64(b, 56, lim) + wr64(b, 224, 0) in
        let b1 = _ns != 999999999 ? iterate(scan_num_step, 20, b) : b in
        let pe = rd64(b1, 64) in
        let val = rd64(b1, 224) in
        let b2 = emit_u8(emit_u32(emit_u8(b1, 184), val), 80) in
        let _st = wr64(b2, 176, pe) + wr64(b2, 232, 0) in
        _st != 999999999 ? b2 : b2
      ) : (
        is_ident_start(c) == 1 ? (
          let e_id = scan_ident_end(b, p1, lim) in
          let idlen = e_id - p1 in
          let p2 = skip_ws(b, e_id, lim) in
          (p2 < lim && gb(b, 8192 + p2) == 40) ? (
            let sid =
              is_kw8(b, p1, idlen, 97, 114, 114, 95, 98, 97, 115, 101) == 1 ? -2 : (
              is_kw6(b, p1, idlen, 108, 111, 97, 100, 54, 52) == 1 ? -3 : (
              is_kw7(b, p1, idlen, 115, 116, 111, 114, 101, 54, 52) == 1 ? -4 : (
              is_kw8(b, p1, idlen, 115, 121, 115, 99, 97, 108, 108, 49) == 1 ? -5 : (
              is_kw8(b, p1, idlen, 115, 121, 115, 99, 97, 108, 108, 50) == 1 ? -6 : (
              is_kw8(b, p1, idlen, 115, 121, 115, 99, 97, 108, 108, 51) == 1 ? -7 : (
              is_kw8(b, p1, idlen, 115, 121, 115, 99, 97, 108, 108, 52) == 1 ? -8 : (
              is_kw8(b, p1, idlen, 98, 115, 115, 95, 98, 97, 115, 101) == 1 ? -9 : (
              is_kw5(b, p1, idlen, 108, 111, 97, 100, 56) == 1 ? -10 : (
              is_kw6(b, p1, idlen, 115, 116, 111, 114, 101, 56) == 1 ? -11 : (
              is_kw4(b, p1, idlen, 111, 112, 101, 110) == 1 ? -12 : (
              is_kw4(b, p1, idlen, 114, 101, 97, 100) == 1 ? -13 : (
              is_kw5(b, p1, idlen, 119, 114, 105, 116, 101) == 1 ? -14 : (
              is_kw5(b, p1, idlen, 99, 108, 111, 115, 101) == 1 ? -15 : (
              is_kw8(b, p1, idlen, 99, 115, 116, 114, 95, 108, 101, 110) == 1 ? -16 : (
              is_kw10(b, p1, idlen, 111, 112, 101, 110, 95, 99, 114, 101, 97, 116) == 1 ? -17 : (
              is_kw10(b, p1, idlen, 102, 110, 118, 49, 97, 95, 98, 121, 116, 101) == 1 ? -18 : (
              is_kw4(b, p1, idlen, 117, 100, 105, 118) == 1 ? -19 : (
              is_kw4(b, p1, idlen, 117, 109, 111, 100) == 1 ? -20 : (
              is_kw3(b, p1, idlen, 115, 104, 114) == 1 ? -21 :
              lookup_sym(b, p1, idlen)))))))))))))))))))) in
            sid == -1 ? (wr64(b, 72, 45) != 999999999 ? b : b) : (
              let p3 = skip_ws(b, p2 + 1, lim) in
              (p3 < lim && gb(b, 8192 + p3) == 41) ? (
                let b1 = emit_call(b, sid, 0) in
                let _st = wr64(b1, 176, p3 + 1) + wr64(b1, 232, 0) in
                _st != 999999999 ? b1 : b1
              ) : (
                let ct = rd64(b, 152) in
                let _cf = wr64(b, 229376 + ct * 16, sid) + wr64(b, 229376 + ct * 16 + 8, 1) + wr64(b, 152, ct + 1) in
                let b1 = _cf != 999999999 ? op_push(b, 2, 0, 1) : b in
                let _st = wr64(b1, 176, p2 + 1) + wr64(b1, 232, 1) in
                _st != 999999999 ? b1 : b1
              )
            )
          ) : (
            let vidx = lookup_var(b, p1, idlen) in
            vidx < 0 ? (wr64(b, 72, 46) != 999999999 ? b : b) : (
              let b1 = emit_load_var_push(b, vidx) in
              let _st = wr64(b1, 176, e_id) + wr64(b1, 232, 0) in
              _st != 999999999 ? b1 : b1
            )
          )
        ) : (
          c == 34 ? emit_str_lit(b, p1 + 1, lim) : (
          c == 40 ? (
            let b1 = op_push(b, 2, 0, 0) in
            let _st = wr64(b1, 176, p1 + 1) + wr64(b1, 232, 1) in
            _st != 999999999 ? b1 : b1
          ) : (
            c == 44 ? (
              let _sp = wr64(b, 224, 0) in
              let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
              let ct = rd64(b1, 152) in
              let _inc = ct > 0 ? wr64(b1, 229376 + (ct - 1) * 16 + 8, rd64(b1, 229376 + (ct - 1) * 16 + 8) + 1) : 0 in
              let _st = _inc + wr64(b1, 176, p1 + 1) + wr64(b1, 232, 1) in
              _st != 999999999 ? b1 : b1
            ) : (
              c == 41 ? (
                let _ss = wr64(b, 224, 0) in
                let b1 = _ss != 999999999 ? iterate(op_pop_lparen_step, 32, b) : b in
                let top = rd64(b1, 144) in
                let was_call = rd32(b1, 212992 + top * 8 + 4) == 1 ? 1 : 0 in
                let b2 = was_call == 1 ? (
                  let ct = rd64(b1, 152) in
                  let sid = rd64(b1, 229376 + (ct - 1) * 16) in
                  let nargs = rd64(b1, 229376 + (ct - 1) * 16 + 8) in
                  let _pc = wr64(b1, 152, ct - 1) in
                  _pc != 999999999 ? emit_call(b1, sid, nargs) : b1
                ) : b1 in
                let _st = wr64(b2, 176, p1 + 1) + wr64(b2, 232, 0) in
                _st != 999999999 ? b2 : b2
              ) : (
                // Two-char comparisons: == != <= >=
                (c == 61 && c1 == 61) ? (
                  let _sp = wr64(b, 224, 5) in
                  let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
                  let b2 = op_push(b1, 1, 5, 61) in
                  let _st = wr64(b2, 176, p1 + 2) + wr64(b2, 232, 1) in
                  _st != 999999999 ? b2 : b2
                ) : (
                (c == 33 && c1 == 61) ? (
                  let _sp = wr64(b, 224, 5) in
                  let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
                  let b2 = op_push(b1, 1, 5, 33) in
                  let _st = wr64(b2, 176, p1 + 2) + wr64(b2, 232, 1) in
                  _st != 999999999 ? b2 : b2
                ) : (
                (c == 60 && c1 == 61) ? (
                  let _sp = wr64(b, 224, 5) in
                  let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
                  let b2 = op_push(b1, 1, 5, 76) in
                  let _st = wr64(b2, 176, p1 + 2) + wr64(b2, 232, 1) in
                  _st != 999999999 ? b2 : b2
                ) : (
                (c == 62 && c1 == 61) ? (
                  let _sp = wr64(b, 224, 5) in
                  let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
                  let b2 = op_push(b1, 1, 5, 71) in
                  let _st = wr64(b2, 176, p1 + 2) + wr64(b2, 232, 1) in
                  _st != 999999999 ? b2 : b2
                ) : (
                op2_code(c, c1) != 0 ? push_op2(b, p1, op2_code(c, c1)) : (
                (c == 43 || c == 45 || c == 42 || c == 47 || c == 37 || c == 38 || c == 124 || c == 94 || c == 60 || c == 62) ? (
                  (c == 45 && rd64(b, 232) == 1) ? (
                    let b1 = op_push(b, 1, 9, 126) in
                    let _st = wr64(b1, 176, p1 + 1) + wr64(b1, 232, 1) in
                    _st != 999999999 ? b1 : b1
                  ) : (
                    let prec = op_prec(c) in
                    let _sp = wr64(b, 224, prec) in
                    let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
                    let b2 = op_push(b1, 1, prec, c) in
                    let _st = wr64(b2, 176, p1 + 1) + wr64(b2, 232, 1) in
                    _st != 999999999 ? b2 : b2
                  )
                ) : (wr64(b, 72, 47) != 999999999 ? b : b))))))
              )
            )
          )
          )
        )
      )
    )
  );

// Flat expression compiler (no let..in / ?: recursion) leaving result on top of stack
effect(mmap)
fn compile_expr_flat(b:int, start:int, end_p:int) -> int =
  let _rst = wr64(b, 144, 0) + wr64(b, 152, 0) + wr64(b, 176, start) + wr64(b, 168, end_p) + wr64(b, 232, 1) in
  let b1 = _rst != 999999999 ? iterate(compile_expr_step, end_p - start + 4, b) : b in
  iterate(op_pop_all_step, 32, b1);

// Scan [p..lim) at paren depth 0 for keyword `in` followed by whitespace/'('
// Uses scalars: 2316400=pos, 2316408=lim, 2316416=depth, 2316424=found (-1)
effect(mmap)
fn scan_in_kw_step(b:int, i:int) -> int =
  let p = rd64(b, 2316400) in
  let lim = rd64(b, 2316408) in
  let f = rd64(b, 2316424) in
  (f >= 0 || p >= lim) ? b : (
    let c = gb(b, 8192 + p) in
    let d = rd64(b, 2316416) in
    c == 40 ? ((wr64(b, 2316416, d + 1) + wr64(b, 2316400, p + 1)) != 999999999 ? b : b) :
    c == 41 ? ((wr64(b, 2316416, d > 0 ? d - 1 : 0) + wr64(b, 2316400, p + 1)) != 999999999 ? b : b) :
    (d == 0 && p + 2 <= lim && c == 105 && gb(b, 8192 + p + 1) == 110 &&
     (p == 0 || is_ident_cont(gb(b, 8192 + p - 1)) == 0) &&
     (p + 2 == lim || is_ident_cont(gb(b, 8192 + p + 2)) == 0))
      ? (wr64(b, 2316424, p) != 999999999 ? b : b)
      : (wr64(b, 2316400, p + 1) != 999999999 ? b : b)
  );

// Scan [p..lim) at paren depth 0 for target char (63='?' or 58=':') with ternary nesting
// Uses scalars: 2316400=pos, 2316408=lim, 2316416=pdepth, 2316424=found, 2316432=target, 2316440=qdepth
effect(mmap)
fn scan_tern_step(b:int, i:int) -> int =
  let p = rd64(b, 2316400) in
  let lim = rd64(b, 2316408) in
  let f = rd64(b, 2316424) in
  (f >= 0 || p >= lim) ? b : (
    let c = gb(b, 8192 + p) in
    let d = rd64(b, 2316416) in
    let qd = rd64(b, 2316440) in
    let tgt = rd64(b, 2316432) in
    c == 40 ? ((wr64(b, 2316416, d + 1) + wr64(b, 2316400, p + 1)) != 999999999 ? b : b) :
    c == 41 ? ((wr64(b, 2316416, d > 0 ? d - 1 : 0) + wr64(b, 2316400, p + 1)) != 999999999 ? b : b) :
    (d == 0 && tgt == 63 && c == 63) ? (wr64(b, 2316424, p) != 999999999 ? b : b) :
    (d == 0 && tgt == 58 && c == 63) ? ((wr64(b, 2316440, qd + 1) + wr64(b, 2316400, p + 1)) != 999999999 ? b : b) :
    (d == 0 && tgt == 58 && c == 58 && qd == 0) ? (wr64(b, 2316424, p) != 999999999 ? b : b) :
    (d == 0 && tgt == 58 && c == 58 && qd > 0) ? ((wr64(b, 2316440, qd - 1) + wr64(b, 2316400, p + 1)) != 999999999 ? b : b) :
    (wr64(b, 2316400, p + 1) != 999999999 ? b : b)
  );

// Iterative strip of leading `let <name> = <rhs> in` bindings using 2316448=cur_pos, 2316456=end_pos
// Patch rel32 at patch_off to target_off: *(patch_off) = target_off - (patch_off + 4)
effect(mmap)
fn patch_rel32(b:int, patch_off:int, target_off:int) -> int =
  wr32(b, 262144 + patch_off, target_off - (patch_off + 4)) != 999999999 ? b : b;

// Compile slice [start..end) with optional top-level `?:` (no let..in recursion)
effect(mmap)
fn compile_tern_or_flat(b:int, start:int, end_p:int) -> int =
  let _sq = wr64(b, 2316400, start) + wr64(b, 2316408, end_p) + wr64(b, 2316416, 0) + wr64(b, 2316424, -1) + wr64(b, 2316432, 63) + wr64(b, 2316440, 0) in
  let bq = _sq != 999999999 ? iterate(scan_tern_step, end_p - start + 2, b) : b in
  let q_pos = rd64(bq, 2316424) in
  q_pos < 0 ? compile_expr_flat(bq, start, end_p) : (
    let _sc = wr64(bq, 2316400, q_pos + 1) + wr64(bq, 2316408, end_p) + wr64(bq, 2316416, 0) + wr64(bq, 2316424, -1) + wr64(bq, 2316432, 58) + wr64(bq, 2316440, 0) in
    let bc = _sc != 999999999 ? iterate(scan_tern_step, end_p - q_pos + 2, bq) : bq in
    let c_pos = rd64(bc, 2316424) in
    c_pos < 0 ? compile_expr_flat(bc, start, end_p) : (
      let b1 = compile_expr_flat(bc, start, q_pos) in
      let b2 = emit_b6(b1, 88, 72, 133, 192, 15, 132) in
      let jz_off = rd64(b2, 128) in
      let b3 = emit_u32(b2, 0) in
      let b4 = compile_expr_flat(b3, q_pos + 1, c_pos) in
      let b5 = emit_u8(b4, 233) in
      let jmp_off = rd64(b5, 128) in
      let b6 = emit_u32(b5, 0) in
      let else_off = rd64(b6, 128) in
      let b7 = patch_rel32(b6, jz_off, else_off) in
      let b8 = compile_expr_flat(b7, c_pos + 1, end_p) in
      let end_off = rd64(b8, 128) in
      patch_rel32(b8, jmp_off, end_off)
    )
  );

effect(mmap)
fn strip_let_in_step(b:int, i:int) -> int =
  let cur = rd64(b, 2316448) in
  let lim = rd64(b, 2316456) in
  let err = rd64(b, 72) in
  (err != 0 || cur >= lim) ? b : (
    let p1 = skip_ws(b, cur, lim) in
    let e_kw = scan_ident_end(b, p1, lim) in
    (is_kw3(b, p1, e_kw - p1, 108, 101, 116) != 1) ? b : (
      let p_nm = skip_ws(b, e_kw, lim) in
      let e_nm = scan_ident_end(b, p_nm, lim) in
      let nlen = e_nm - p_nm in
      let p_eq = skip_ws(b, e_nm, lim) in
      (nlen <= 0 || p_eq >= lim || gb(b, 8192 + p_eq) != 61) ? b : (
        let _si = wr64(b, 2316400, p_eq + 1) + wr64(b, 2316408, lim) + wr64(b, 2316416, 0) + wr64(b, 2316424, -1) in
        let bs = _si != 999999999 ? iterate(scan_in_kw_step, lim - p_eq + 2, b) : b in
        let in_pos = rd64(bs, 2316424) in
        in_pos < 0 ? b : (
          let b1 = compile_tern_or_flat(bs, p_eq + 1, in_pos) in
          let vidx = rd64(b1, 184) in
          vidx >= 64 ? (wr64(b1, 72, 47) != 999999999 ? b1 : b1) : (
            let vo = 245760 + vidx * 16 in
            let _wv = wr32(b1, vo, p_nm) + wr32(b1, vo + 4, nlen) + wr64(b1, 184, vidx + 1) in
            let b2 = _wv != 999999999 ? emit_pop_store_var(b1, vidx) : b1 in
            let _adv = wr64(b2, 2316448, skip_ws(b2, in_pos + 2, lim)) in
            _adv != 999999999 ? b2 : b2
          )
        )
      )
    )
  );



// Compile expression slice [start..end) with iterative `let..in` and top-level `?:`
effect(mmap)
fn compile_expr_range(b:int, start:int, end_p:int) -> int =
  let _lp = wr64(b, 2316448, start) + wr64(b, 2316456, end_p) in
  let b0 = _lp != 999999999 ? iterate(strip_let_in_step, 64, b) : b in
  let cur = rd64(b0, 2316448) in
  let _sq = wr64(b0, 2316400, cur) + wr64(b0, 2316408, end_p) + wr64(b0, 2316416, 0) + wr64(b0, 2316424, -1) + wr64(b0, 2316432, 63) + wr64(b0, 2316440, 0) in
  let bq = _sq != 999999999 ? iterate(scan_tern_step, end_p - cur + 2, b0) : b0 in
  let q_pos = rd64(bq, 2316424) in
  q_pos < 0 ? compile_expr_flat(bq, cur, end_p) : (
    let _sc = wr64(bq, 2316400, q_pos + 1) + wr64(bq, 2316408, end_p) + wr64(bq, 2316416, 0) + wr64(bq, 2316424, -1) + wr64(bq, 2316432, 58) + wr64(bq, 2316440, 0) in
    let bc = _sc != 999999999 ? iterate(scan_tern_step, end_p - q_pos + 2, bq) : bq in
    let c_pos = rd64(bc, 2316424) in
    c_pos < 0 ? compile_expr_flat(bc, cur, end_p) : (
      let b1 = compile_expr_flat(bc, cur, q_pos) in
      // pop rax; test rax, rax; jz rel32 (else)
      let b2 = emit_b6(b1, 88, 72, 133, 192, 15, 132) in
      let jz_off = rd64(b2, 128) in
      let b3 = emit_u32(b2, 0) in
      let b4 = compile_expr_flat(b3, q_pos + 1, c_pos) in
      // jmp rel32 (end)
      let b5 = emit_u8(b4, 233) in
      let jmp_off = rd64(b5, 128) in
      let b6 = emit_u32(b5, 0) in
      let else_off = rd64(b6, 128) in
      let b7 = patch_rel32(b6, jz_off, else_off) in
      let b8 = compile_expr_flat(b7, c_pos + 1, end_p) in
      let end_off = rd64(b8, 128) in
      patch_rel32(b8, jmp_off, end_off)
    )
  );



// Statement compiler step inside block body [b[240]..b[248]? wait: scalar 240=stmt_pos, 248=block_end]
effect(mmap)
fn compile_stmt_step(b:int, i:int) -> int =
  let p = rd64(b, 240) in
  let blim = rd64(b, 248) in
  let err = rd64(b, 72) in
  (err != 0 || p >= blim) ? b : (
    let p1 = skip_ws(b, p, blim) in
    p1 >= blim ? (wr64(b, 240, blim) != 999999999 ? b : b) : (
      let c = gb(b, 8192 + p1) in
      // Closing brace '}' -> close top control-flow frame (if_then, if_else, or while)
      c == 125 ? (
        let ct = rd64(b, 216) in
        ct <= 0 ? (wr64(b, 240, p1 + 1) != 999999999 ? b : b) : (
          let fo = 249856 + (ct - 1) * 16 in
          let kind = rd32(b, fo) in
          let fp0 = rd32(b, fo + 4) in
          let fp1 = rd32(b, fo + 8) in
          let _pop = wr64(b, 216, ct - 1) in
          let b0 = _pop != 999999999 ? b : b in
          // kind==3: while loop -> emit jmp rel32 fp0 (loop_start), patch fp1 (je_end) to cur
          kind == 3 ? (
            let b1 = emit_u8(b0, 233) in
            let jp = rd64(b1, 128) in
            let b2 = emit_u32(b1, fp0 - (jp + 4)) in
            let end_off = rd64(b2, 128) in
            let b3 = patch_rel32(b2, fp1, end_off) in
            wr64(b3, 240, p1 + 1) != 999999999 ? b3 : b3
          ) : (
          // kind==2: if_else -> patch fp0 (jmp_end) to cur
          kind == 2 ? (
            let b1 = patch_rel32(b0, fp0, rd64(b0, 128)) in
            wr64(b1, 240, p1 + 1) != 999999999 ? b1 : b1
          ) : (
          // kind==1: if_then -> check if followed by `else {`
          let p2 = skip_ws(b0, p1 + 1, blim) in
          let e_kw = scan_ident_end(b0, p2, blim) in
          let is_el = is_kw4(b0, p2, e_kw - p2, 101, 108, 115, 101) in
          is_el == 1 ? (
            let p_ob = skip_ws(b0, e_kw, blim) in
            let b1 = emit_u8(b0, 233) in
            let jmp_p = rd64(b1, 128) in
            let b2 = emit_u32(b1, 0) in
            let else_off = rd64(b2, 128) in
            let b3 = patch_rel32(b2, fp0, else_off) in
            let ct2 = rd64(b3, 216) in
            let fo2 = 249856 + ct2 * 16 in
            let _pf = wr32(b3, fo2, 2) + wr32(b3, fo2 + 4, jmp_p) + wr64(b3, 216, ct2 + 1) + wr64(b3, 240, p_ob + 1) in
            _pf != 999999999 ? b3 : b3
          ) : (
            let b1 = patch_rel32(b0, fp0, rd64(b0, 128)) in
            wr64(b1, 240, p1 + 1) != 999999999 ? b1 : b1
          )))
        )
      ) : (
        is_ident_start(c) == 1 ? (
          let e_id = scan_ident_end(b, p1, blim) in
          let idlen = e_id - p1 in
          // `let <var> = <expr>;`
          is_kw3(b, p1, idlen, 108, 101, 116) == 1 ? (
            let pv = skip_ws(b, e_id, blim) in
            let ev = scan_ident_end(b, pv, blim) in
            let vidx = add_var(b, pv, ev - pv) in
            let peq = scan_until_char(b, ev, blim, 61) in
            let psc = scan_until_char(b, peq + 1, blim, 59) in
            (vidx < 0 || peq >= blim || psc >= blim) ? (wr64(b, 72, 51) != 999999999 ? b : b) : (
              let b1 = compile_expr_range(b, peq + 1, psc) in
              let b2 = emit_pop_store_var(b1, vidx) in
              wr64(b2, 240, psc + 1) != 999999999 ? b2 : b2
            )
          ) : (
          // `return <expr>;`
          is_kw6(b, p1, idlen, 114, 101, 116, 117, 114, 110) == 1 ? (
            let psc = scan_until_char(b, e_id, blim, 59) in
            psc >= blim ? (wr64(b, 72, 52) != 999999999 ? b : b) : (
              let b1 = compile_expr_range(b, e_id, psc) in
              // pop rax; mov rsp, rbp; pop rbp; ret
              let b2 = emit_b6(b1, 88, 72, 137, 236, 93, 195) in
              wr64(b2, 240, psc + 1) != 999999999 ? b2 : b2
            )
          ) : (
          // `if (<cond>) {`
          is_kw2(b, p1, idlen, 105, 102) == 1 ? (
            let po = skip_ws(b, e_id, blim) in
            let pc = match_paren(b, po, blim) in
            let pob = skip_ws(b, pc + 1, blim) in
            let b1 = compile_expr_range(b, po + 1, pc) in
            // pop rax (58); test rax, rax (48 85 C0); je rel32 (0F 84 00 00 00 00)
            let b2 = emit_b6(b1, 88, 72, 133, 192, 15, 132) in
            let je_p = rd64(b2, 128) in
            let b3 = emit_u32(b2, 0) in
            let ct = rd64(b3, 216) in
            let fo = 249856 + ct * 16 in
            let _pf = wr32(b3, fo, 1) + wr32(b3, fo + 4, je_p) + wr64(b3, 216, ct + 1) + wr64(b3, 240, pob + 1) in
            _pf != 999999999 ? b3 : b3
          ) : (
          // `while (<cond>) {`
          is_kw5(b, p1, idlen, 119, 104, 105, 108, 101) == 1 ? (
            let po = skip_ws(b, e_id, blim) in
            let pc = match_paren(b, po, blim) in
            let pob = skip_ws(b, pc + 1, blim) in
            let loop_start = rd64(b, 128) in
            let b1 = compile_expr_range(b, po + 1, pc) in
            // pop rax; test rax, rax; je rel32
            let b2 = emit_b6(b1, 88, 72, 133, 192, 15, 132) in
            let je_p = rd64(b2, 128) in
            let b3 = emit_u32(b2, 0) in
            let ct = rd64(b3, 216) in
            let fo = 249856 + ct * 16 in
            let _pf = wr32(b3, fo, 3) + wr32(b3, fo + 4, loop_start) + wr32(b3, fo + 8, je_p) + wr64(b3, 216, ct + 1) + wr64(b3, 240, pob + 1) in
            _pf != 999999999 ? b3 : b3
          ) : (
          // Call statement `<fn>(...);` OR Assignment `<var> = <expr>;`
          let peq = skip_ws(b, e_id, blim) in
          (peq < blim && gb(b, 8192 + peq) == 40) ? (
            let psc = scan_until_char(b, peq + 1, blim, 59) in
            psc >= blim ? (wr64(b, 72, 54) != 999999999 ? b : b) : (
              let b1 = compile_expr_range(b, p1, psc) in
              let b2 = emit_u8(b1, 88) in
              wr64(b2, 240, psc + 1) != 999999999 ? b2 : b2
            )
          ) : (
            let vidx = lookup_var(b, p1, idlen) in
            let psc = scan_until_char(b, peq + 1, blim, 59) in
            (vidx < 0 || peq >= blim || gb(b, 8192 + peq) != 61 || psc >= blim) ? (wr64(b, 72, 53) != 999999999 ? b : b) : (
              let b1 = compile_expr_range(b, peq + 1, psc) in
              let b2 = emit_pop_store_var(b1, vidx) in
              wr64(b2, 240, psc + 1) != 999999999 ? b2 : b2
            )
          )))))
        ) : (wr64(b, 240, p1 + 1) != 999999999 ? b : b)
      )
    )
  );

effect(mmap)
fn build_sym_path(b:int, sid:int) -> int =
  let slen = rd64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _h =
    sb(b1, 5120 + slen + 0, 47) + sb(b1, 5120 + slen + 1, 115) +
    sb(b1, 5120 + slen + 2, 121) + sb(b1, 5120 + slen + 3, 109) +
    sb(b1, 5120 + slen + 4, 95) in
  let p1 = _h != 999999999 ? append_dec(b1, 5120 + slen + 5, sid) : 5120 in
  let _t =
    sb(b1, p1 + 0, 46) + sb(b1, p1 + 1, 98) + sb(b1, p1 + 2, 105) +
    sb(b1, p1 + 3, 110) + sb(b1, p1 + 4, 0) in
  let _len = wr64(b1, 224, p1 + 4 - 5120) in
  (_t + _len) != 999999999 ? b1 : b1;

effect(mmap)
fn build_manifest_path(b:int) -> int =
  let slen = rd64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _t =
    sb(b1, 5120 + slen + 0, 47) + sb(b1, 5120 + slen + 1, 109) +
    sb(b1, 5120 + slen + 2, 97) + sb(b1, 5120 + slen + 3, 110) +
    sb(b1, 5120 + slen + 4, 105) + sb(b1, 5120 + slen + 5, 102) +
    sb(b1, 5120 + slen + 6, 101) + sb(b1, 5120 + slen + 7, 115) +
    sb(b1, 5120 + slen + 8, 116) + sb(b1, 5120 + slen + 9, 46) +
    sb(b1, 5120 + slen + 10, 111) + sb(b1, 5120 + slen + 11, 51) +
    sb(b1, 5120 + slen + 12, 50) + sb(b1, 5120 + slen + 13, 0) in
  _t != 999999999 ? b1 : b1;

effect(mmap)
fn save_param_step(b:int, i:int) -> int =
  let disp = (256 - (i + 1) * 8) & 255 in
  i == 0 ? emit_b4(b, 72, 137, 125, disp) : (
  i == 1 ? emit_b4(b, 72, 137, 117, disp) : (
  i == 2 ? emit_b4(b, 72, 137, 85, disp) : (
  i == 3 ? emit_b4(b, 72, 137, 77, disp) : (
  i == 4 ? emit_b4(b, 76, 137, 69, disp) : (
  i == 5 ? emit_b4(b, 76, 137, 77, disp) : (
  i < 10 ? emit_b4(emit_b4(b, 72, 139, 69, 16 + (i - 6) * 8), 72, 137, 69, disp) : b
  ))))));

effect(mmap)
fn append_reloc_step(b:int, i:int) -> int =
  let roff = rd32(b, 327680 + i * 8) in
  let rtid = rd32(b, 327680 + i * 8 + 4) in
  let mp = rd64(b, 112) in
  let _s1 = sb(b, 393216 + mp, 32) in
  let p1 = _s1 != 999999999 ? append_dec(b, 393216 + mp + 1, roff) : (393216 + mp + 1) in
  let _s2 = sb(b, p1, 32) in
  let p2 = _s2 != 999999999 ? append_dec(b, p1 + 1, rtid) : (p1 + 1) in
  wr64(b, 112, p2 - 393216) != 999999999 ? b : b;


// Per-module binary slab helpers (arena >= 720000):
//   720000=n_mods, 720008=cur_mod, 720016=slab_payload_len, 720024=slabs_man_len, 720032=slab_nfns
//   720896..721919: mod_end[0..127] (u64)
//   786432..983039: active module slab buffer (16 B hdr + payload)
//   983040..1048575: slabs.o32 manifest buffer (64 KB)
effect(mmap)
fn build_slab_path(b:int, mid:int) -> int =
  let slen = rd64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _m = sb(b1, 5120 + slen + 0, 47) + sb(b1, 5120 + slen + 1, 109) in
  let p1 = _m != 999999999 ? append_dec(b1, 5120 + slen + 2, mid) : (5120 + slen + 2) in
  let _t =
    sb(b1, p1 + 0, 46) + sb(b1, p1 + 1, 111) + sb(b1, p1 + 2, 51) +
    sb(b1, p1 + 3, 50) + sb(b1, p1 + 4, 115) + sb(b1, p1 + 5, 0) in
  let _ln = wr64(b1, 224, p1 + 5 - 5120) in
  (_t + _ln) != 999999999 ? b1 : b1;

effect(mmap)
fn build_slabs_man_path(b:int) -> int =
  let slen = rd64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _t =
    sb(b1, 5120 + slen + 0, 47) + sb(b1, 5120 + slen + 1, 115) +
    sb(b1, 5120 + slen + 2, 108) + sb(b1, 5120 + slen + 3, 97) +
    sb(b1, 5120 + slen + 4, 98) + sb(b1, 5120 + slen + 5, 115) +
    sb(b1, 5120 + slen + 6, 46) + sb(b1, 5120 + slen + 7, 111) +
    sb(b1, 5120 + slen + 8, 51) + sb(b1, 5120 + slen + 9, 50) +
    sb(b1, 5120 + slen + 10, 0) in
  _t != 999999999 ? b1 : b1;

effect(mmap, openat, write, close)
fn flush_mod_slab(b:int, mid:int) -> int =
  let nf = rd64(b, 720032) in
  let plen = rd64(b, 720016) in
  (mid < 0 || nf <= 0) ? b : (
    let _h =
      sb(b, 786432 + 0, 71) + sb(b, 786432 + 1, 83) +
      sb(b, 786432 + 2, 51) + sb(b, 786432 + 3, 83) +
      wr32(b, 786432 + 4, 1) +
      wr32(b, 786432 + 8, nf) +
      wr32(b, 786432 + 12, plen) in
    let b1 = _h != 999999999 ? build_slab_path(b, mid) : b in
    let sp_len = rd64(b1, 224) in
    let _w = write_nofollow(b1, 5120, 786432, 16 + plen, 420) in
    let sm = rd64(b1, 720024) in
    let b2 = _w >= 0 ? memcpy_buf(b1, 983040 + sm, 5120, sp_len) : b1 in
    let _up = _w >= 0 ? (sb(b2, 983040 + sm + sp_len, 10) + wr64(b2, 720024, sm + sp_len + 1)) : 0 in
    let _rs = wr64(b2, 720016, 0) + wr64(b2, 720032, 0) in
    (_up + _rs) != 999999999 ? b2 : b2
  );

effect(mmap)
fn find_mod_step(b:int, i:int) -> int =
  let rel = rd64(b, 720040) in
  let found = rd64(b, 720048) in
  found >= 0 ? b : (
    rel < rd64(b, 720896 + i * 8) ? (wr64(b, 720048, i) != 999999999 ? b : b) : b
  );

effect(mmap, openat, write, close)
fn append_fn_to_slab(b:int, body_off:int, sid:int, code_len:int, n_rel:int) -> int =
  let rel = body_off in
  let n_mods = rd64(b, 720000) in
  let cur_mod0 = rd64(b, 720008) in
  let fast_ok = (cur_mod0 >= 0 && cur_mod0 < n_mods && rel < rd64(b, 720896 + cur_mod0 * 8) && (cur_mod0 == 0 || rel >= rd64(b, 720896 + (cur_mod0 - 1) * 8))) ? 1 : 0 in
  let bf = fast_ok == 1 ? b : (
    let _f0 = wr64(b, 720040, rel) + wr64(b, 720048, -1) in
    _f0 != 999999999 ? iterate(find_mod_step, n_mods, b) : b
  ) in
  let fmod = fast_ok == 1 ? cur_mod0 : rd64(bf, 720048) in
  let tmod = fmod < 0 ? 0 : fmod in
  let cur_mod = cur_mod0 in
  let b1 = (cur_mod >= 0 && tmod != cur_mod) ? flush_mod_slab(bf, cur_mod) : bf in
  let _sm = wr64(b1, 720008, tmod) in
  let plen = rd64(b1, 720016) in
  let need = 12 + code_len + n_rel * 8 in
  (plen + need > 196000) ? b1 : (
    let dst = 786432 + 16 + plen in
    let _hdr = wr32(b1, dst, sid) + wr32(b1, dst + 4, code_len) + wr32(b1, dst + 8, n_rel) in
    let b2 = (_sm + _hdr) != 999999999 ? memcpy_buf(b1, dst + 12, 262144, code_len) : b1 in
    let b3 = n_rel > 0 ? memcpy_buf(b2, dst + 12 + code_len, 327680, n_rel * 8) : b2 in
    let _u = wr64(b3, 720016, plen + need) + wr64(b3, 720032, rd64(b3, 720032) + 1) in
    _u != 999999999 ? b3 : b3
  );

effect(mmap, openat, write, close)
fn emit_fn_step(b:int, fn_idx:int) -> int =
  rd64(b, 72) != 0 ? b : (
    let ent = 2097152 + fn_idx * 128 in
    let sid = rd32(b, ent + 0) in
    let nparams = rd32(b, ent + 12) in
    let body_off = rd32(b, ent + 16) in
    let body_len = rd32(b, ent + 20) in
    let is_blk = rd32(b, ent + 72) in
    let _rst =
      wr64(b, 120, fn_idx) +
      wr64(b, 128, 0) +
      wr64(b, 136, 0) +
      wr64(b, 144, 0) +
      wr64(b, 152, 0) +
      wr64(b, 184, nparams) +
      wr64(b, 216, 0) in
    let bv = _rst != 999999999 ? iterate(init_param_var_step, nparams, b) : b in
    // Prologue: push rbp; mov rbp, rsp; sub rsp, 128 (16 local/param slots, 16-byte aligned)
    let b1 = emit_u32(emit_b3(emit_b4(bv, 85, 72, 137, 229), 72, 129, 236), 512) in
    let b2 = iterate(save_param_step, nparams, b1) in
    let b5 = is_blk == 1 ? (
      let _bs = wr64(b2, 240, body_off) + wr64(b2, 248, body_off + body_len) in
      let b3 = _bs != 999999999 ? iterate(compile_stmt_step, body_len + 4, b2) : b2 in
      // Fallback epilogue (return 0 if control reaches end without explicit return)
      emit_b4(emit_b4(b3, 49, 192, 72, 137), 236, 93, 195, 144)
    ) : (
      let b3 = compile_expr_range(b2, body_off, body_off + body_len) in
      // Epilogue: pop rax; mov rsp, rbp; pop rbp; ret
      emit_b6(b3, 88, 72, 137, 236, 93, 195)
    ) in
    rd64(b5, 72) != 0 ? b5 : (
      let code_len = rd64(b5, 128) in
      let n_rel = rd64(b5, 136) in
      let b6 = build_sym_path(b5, sid) in
      let path_len = rd64(b6, 224) in
      let wrc = write_nofollow(b6, 5120, 262144, code_len, 420) in
      wrc < 0 ? (wr64(b6, 72, 48) != 999999999 ? b6 : b6) : (
        let b6s = append_fn_to_slab(b6, body_off, sid, code_len, n_rel) in
        let b6p = build_sym_path(b6s, sid) in
        let mp = rd64(b6p, 112) in
        let p1 = append_dec(b6p, 393216 + mp, sid) in
        let _s1 = sb(b6p, p1, 32) in
        let b7 = _s1 != 999999999 ? memcpy_buf(b6p, p1 + 1, 5120, path_len) : b6p in
        let p2 = p1 + 1 + path_len in
        let _s2 = sb(b7, p2, 32) in
        let p3 = _s2 != 999999999 ? append_dec(b7, p2 + 1, n_rel) : (p2 + 1) in
        let _up = wr64(b7, 112, p3 - 393216) in
        let b8 = _up != 999999999 ? iterate(append_reloc_step, n_rel, b7) : b7 in
        let mp2 = rd64(b8, 112) in
        let _nl = sb(b8, 393216 + mp2, 10) +
                  wr64(b8, 112, mp2 + 1) +
                  wr64(b8, 80, rd64(b8, 80) + n_rel) +
                  wr64(b8, 88, rd64(b8, 88) + code_len) in
        _nl != 999999999 ? b8 : b8
      )
    )
  );

effect(mmap, openat, write, close)
fn emit_fn_ordered_step(b:int, i:int) -> int =
  let main_idx = rd64(b, 208) in
  let idx = i == 0 ? main_idx : (i <= main_idx ? i - 1 : i) in
  emit_fn_step(b, idx);

effect(mmap, openat, read, close)
fn load_mod_step(b:int, i:int) -> int =
  let err = rd64(b, 72) in
  err != 0 ? b : (
    let b1 = copy_argv_z(b, 3 + i, 5632, 480) in
    let cur = rd64(b1, 56) in
    let avail = 200000 - cur in
    avail <= 0 ? (wr64(b1, 72, 49) != 999999999 ? b1 : b1) : (
      let n = read_nofollow(b1, 5632, 8192 + cur, avail) in
      n <= 0 ? (wr64(b1, 72, 50) != 999999999 ? b1 : b1) : (
        let end_off = cur + n + 1 in
        let _nl = sb(b1, 8192 + cur + n, 10) + wr64(b1, 56, end_off) + wr64(b1, 720896 + i * 8, end_off) in
        _nl != 999999999 ? b1 : b1
      )
    )
  );

effect(mmap, write, clock_gettime)
fn print_emit_summary(b:int, nfns:int, nrel:int, nbytes:int, t0:int) -> int =
  let t1 = now_us(b) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _w0 = sys_write(1, "O32_EMIT fns=", 13) in
  let p1 = append_dec(b, 3000, nfns) in
  let _w1 = _w0 != 999999999 ? sys_write(1, b + 3000, p1 - 3000) : 0 in
  let _w2 = _w1 != 999999999 ? sys_write(1, " relocs=", 8) : 0 in
  let p2 = append_dec(b, 3000, nrel) in
  let _w3 = _w2 != 999999999 ? sys_write(1, b + 3000, p2 - 3000) : 0 in
  let _w4 = _w3 != 999999999 ? sys_write(1, " bytes=", 7) : 0 in
  let p3 = append_dec(b, 3000, nbytes) in
  let _w5 = _w4 != 999999999 ? sys_write(1, b + 3000, p3 - 3000) : 0 in
  let _w6 = _w5 != 999999999 ? sys_write(1, " emit_us=", 9) : 0 in
  let p4 = append_dec(b, 3000, dt) in
  let _w7 = _w6 != 999999999 ? sys_write(1, b + 3000, p4 - 3000) : 0 in
  let _w8 = _w7 != 999999999 ? sys_write(1, "\n", 1) : 0 in
  _w8 != 999999999 ? 0 : 0;

effect(mmap, openat, mkdir, read, write, close, clock_gettime, exit)
fn cmd_emit(b:int, n_mods:int) -> int =
  let t0 = now_us(b) in
  let b0 = wr64(b, 160, t0) != 999999999 ? b : b in
  let cdir_len = cstrlen(b0, 4096, 480) in
  let _mk1 = sys_mkdir(b0 + 4096, 493) in
  let b1 = memcpy_buf(b0, 4608, 4096, cdir_len) in
  let _sc =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 115) +
    sb(b1, 4608 + cdir_len + 2, 101) + sb(b1, 4608 + cdir_len + 3, 99) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _sc != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let sec_len = cdir_len + 4 in
  let _in =
    wr64(b1, 48, 0) + wr64(b1, 56, 0) + wr64(b1, 72, 0) +
    wr64(b1, 80, 0) + wr64(b1, 88, 0) + wr64(b1, 96, cdir_len) +
    wr64(b1, 104, sec_len) + wr64(b1, 112, 0) + wr64(b1, 208, -1) +
    wr64(b1, 720000, n_mods) + wr64(b1, 720008, -1) +
    wr64(b1, 720016, 0) + wr64(b1, 720024, 0) + wr64(b1, 720032, 0) in
  let b2 = (_mk1 + _mk2 + _in) != 999999999 ? iterate(load_mod_step, n_mods, b1) : b1 in
  rd64(b2, 72) != 0 ? (
    let _w = sys_write(1, "O32_EMIT_ERR=MOD_IO\n", 20) in
    _w != 999999999 ? 2 : 2
  ) : (
    let src_len = rd64(b2, 56) in
    let _ps = wr64(b2, 176, 0) + wr64(b2, 168, src_len) in
    let b3 = _ps != 999999999 ? iterate(parse_fns_step, 1040, b2) : b2 in
    let nfns = rd64(b3, 48) in
    let main_idx = rd64(b3, 208) in
    (nfns <= 0 || main_idx < 0) ? (
      let _w = sys_write(1, "O32_EMIT_ERR=NO_MAIN_OR_FNS\n", 28) in
      _w != 999999999 ? 3 : 3
    ) : (
      let b3z = iterate(sym_zero_step, 2048, b3) in
      let b4 = iterate(assign_sym_step, nfns, b3z) in
      let b5 = iterate(emit_fn_ordered_step, nfns, b4) in
      let err = rd64(b5, 72) in
      err != 0 ? (
        let _w = sys_write(1, "O32_EMIT_ERR=CODEGEN\n", 21) in
        _w != 999999999 ? err : err
      ) : (
        let b5f = flush_mod_slab(b5, rd64(b5, 720008)) in
        let b5s = build_slabs_man_path(b5f) in
        let sm_len = rd64(b5s, 720024) in
        let _ws = sm_len > 0 ? write_nofollow(b5s, 5120, 983040, sm_len, 420) : 0 in
        let b6 = _ws != 999999999 ? build_manifest_path(b5s) : b5s in
        let man_len = rd64(b6, 112) in
        let wrm = write_nofollow(b6, 5120, 393216, man_len, 420) in
        wrm < 0 ? (
          let _w = sys_write(1, "O32_EMIT_ERR=MANIFEST_IO\n", 25) in
          _w != 999999999 ? 4 : 4
        ) : print_emit_summary(b6, nfns, rd64(b6, 80), rd64(b6, 88), rd64(b6, 160))
      )
    )
  );

effect(mmap, openat, mkdir, read, write, close, clock_gettime, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc < 4 ? (
    let _w = sys_write(1, "O32_BACKEND_USAGE emit <cache_dir> <mod1.gs> [mod2.gs ...]\n", 59) in
    sys_exit(_w != 999999999 ? 2 : 2)
  ) : (
    let b1 = copy_argv_z(b0, 1, 2560, 32) in
    let is_emit = (gb(b1, 2560) == 101 && gb(b1, 2561) == 109 &&
                   gb(b1, 2562) == 105 && gb(b1, 2563) == 116 && gb(b1, 2564) == 0) ? 1 : 0 in
    is_emit == 1 ? (
      let b2 = copy_argv_z(b1, 2, 4096, 480) in
      let n_mods = argc - 3 in
      sys_exit(cmd_emit(b2, n_mods > 128 ? 128 : n_mods))
    ) : (
      let _w = sys_write(1, "O32_EMIT_ERR=BAD_CMD\n", 21) in
      sys_exit(_w != 999999999 ? 2 : 2)
    )
  );
