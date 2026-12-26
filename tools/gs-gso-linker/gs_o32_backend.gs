// tools/gs-gso-linker/gs_o32_backend.gs — Pure-GS zero-libc Backend .o32 Function-Section Emitter
// Contour 1 / Mission 1.2: Compiles multi-module .gs integer/call sources directly into
// variable-length x86-64 SysV ABI function sections + deterministic E8 <rel32> call relocation
// tables + manifest.o32 feeding directly into tools/gs-gso-linker/gs_chunk_cache.gs (link|link-verify).
// Zero external hand-written manifest, zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc.
//
// Supported subset per function:
//   fn <name>(<p0>:int, ..., <p5>:int) -> int = <expr>;
//   <expr>: integer literals, unary '-', params, parens, + - * & | ^, cross-module calls f(a0, ..., a5)
//   Entry function named `main` is always assigned sym_id = 0 for _start linkage.
//
// Memory map in 2 MB mmap arena (b):
//   0..255        : scalar state (see defines below)
//     48=n_fns, 56=src_len, 64=scan_pos, 72=err, 80=total_relocs, 88=total_bytes,
//     96=cdir_len, 104=sec_dir_len, 112=man_len, 120=cur_fn, 128=code_len,
//     136=n_relocs, 144=op_top, 152=call_top, 160=t0, 168=expr_end, 176=expr_pos,
//     184=cur_n_params, 192=tok_len, 200=tok_off, 208=main_idx, 216=emit_pos, 224=tmp0
//   256..271      : clock_gettime timespec
//   272..335      : decimal scratch
//   4096..4607    : cache_dir string
//   4608..5119    : sec_dir string (<cache_dir>/sec)
//   5120..5631    : cur_path scratch (<cache_dir>/sec/sym_<id>.bin or manifest.o32)
//   5632..6143    : src_path scratch (argv[i])
//   8192..139263  : concatenated source buffer (128 KB)
//   147456..212991: fn table (128 entries * 128 B = 16 KB; plenty of headroom)
//     entry = 147456 + idx * 128:
//       +0  : sym_id (u32)
//       +4  : name_len (u32)
//       +8  : name_off in src (u32)
//       +12 : n_params (u32)
//       +16 : body_off in src (u32)
//       +20 : body_len (u32)
//       +24 : p_name_off[0..5] (6 * u32 = 24 B, +24..+47)
//       +48 : p_name_len[0..5] (6 * u32 = 24 B, +48..+71)
//       +72 : code_off (u32)
//       +76 : code_len (u32)
//       +80 : reloc_base (u32)
//       +84 : n_relocs (u32)
//   212992..229375: operator stack (2048 * 8 B)
//     op entry: kind (1=op, 2=lparen, 3=call_marker, 4=comma), val (op char / target_sym_id), prec
//   229376..245759: call frame stack (512 * 16 B): +0 target_sym_id (u64), +8 arg_count (u64)
//   262144..327679: emitted x86-64 code buffer for current function (64 KB)
//   327680..360447: reloc table for current function (4096 * 8 B): +0 patch_off (u32), +4 target_sym_id (u32)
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
  let _0 = wr32(b, o, v) in
  let _1 = wr32(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn rd32(b:int, o:int) -> int =
  gb(b, o) | (gb(b, o + 1) << 8) | (gb(b, o + 2) << 16) | (gb(b, o + 3) << 24);

effect(mmap)
fn rd64(b:int, o:int) -> int =
  rd32(b, o) | (rd32(b, o + 4) << 32);

effect(mmap)
fn memcpy_step(b:int, i:int) -> int =
  let dst = rd64(b, 0) in
  let src = rd64(b, 8) in
  sb(b, dst + i, gb(b, src + i)) != 999999999 ? b : b;

effect(mmap)
fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  let _p = wr64(b, 0, dst) + wr64(b, 8, src) in
  _p != 999999999 ? iterate(memcpy_step, n, b) : b;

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

// Skip spaces and // line comments starting at pos, up to end.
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
  let _s = wr64(b, 64, pos) + wr64(b, 56, lim) + wr64(b, 224, 0) in
  let b1 = _s != 999999999 ? iterate(skip_ws_step, lim - pos + 1, b) : b in
  rd64(b1, 64);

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
  let _s = wr64(b, 64, pos) + wr64(b, 56, lim) + wr64(b, 224, ch) in
  let b1 = _s != 999999999 ? iterate(scan_until_char_step, lim - pos + 1, b) : b in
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
fn is_main_name(b:int, off:int, len:int) -> int =
  (len == 4 &&
   gb(b, 8192 + off) == 109 &&
   gb(b, 8192 + off + 1) == 97 &&
   gb(b, 8192 + off + 2) == 105 &&
   gb(b, 8192 + off + 3) == 110) ? 1 : 0;

// Parse parameter list inside ( ... ) starting after '('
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
        c == 44 ? (
          wr64(b, 64, p1 + 1) != 999999999 ? b : b
        ) : (
          is_ident_start(c) == 1 ? (
            let e_id = scan_ident_end(b, p1, lim) in
            let plen = e_id - p1 in
            let fn_idx = rd64(b, 120) in
            let ent = 147456 + fn_idx * 128 in
            let np = rd32(b, ent + 12) in
            let _sp = np < 6 ? (
              wr32(b, ent + 24 + np * 4, p1) +
              wr32(b, ent + 48 + np * 4, plen) +
              wr32(b, ent + 12, np + 1)
            ) : 0 in
            let p2 = _sp != 999999999 ? skip_ws(b, e_id, lim) : e_id in
            // Optional :type annotation
            let p3 = (p2 < lim && gb(b, 8192 + p2) == 58) ? (
              let p2b = skip_ws(b, p2 + 1, lim) in
              scan_ident_end(b, p2b, lim)
            ) : p2 in
            wr64(b, 64, p3) != 999999999 ? b : b
          ) : (wr64(b, 64, p1 + 1) != 999999999 ? b : b)
        )
      )
    )
  );

// Pass 1: discover all `fn <name>(...) -> int = <expr>;` across concatenated source buffer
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
        (nlen <= 0 || fn_idx >= 128) ? (wr64(b, 176, e_nm + 1) != 999999999 ? b : b) : (
          let ent = 147456 + fn_idx * 128 in
          let _si = wr32(b, ent + 0, fn_idx) + wr32(b, ent + 4, nlen) + wr32(b, ent + 8, p2) + wr32(b, ent + 12, 0) + wr64(b, 120, fn_idx) in
          let p3 = _si != 999999999 ? skip_ws(b, e_nm, lim) : e_nm in
          (p3 < lim && gb(b, 8192 + p3) == 40) ? (
            let _ps = wr64(b, 64, p3 + 1) + wr64(b, 56, lim) + wr64(b, 224, 0) in
            let bp = _ps != 999999999 ? iterate(parse_params_step, 32, b) : b in
            let p4 = rd64(bp, 64) in
            let p_eq = scan_until_char(bp, p4, lim, 61) in
            let p_sc = scan_until_char(bp, p_eq + 1, lim, 59) in
            (p_eq < lim && p_sc < lim) ? (
              let _sb = wr32(bp, ent + 16, p_eq + 1) + wr32(bp, ent + 20, p_sc - (p_eq + 1)) in
              let _sm = is_main_name(bp, p2, nlen) == 1 ? wr64(bp, 208, fn_idx) : 0 in
              let _sn = wr64(bp, 48, fn_idx + 1) + wr64(bp, 176, p_sc + 1) in
              (_sb + _sm + _sn) != 999999999 ? bp : bp
            ) : (wr64(bp, 176, lim) != 999999999 ? bp : bp)
          ) : (wr64(b, 176, p3 + 1) != 999999999 ? b : b)
        )
      ) : (
        let p_nx = scan_until_char(b, p1, lim, 10) in
        wr64(b, 176, p_nx + 1) != 999999999 ? b : b
      )
    )
  );

// Assign deterministic sym_id: main -> 0, others -> 1..N-1 preserving order
effect(mmap)
fn assign_sym_step(b:int, i:int) -> int =
  let main_idx = rd64(b, 208) in
  let ent = 147456 + i * 128 in
  let sid = i == main_idx ? 0 : (i < main_idx ? i + 1 : i) in
  wr32(b, ent + 0, sid) != 999999999 ? b : b;

// Lookup function sym_id by name, returns -1 if not found
effect(mmap)
fn lookup_sym_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (
    let ent = 147456 + i * 128 in
    let noff = rd32(b, ent + 8) in
    let nlen = rd32(b, ent + 4) in
    name_eq(b, rd64(b, 200), rd64(b, 192), noff, nlen) == 1 ? rd32(b, ent + 0) : -1
  );

effect(mmap)
fn lookup_sym(b:int, off:int, len:int) -> int =
  let _s = wr64(b, 200, off) + wr64(b, 192, len) in
  _s != 999999999 ? iterate(lookup_sym_step, rd64(b, 48), -1, b) : -1;

// Lookup param index in current function (returns 0..5 or -1)
effect(mmap)
fn lookup_param_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (
    let ent = 147456 + rd64(b, 120) * 128 in
    name_eq(b, rd64(b, 200), rd64(b, 192), rd32(b, ent + 24 + i * 4), rd32(b, ent + 48 + i * 4)) == 1 ? i : -1
  );

effect(mmap)
fn lookup_param(b:int, off:int, len:int) -> int =
  let ent = 147456 + rd64(b, 120) * 128 in
  let np = rd32(b, ent + 12) in
  let _s = wr64(b, 200, off) + wr64(b, 192, len) in
  _s != 999999999 ? iterate(lookup_param_step, np, -1, b) : -1;

// Emit binary op (pops rbx=rhs, rax=lhs; pushes rax)
effect(mmap)
fn emit_binop(b:int, ch:int) -> int =
  // 5B 58 (pop rbx; pop rax)
  let b1 = emit_b2(b, 91, 88) in
  let b2 =
    ch == 43 ? emit_b3(b1, 72, 1, 216) : (          // add rax, rbx
    ch == 45 ? emit_b3(b1, 72, 41, 216) : (         // sub rax, rbx
    ch == 42 ? emit_b4(b1, 72, 15, 175, 195) : (    // imul rax, rbx
    ch == 38 ? emit_b3(b1, 72, 33, 216) : (         // and rax, rbx
    ch == 124 ? emit_b3(b1, 72, 9, 216) : (         // or rax, rbx
    ch == 94 ? emit_b3(b1, 72, 49, 216) : b1        // xor rax, rbx
  ))))) in
  emit_u8(b2, 80);                                   // push rax

// Emit unary negate (pops rax; neg rax; push rax)
effect(mmap)
fn emit_neg(b:int) -> int =
  emit_b6(b, 88, 72, 247, 216, 80, 144); // pop rax; neg rax; push rax; nop

// Emit function call for sym_id with arg_count args already pushed on stack
effect(mmap)
fn pop_arg_reg(b:int, reg_idx:int) -> int =
  reg_idx == 0 ? emit_u8(b, 95) : (         // pop rdi (5F)
  reg_idx == 1 ? emit_u8(b, 94) : (         // pop rsi (5E)
  reg_idx == 2 ? emit_u8(b, 90) : (         // pop rdx (5A)
  reg_idx == 3 ? emit_u8(b, 89) : (         // pop rcx (59)
  reg_idx == 4 ? emit_b2(b, 65, 88) : (     // pop r8 (41 58)
  reg_idx == 5 ? emit_b2(b, 65, 89) : b     // pop r9 (41 59)
  )))));

effect(mmap)
fn emit_pop_args_step(b:int, i:int) -> int =
  let nargs = rd64(b, 224) in
  let reg_idx = nargs - 1 - i in
  pop_arg_reg(b, reg_idx);

effect(mmap)
fn emit_call(b:int, target_sid:int, nargs:int) -> int =
  let _sa = wr64(b, 224, nargs) in
  let b1 = _sa != 999999999 ? iterate(emit_pop_args_step, nargs, b) : b in
  // Emit E8 00 00 00 00 and record relocation (patch_off, target_sid)
  let b2 = emit_u8(b1, 232) in
  let patch_off = rd64(b2, 128) in
  let rc = rd64(b2, 136) in
  let _rr = wr32(b2, 327680 + rc * 8, patch_off) + wr32(b2, 327680 + rc * 8 + 4, target_sid) + wr64(b2, 136, rc + 1) in
  let b3 = _rr != 999999999 ? emit_u32(b2, 0) : b2 in
  emit_u8(b3, 80); // push rax

// Operator stack helpers
// entry = 212992 + idx * 8: +0 kind (u8), +1 prec (u8), +4 val (u32)
effect(mmap)
fn op_push(b:int, kind:int, prec:int, val:int) -> int =
  let top = rd64(b, 144) in
  let o = 212992 + top * 8 in
  let _w = sb(b, o, kind) + sb(b, o + 1, prec) + wr32(b, o + 4, val) + wr64(b, 144, top + 1) in
  _w != 999999999 ? b : b;

effect(mmap)
fn op_prec(ch:int) -> int =
  ch == 126 ? 5 : (        // unary neg '~'
  ch == 42 ? 4 : (         // '*'
  (ch == 43 || ch == 45) ? 3 : (  // '+' '-'
  ch == 38 ? 2 : (         // '&'
  ch == 94 ? 1 : (         // '^'
  ch == 124 ? 0 : -1       // '|'
  )))));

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

// Tokenize & compile current function expression body using shunting-yard.
// scalar 232 = expect_operand (1=yes, 0=no)
effect(mmap)
fn compile_expr_step(b:int, i:int) -> int =
  let p = rd64(b, 176) in
  let lim = rd64(b, 168) in
  let err = rd64(b, 72) in
  (err != 0 || p >= lim) ? b : (
    let p1 = skip_ws(b, p, lim) in
    p1 >= lim ? (wr64(b, 176, lim) != 999999999 ? b : b) : (
      let c = gb(b, 8192 + p1) in
      // Integer literal
      is_digit(c) == 1 ? (
        let _ns = wr64(b, 64, p1) + wr64(b, 56, lim) + wr64(b, 224, 0) in
        let b1 = _ns != 999999999 ? iterate(scan_num_step, 20, b) : b in
        let pe = rd64(b1, 64) in
        let val = rd64(b1, 224) in
        // mov eax, imm32 (B8 imm32) or mov rax, sign-ext imm32 (48 C7 C0 imm32); push rax (50)
        let b2 = emit_u8(emit_u32(emit_b3(b1, 72, 199, 192), val), 80) in
        let _st = wr64(b2, 176, pe) + wr64(b2, 232, 0) in
        _st != 999999999 ? b2 : b2
      ) : (
        // Identifier: param or call
        is_ident_start(c) == 1 ? (
          let e_id = scan_ident_end(b, p1, lim) in
          let idlen = e_id - p1 in
          let p2 = skip_ws(b, e_id, lim) in
          (p2 < lim && gb(b, 8192 + p2) == 40) ? (
            // Function call!
            let sid = lookup_sym(b, p1, idlen) in
            sid < 0 ? (wr64(b, 72, 45) != 999999999 ? b : b) : (
              let p3 = skip_ws(b, p2 + 1, lim) in
              let is_empty = (p3 < lim && gb(b, 8192 + p3) == 41) ? 1 : 0 in
              is_empty == 1 ? (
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
            // Parameter ref
            let pidx = lookup_param(b, p1, idlen) in
            pidx < 0 ? (wr64(b, 72, 46) != 999999999 ? b : b) : (
              let disp = (256 - (pidx + 1) * 8) & 255 in
              // mov rax, [rbp - (pidx+1)*8]; push rax
              let b1 = emit_b5(b, 72, 139, 69, disp, 80) in
              let _st = wr64(b1, 176, e_id) + wr64(b1, 232, 0) in
              _st != 999999999 ? b1 : b1
            )
          )
        ) : (
          // '('
          c == 40 ? (
            let b1 = op_push(b, 2, 0, 0) in
            let _st = wr64(b1, 176, p1 + 1) + wr64(b1, 232, 1) in
            _st != 999999999 ? b1 : b1
          ) : (
            // ',' (argument separator inside call)
            c == 44 ? (
              let _sp = wr64(b, 224, 0) in
              let b1 = _sp != 999999999 ? iterate(op_pop_prec_step, 32, b) : b in
              let ct = rd64(b1, 152) in
              let _inc = ct > 0 ? wr64(b1, 229376 + (ct - 1) * 16 + 8, rd64(b1, 229376 + (ct - 1) * 16 + 8) + 1) : 0 in
              let _st = _inc + wr64(b1, 176, p1 + 1) + wr64(b1, 232, 1) in
              _st != 999999999 ? b1 : b1
            ) : (
              // ')'
              c == 41 ? (
                let _ss = wr64(b, 224, 0) in
                let b1 = _ss != 999999999 ? iterate(op_pop_lparen_step, 32, b) : b in
                // Check if this ')' closes a call frame (val==1 on top? Wait: we track via top call stack check).
                // We inspect if the popped lparen had val==1 by checking 212992 + top * 8 + 4!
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
                // Operators: + - * & | ^
                (c == 43 || c == 45 || c == 42 || c == 38 || c == 124 || c == 94) ? (
                  (c == 45 && rd64(b, 232) == 1) ? (
                    let b1 = op_push(b, 1, 5, 126) in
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
                ) : (wr64(b, 72, 47) != 999999999 ? b : b)
              )
            )
          )
        )
      )
    )
  );

// Build path <sec_dir>/sym_<sym_id>.bin into b[5120]
effect(mmap)
fn build_sym_path(b:int, sid:int) -> int =
  let slen = rd64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  // "/sym_"
  let _h =
    sb(b1, 5120 + slen + 0, 47) + sb(b1, 5120 + slen + 1, 115) +
    sb(b1, 5120 + slen + 2, 121) + sb(b1, 5120 + slen + 3, 109) +
    sb(b1, 5120 + slen + 4, 95) in
  let p1 = _h != 999999999 ? append_dec(b1, 5120 + slen + 5, sid) : 5120 in
  // ".bin\0"
  let _t =
    sb(b1, p1 + 0, 46) + sb(b1, p1 + 1, 98) + sb(b1, p1 + 2, 105) +
    sb(b1, p1 + 3, 110) + sb(b1, p1 + 4, 0) in
  let _len = wr64(b1, 224, p1 + 4 - 5120) in
  (_t + _len) != 999999999 ? b1 : b1;

// Build path <sec_dir>/manifest.o32 into b[5120]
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

// Emit save param reg into [rbp - (i+1)*8]
effect(mmap)
fn save_param_step(b:int, i:int) -> int =
  let disp = (256 - (i + 1) * 8) & 255 in
  i == 0 ? emit_b4(b, 72, 137, 125, disp) : (     // mov [rbp-8], rdi
  i == 1 ? emit_b4(b, 72, 137, 117, disp) : (     // mov [rbp-16], rsi
  i == 2 ? emit_b4(b, 72, 137, 85, disp) : (      // mov [rbp-24], rdx
  i == 3 ? emit_b4(b, 72, 137, 77, disp) : (      // mov [rbp-32], rcx
  i == 4 ? emit_b4(b, 76, 137, 69, disp) : (      // mov [rbp-40], r8
  i == 5 ? emit_b4(b, 76, 137, 77, disp) : b      // mov [rbp-48], r9
  )))));

// Append one reloc pair " <off> <target_sid>" to manifest buffer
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

// Emit one function section + append manifest line
effect(mmap, openat, write, close)
fn emit_fn_step(b:int, fn_idx:int) -> int =
  rd64(b, 72) != 0 ? b : (
    let ent = 147456 + fn_idx * 128 in
    let sid = rd32(b, ent + 0) in
    let nparams = rd32(b, ent + 12) in
    let body_off = rd32(b, ent + 16) in
    let body_len = rd32(b, ent + 20) in
    let _rst =
      wr64(b, 120, fn_idx) +
      wr64(b, 128, 0) +
      wr64(b, 136, 0) +
      wr64(b, 144, 0) +
      wr64(b, 152, 0) +
      wr64(b, 176, body_off) +
      wr64(b, 168, body_off + body_len) +
      wr64(b, 232, 1) in
    // Prologue: push rbp (55); mov rbp, rsp (48 89 E5); sub rsp, 0x80 (48 81 EC 80 00 00 00)
    let b1 = _rst != 999999999 ? emit_b4(emit_b4(b, 85, 72, 137, 229), 72, 131, 236, 128) : b in
    let b2 = iterate(save_param_step, nparams, b1) in
    let b3 = iterate(compile_expr_step, body_len + 4, b2) in
    let b4 = iterate(op_pop_all_step, 32, b3) in
    // Epilogue: pop rax (58); mov rsp, rbp (48 89 EC); pop rbp (5D); ret (C3)
    let b5 = emit_b6(b4, 88, 72, 137, 236, 93, 195) in
    rd64(b5, 72) != 0 ? b5 : (
      let code_len = rd64(b5, 128) in
      let n_rel = rd64(b5, 136) in
      let b6 = build_sym_path(b5, sid) in
      let path_len = rd64(b6, 224) in
      let wrc = write_nofollow(b6, 5120, 262144, code_len, 420) in
      wrc < 0 ? (wr64(b6, 72, 48) != 999999999 ? b6 : b6) : (
        // Append manifest line: <sid> <path> <n_rel> [<off> <tid> ...]\n
        let mp = rd64(b6, 112) in
        let p1 = append_dec(b6, 393216 + mp, sid) in
        let _s1 = sb(b6, p1, 32) in
        let b7 = _s1 != 999999999 ? memcpy_buf(b6, p1 + 1, 5120, path_len) : b6 in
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

// Read all input source files (argv[3..argc-1]) into b[8192..]
effect(mmap, openat, read, close)
fn load_mod_step(b:int, i:int) -> int =
  let err = rd64(b, 72) in
  err != 0 ? b : (
    let b1 = copy_argv_z(b, 3 + i, 5632, 480) in
    let cur = rd64(b1, 56) in
    let avail = 128000 - cur in
    avail <= 0 ? (wr64(b1, 72, 49) != 999999999 ? b1 : b1) : (
      let n = read_nofollow(b1, 5632, 8192 + cur, avail) in
      n <= 0 ? (wr64(b1, 72, 50) != 999999999 ? b1 : b1) : (
        let _nl = sb(b1, 8192 + cur + n, 10) + wr64(b1, 56, cur + n + 1) in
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
  // "/sec\0"
  let _sc =
    sb(b1, 4608 + cdir_len + 0, 47) + sb(b1, 4608 + cdir_len + 1, 115) +
    sb(b1, 4608 + cdir_len + 2, 101) + sb(b1, 4608 + cdir_len + 3, 99) +
    sb(b1, 4608 + cdir_len + 4, 0) in
  let _mk2 = _sc != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let sec_len = cdir_len + 4 in
  let _in =
    wr64(b1, 48, 0) + wr64(b1, 56, 0) + wr64(b1, 72, 0) +
    wr64(b1, 80, 0) + wr64(b1, 88, 0) + wr64(b1, 96, cdir_len) +
    wr64(b1, 104, sec_len) + wr64(b1, 112, 0) + wr64(b1, 208, -1) in
  let b2 = (_mk1 + _mk2 + _in) != 999999999 ? iterate(load_mod_step, n_mods, b1) : b1 in
  rd64(b2, 72) != 0 ? (
    let _w = sys_write(1, "O32_EMIT_ERR=MOD_IO\n", 20) in
    _w != 999999999 ? 2 : 2
  ) : (
    let src_len = rd64(b2, 56) in
    let _ps = wr64(b2, 176, 0) + wr64(b2, 168, src_len) in
    let b3 = _ps != 999999999 ? iterate(parse_fns_step, 512, b2) : b2 in
    let nfns = rd64(b3, 48) in
    let main_idx = rd64(b3, 208) in
    (nfns <= 0 || main_idx < 0) ? (
      let _w = sys_write(1, "O32_EMIT_ERR=NO_MAIN_OR_FNS\n", 28) in
      _w != 999999999 ? 3 : 3
    ) : (
      let b4 = iterate(assign_sym_step, nfns, b3) in
      let b5 = iterate(emit_fn_step, nfns, b4) in
      let err = rd64(b5, 72) in
      err != 0 ? (
        let _w = sys_write(1, "O32_EMIT_ERR=CODEGEN\n", 21) in
        _w != 999999999 ? err : err
      ) : (
        let b6 = build_manifest_path(b5) in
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
  let b0 = sys_mmap_rw(2097152) in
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
      sys_exit(cmd_emit(b2, n_mods > 16 ? 16 : n_mods))
    ) : (
      let _w = sys_write(1, "O32_EMIT_ERR=BAD_CMD\n", 21) in
      sys_exit(_w != 999999999 ? 2 : 2)
    )
  );
