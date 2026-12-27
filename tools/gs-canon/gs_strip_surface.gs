// Pure-GS zero-libc Surface v9 stripper for direct-build.tsv composition.
// Usage: gs_strip_surface.elf <in.gs> <out.gs>
// Drops lines starting with: import ", node(
// Drops brace-delimited blocks starting with: enum , topology , machine , law 

/// [gs_strip_surface] st get (b, off) -> int [effect: mmap].
effect(mmap) fn st_get(b:int, off:int) -> int =
  (buf_byte(b, off) & 255)
  + ((buf_byte(b, off + 1) & 255) * 256)
  + ((buf_byte(b, off + 2) & 255) * 65536)
  + ((buf_byte(b, off + 3) & 255) * 16777216);

/// [gs_strip_surface] st set (b, off, v) -> int [effect: mmap].
effect(mmap) fn st_set(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, v & 255) in
  let a1 = buf_set_byte(b, off + 1, (v / 256) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v / 65536) & 255) in
  let a3 = buf_set_byte(b, off + 3, (v / 16777216) & 255) in
  (a0 + a1 + a2 + a3) & 0;

// State layout inside sys_mmap_rw(1048576):
//   0  : in_len
//   4  : pos
//   8  : out_len
//   12 : brace_depth (when skipping block)
//   16 : line_start
//   20 : line_end
//   4096..524287   : input buf (max 512 KiB)
//   524288..1048575: output buf (max 512 KiB)

/// [gs_strip_surface] match pfx import (b, s, e) -> int [effect: mmap].
effect(mmap) fn match_pfx_import(b:int, s:int, e:int) -> int =
  (e - s >= 8
    && buf_byte(b, 4096 + s + 0) == 105
    && buf_byte(b, 4096 + s + 1) == 109
    && buf_byte(b, 4096 + s + 2) == 112
    && buf_byte(b, 4096 + s + 3) == 111
    && buf_byte(b, 4096 + s + 4) == 114
    && buf_byte(b, 4096 + s + 5) == 116
    && buf_byte(b, 4096 + s + 6) == 32
    && buf_byte(b, 4096 + s + 7) == 34) ? 1 : 0;

/// [gs_strip_surface] match pfx node (b, s, e) -> int [effect: mmap].
effect(mmap) fn match_pfx_node(b:int, s:int, e:int) -> int =
  (e - s >= 5
    && buf_byte(b, 4096 + s + 0) == 110
    && buf_byte(b, 4096 + s + 1) == 111
    && buf_byte(b, 4096 + s + 2) == 100
    && buf_byte(b, 4096 + s + 3) == 101
    && buf_byte(b, 4096 + s + 4) == 40) ? 1 : 0;

/// [gs_strip_surface] match pfx enum (b, s, e) -> int [effect: mmap].
effect(mmap) fn match_pfx_enum(b:int, s:int, e:int) -> int =
  (e - s >= 5
    && buf_byte(b, 4096 + s + 0) == 101
    && buf_byte(b, 4096 + s + 1) == 110
    && buf_byte(b, 4096 + s + 2) == 117
    && buf_byte(b, 4096 + s + 3) == 109
    && buf_byte(b, 4096 + s + 4) == 32) ? 1 : 0;

/// [gs_strip_surface] match pfx topology (b, s, e) -> int [effect: mmap].
effect(mmap) fn match_pfx_topology(b:int, s:int, e:int) -> int =
  (e - s >= 9
    && buf_byte(b, 4096 + s + 0) == 116
    && buf_byte(b, 4096 + s + 1) == 111
    && buf_byte(b, 4096 + s + 2) == 112
    && buf_byte(b, 4096 + s + 3) == 111
    && buf_byte(b, 4096 + s + 4) == 108
    && buf_byte(b, 4096 + s + 5) == 111
    && buf_byte(b, 4096 + s + 6) == 103
    && buf_byte(b, 4096 + s + 7) == 121
    && buf_byte(b, 4096 + s + 8) == 32) ? 1 : 0;

/// [gs_strip_surface] match pfx machine (b, s, e) -> int [effect: mmap].
effect(mmap) fn match_pfx_machine(b:int, s:int, e:int) -> int =
  (e - s >= 8
    && buf_byte(b, 4096 + s + 0) == 109
    && buf_byte(b, 4096 + s + 1) == 97
    && buf_byte(b, 4096 + s + 2) == 99
    && buf_byte(b, 4096 + s + 3) == 104
    && buf_byte(b, 4096 + s + 4) == 105
    && buf_byte(b, 4096 + s + 5) == 110
    && buf_byte(b, 4096 + s + 6) == 101
    && buf_byte(b, 4096 + s + 7) == 32) ? 1 : 0;

/// [gs_strip_surface] match pfx law (b, s, e) -> int [effect: mmap].
effect(mmap) fn match_pfx_law(b:int, s:int, e:int) -> int =
  (e - s >= 4
    && buf_byte(b, 4096 + s + 0) == 108
    && buf_byte(b, 4096 + s + 1) == 97
    && buf_byte(b, 4096 + s + 2) == 119
    && buf_byte(b, 4096 + s + 3) == 32) ? 1 : 0;

/// [gs_strip_surface] is block start (b, s, e) -> int [effect: mmap].
effect(mmap) fn is_block_start(b:int, s:int, e:int) -> int =
  (match_pfx_enum(b, s, e) == 1
    || match_pfx_topology(b, s, e) == 1
    || match_pfx_machine(b, s, e) == 1
    || match_pfx_law(b, s, e) == 1) ? 1 : 0;

/// [gs_strip_surface] find nl step (p, iter, b) -> int [effect: mmap].
effect(mmap) fn find_nl_step(p:int, iter:int, b:int) -> int =
  p >= st_get(b, 0) ? p :
  (buf_byte(b, 4096 + p) & 255) == 10 ? p : (p + 1);

/// [gs_strip_surface] brace delta step (delta, i, b) -> int [effect: mmap].
effect(mmap) fn brace_delta_step(delta:int, i:int, b:int) -> int =
  let p = st_get(b, 16) + i in
  let c = buf_byte(b, 4096 + p) & 255 in
  c == 123 ? (delta + 1) : (c == 125 ? (delta - 1) : delta);

/// [gs_strip_surface] copy line step (o, i, b) -> int [effect: mmap].
effect(mmap) fn copy_line_step(o:int, i:int, b:int) -> int =
  let p = st_get(b, 16) + i in
  let c = buf_byte(b, 4096 + p) & 255 in
  let _w = buf_set_byte(b, 524288 + o, c) in
  o + 1 + (_w & 0);

/// [gs_strip_surface] process line step (done, iter, b) -> int [effect: mmap].
effect(mmap) fn process_line_step(done:int, iter:int, b:int) -> int =
  done == 1 ? 1 :
  let in_len = st_get(b, 0) in
  let pos = st_get(b, 4) in
  pos >= in_len ? 1 :
  let nl = iterate(find_nl_step, 4096, pos, b) in
  let le = nl < in_len ? (nl + 1) : in_len in
  let llen = le - pos in
  let _s = st_set(b, 16, pos) in
  let _e = st_set(b, 20, le) in
  let _np = st_set(b, 4, le) in
  let depth = st_get(b, 12) in
  depth > 0 ? (
    let d = iterate(brace_delta_step, llen, depth, b) in
    let _nd = st_set(b, 12, d < 0 ? 0 : d) in
    0 + ((_s + _e + _np + _nd) & 0)
  ) : (
    is_block_start(b, pos, nl) == 1 ? (
      let d = iterate(brace_delta_step, llen, 0, b) in
      let _nd = st_set(b, 12, d < 0 ? 0 : d) in
      0 + ((_s + _e + _np + _nd) & 0)
    ) : (
      (match_pfx_import(b, pos, nl) == 1 || match_pfx_node(b, pos, nl) == 1) ? (
        0 + ((_s + _e + _np) & 0)
      ) : (
        let o0 = st_get(b, 8) in
        let o1 = iterate(copy_line_step, llen, o0, b) in
        let _ol = st_set(b, 8, o1) in
        0 + ((_s + _e + _np + _ol) & 0)
      )
    )
  );

/// [gs_strip_surface] main (argc_dummy) -> int [effect: openat, read, write, close, mmap, exit_group].
effect(openat, read, write, close, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? sys_exit(1) :
  cli_argc() < 3 ? sys_exit(2) :
  let in_p = cli_argv_ptr(1) in
  let out_p = cli_argv_ptr(2) in
  let rfd = sys_openat(0 - 100, in_p, 131072, 0) in
  rfd < 0 ? sys_exit(3) :
  let nr = sys_read(rfd, b + 4096, 520192) in
  let _cr = sys_close(rfd) in
  nr < 0 ? sys_exit(4 + (_cr & 0)) :
  let _il = st_set(b, 0, nr) in
  let _p0 = st_set(b, 4, 0) in
  let _o0 = st_set(b, 8, 0) in
  let _d0 = st_set(b, 12, 0) in
  let _dn = iterate(process_line_step, 16384, 0, b) in
  let olen = st_get(b, 8) in
  let wfd = sys_openat(0 - 100, out_p, 131649, 420) in
  wfd < 0 ? sys_exit(5 + ((_cr + _il + _p0 + _o0 + _d0 + _dn) & 0)) :
  let nw = olen == 0 ? 0 : sys_write(wfd, b + 524288, olen) in
  let _cw = sys_close(wfd) in
  (nw != olen) ? sys_exit(6 + ((_cw) & 0)) :
  sys_exit(0 + ((_cr + _il + _p0 + _o0 + _d0 + _dn + _cw) & 0));
