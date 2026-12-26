// Pure-GS zero-libc gs_v7_test_harness.gs (replaces gs_v7_test_harness.c)
// DET=true, INTERP=0 DYN_SEC=0 NEEDED=0, O_NOFOLLOW, empty envp.

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_wr_nf(p:int) -> int = sys_openat(0 - 100, p, 131649, 493);
effect(read)   fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(rename) fn fx_rename(o:int, n:int) -> int = sys_rename(o, n);
effect(unlink) fn fx_unlink(p:int) -> int = sys_unlink(p);
effect(symlink) fn fx_symlink(t:int, l:int) -> int = sys_symlink(t, l);
effect(proc)   fn fx_pipe2(p:int, fl:int) -> int = sys_pipe2(p, fl);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn init_pool_0(b:int) -> int =
  let _w0 = wr64(b, 0, 4332526910753035093) in
  let _w1 = wr64(b, 8, 2323407073509783414) in
  let _w2 = wr64(b, 16, 7232611021271364412) in
  let _w3 = wr64(b, 24, 5931879525674545769) in
  let _w4 = wr64(b, 32, 4707492257266487903) in
  let _w5 = wr64(b, 40, 7955890261090191186) in
  let _w6 = wr64(b, 48, 8028075772644648308) in
  let _w7 = wr64(b, 56, 7017502601074126702) in
  let _w8 = wr64(b, 64, 8030592660977051747) in
  let _w9 = wr64(b, 72, 8315667340862254125) in
  let _w10 = wr64(b, 80, 7161114144038676319) in
  let _w11 = wr64(b, 88, 3343206260087416168) in
  let _w12 = wr64(b, 96, 7310589492386491493) in
  let _w13 = wr64(b, 104, 3417791665935577703) in
  let _w14 = wr64(b, 112, 7521962881230795623) in
  let _w15 = wr64(b, 120, 7795009067167657317) in
  let _w16 = wr64(b, 128, 7448799195707957865) in
  let _w17 = wr64(b, 136, 7307199665338806131) in
  let _w18 = wr64(b, 144, 7810700142023108447) in
  let _w19 = wr64(b, 152, 8502909799064612454) in
  let _w20 = wr64(b, 160, 7597622570806506085) in
  let _w21 = wr64(b, 168, 7453283662145351278) in
  let _w22 = wr64(b, 176, 2329296972260864885) in
  let _w23 = wr64(b, 184, 720611452397897216) in
  let _w24 = wr64(b, 192, 7957413522964968960) in
  let _w25 = wr64(b, 200, 6874304336002770021) in
  let _w26 = wr64(b, 208, 5932471390455267385) in
  let _w27 = wr64(b, 216, 6076272122820511045) in
  let _w28 = wr64(b, 224, 6864985846343225925) in
  let _w29 = wr64(b, 232, 2329296972264847190) in
  let _w30 = wr64(b, 240, 4124563220548446576) in
  let _w31 = wr64(b, 248, 8385534716522019119) in
  let _w32 = wr64(b, 256, 6873730473276763489) in
  let _w33 = wr64(b, 264, 5980839907254429811) in
  let _w34 = wr64(b, 272, 5281982624400818504) in
  let _w35 = wr64(b, 280, 7926414798185647443) in
  let _w36 = wr64(b, 288, 7596567039861286757) in
  let _w37 = wr64(b, 296, 7813576507290250094) in
  let _w38 = wr64(b, 304, 5640002408591880044) in
  let _w39 = wr64(b, 312, 5498148934705631071) in
  let _w40 = wr64(b, 320, 6874574879330094665) in
  let _w41 = wr64(b, 328, 6874584755391916397) in
  let _w42 = wr64(b, 336, 7450482106535534951) in
  let _w43 = wr64(b, 344, 7454127395585483359) in
  let _w44 = wr64(b, 352, 8029178595624705891) in
  let _w45 = wr64(b, 360, 7953189152294462820) in
  let _w46 = wr64(b, 368, 3762307154457882223) in
  let _w47 = wr64(b, 376, 5065499956623658496) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_1(b:int) -> int =
  let _w0 = wr64(b, 384, 6079661912365216822) in
  let _w1 = wr64(b, 392, 6861047524741170514) in
  let _w2 = wr64(b, 400, 3386774347888936276) in
  let _w3 = wr64(b, 408, 2906366810267648) in
  let _w4 = wr64(b, 416, 11322762806816) in
  (_w0 + _w1 + _w2 + _w3 + _w4) != 999999999 ? b : b;

effect(write)
fn put_s(b:int, fd:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 : fx_write(fd, b + off, ln);

fn step_u64_fmt(b:int, i:int) -> int =
let _sr = (
  let v = rd64(b, 4320) in
  v == 0 ? 0 : (
    let cnt = rd64(b, 4328) in
    let w1 = buf_set_byte(b, 32768 + cnt, 48 + (v % 10)) in
    let w2 = w1 != 999999999 ? wr64(b, 4328, cnt + 1) : 0 in
    w2 != 999999999 ? wr64(b, 4320, v / 10) : 0
  )
) in _sr != 999999999 ? b : b;

fn step_u64_rev(b:int, i:int) -> int =
let _sr = (
  let cnt = rd64(b, 4328) in
  buf_set_byte(b, 32832 + i, buf_byte(b, 32768 + cnt - 1 - i))
) in _sr != 999999999 ? b : b;

effect(write)
fn put_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let w = buf_set_byte(b, 32832, 48) in
    w != 999999999 ? fx_write(fd, b + 32832, 1) : 0
  ) : (
    let z = wr64(b, 4320, v) + wr64(b, 4328, 0) in
    let z1 = z != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? rd64(b, 4328) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev, cnt, b) : 0 in
    z2 != 999999999 ? fx_write(fd, b + 32832, cnt) : 0
  );

fn step_copy_argv(b:int, i:int) -> int =
let _sr = (
  rd64(b, 4136) != 0 ? 0 : (
    let c = cli_argv_byte(rd64(b, 4144), i) in
    let w = buf_set_byte(b, rd64(b, 4112) + i, c) in
    c == 0 ? (w + wr64(b, 4152, i) + wr64(b, 4136, 1)) : w
  )
) in _sr != 999999999 ? b : b;

fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 4144, idx) + wr64(b, 4112, dst) + wr64(b, 4136, 0) + wr64(b, 4152, 0) in
  let z1 = z != 999999999 ? iterate(step_copy_argv, 511, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst + 511, 0) : 0 in
  z2 != 999999999 ? rd64(b, 4152) : 0;

fn step_cstr_copy(b:int, k:int) -> int =
let _sr = (
  rd64(b, 4136) != 0 ? 0 : (
    let pos = rd64(b, 4120) in
    pos >= rd64(b, 4128) ? wr64(b, 4136, 1) : (
      let c = buf_byte(b, rd64(b, 4104) + k) in
      c == 0 ? wr64(b, 4136, 1) : (
        buf_set_byte(b, rd64(b, 4112) + pos, c) + wr64(b, 4120, pos + 1)
      )
    )
  )
) in _sr != 999999999 ? b : b;

fn join_path(b:int, dst:int, base_off:int, rel_off:int) -> int =
  let z0 = wr64(b, 4104, base_off) + wr64(b, 4112, dst) + wr64(b, 4120, 0) + wr64(b, 4128, 510) + wr64(b, 4136, 0) in
  let z1 = z0 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  let i1 = z1 != 999999999 ? rd64(b, 4120) : 0 in
  let z2 = (i1 > 0 && buf_byte(b, dst + i1 - 1) != 47) ? (
    buf_set_byte(b, dst + i1, 47) + wr64(b, 4120, i1 + 1)
  ) : wr64(b, 4120, i1) in
  let z3 = z2 != 999999999 ? (wr64(b, 4104, rel_off) + wr64(b, 4136, 0)) : 0 in
  let z4 = z3 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  let i2 = z4 != 999999999 ? rd64(b, 4120) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, dst + i2, 0) : 0 in
  z5 != 999999999 ? i2 : 0;

fn step_copy_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 4112) + i, buf_byte(b, rd64(b, 4104) + i))
in _sr != 999999999 ? b : b;

fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let z = wr64(b, 4112, dst) + wr64(b, 4104, src) in
    let z1 = z != 999999999 ? iterate(step_copy_mem, n, b) : 0 in
    z1 != 999999999 ? n : 0
  );

fn step_fill_x(b:int, i:int) -> int =
let _sr = buf_set_byte(b, 327680 + i, 88)
in _sr != 999999999 ? b : b;

fn step_contains_in(b:int, j:int) -> int =
let _sr = (
  rd64(b, 4248) == 0 ? 0 : (
    buf_byte(b, rd64(b, 4208) + rd64(b, 4216) + j) != buf_byte(b, rd64(b, 4224) + j) ? wr64(b, 4248, 0) : 0
  )
) in _sr != 999999999 ? b : b;

fn step_contains_out(b:int, i:int) -> int =
let _sr = (
  rd64(b, 4240) != 0 ? 0 : (
    let nl = rd64(b, 4232) in
    (i + nl > rd64(b, 4200)) ? 0 : (
      let z0 = wr64(b, 4216, i) + wr64(b, 4248, 1) in
      let z1 = z0 != 999999999 ? iterate(step_contains_in, nl, b) : 0 in
      (z1 != 999999999 && rd64(b, 4248) == 1) ? wr64(b, 4240, 1) : 0
    )
  )
) in _sr != 999999999 ? b : b;

fn buf_contains(b:int, hoff:int, hlen:int, noff:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    nlen > hlen ? 0 : (
      let z0 = wr64(b, 4208, hoff) + wr64(b, 4200, hlen) + wr64(b, 4224, noff) + wr64(b, 4232, nlen) + wr64(b, 4240, 0) in
      let z1 = z0 != 999999999 ? iterate(step_contains_out, hlen - nlen + 1, b) : 0 in
      z1 != 999999999 ? rd64(b, 4240) : 0
    )
  );

effect(read)
fn step_read_buf(b:int, i:int) -> int =
let _sr = (
  rd64(b, 4184) != 0 ? 0 : (
    let got = rd64(b, 4168) in
    let cap = rd64(b, 4176) in
    got >= cap ? wr64(b, 4184, 1) : (
      let r = fx_read(rd64(b, 4160), b + rd64(b, 4192) + got, cap - got) in
      r <= 0 ? wr64(b, 4184, 1) : wr64(b, 4168, got + r)
    )
  )
) in _sr != 999999999 ? b : b;

effect(openat, read, close)
fn read_all_nofollow(b:int, path_off:int, buf_off:int, cap:int) -> int =
  let fd = fx_open_ro_nf(b + path_off) in
  fd < 0 ? (0 - 1) : (
    let z0 = wr64(b, 4160, fd) + wr64(b, 4192, buf_off) + wr64(b, 4168, 0) + wr64(b, 4176, cap) + wr64(b, 4184, 0) in
    let z1 = z0 != 999999999 ? iterate(step_read_buf, 512, b) : 0 in
    let got = z1 != 999999999 ? rd64(b, 4168) : 0 in
    let cl = z1 != 999999999 ? fx_close(fd) : 0 in
    cl != 999999999 ? got : (0 - 1)
  );

effect(write)
fn step_write_buf(b:int, i:int) -> int =
let _sr = (
  rd64(b, 4184) != 0 ? 0 : (
    let got = rd64(b, 4168) in
    let tot = rd64(b, 4304) in
    got >= tot ? wr64(b, 4184, 1) : (
      let r = fx_write(rd64(b, 4160), b + rd64(b, 4296) + got, tot - got) in
      r <= 0 ? wr64(b, 4184, 2) : wr64(b, 4168, got + r)
    )
  )
) in _sr != 999999999 ? b : b;

effect(openat, write, close)
fn write_all_nofollow(b:int, path_off:int, buf_off:int, length:int) -> int =
  let fd = fx_open_wr_nf(b + path_off) in
  fd < 0 ? (0 - 1) : (
    let z0 = wr64(b, 4160, fd) + wr64(b, 4296, buf_off) + wr64(b, 4304, length) + wr64(b, 4168, 0) + wr64(b, 4184, 0) in
    let z1 = z0 != 999999999 ? iterate(step_write_buf, 256, b) : 0 in
    let rc = z1 != 999999999 ? rd64(b, 4184) : 2 in
    let cl = z1 != 999999999 ? fx_close(fd) : 0 in
    (cl != 999999999 && rc != 2) ? 0 : (0 - 1)
  );

effect(read, close, proc)
fn run_elf(b:int, bin_off:int) -> int =
  let z0 = wr64(b, 4280, 0) + wr64(b, 4288, 0) + wr64(b, 8320, 0) in
  let p1 = z0 != 999999999 ? fx_pipe2(b + 8192, 0) : (0 - 1) in
  p1 < 0 ? (0 - 1) : (
    let p2 = fx_pipe2(b + 8208, 0) in
    p2 < 0 ? (
      let _c = fx_close(rd32(b, 8192)) + fx_close(rd32(b, 8192 + 4)) in
      _c != 999999999 ? (0 - 1) : (0 - 1)
    ) : (
      let o0 = rd32(b, 8192) in
      let o1 = rd32(b, 8192 + 4) in
      let e0 = rd32(b, 8208) in
      let e1 = rd32(b, 8208 + 4) in
      let pid = fx_fork() in
      pid < 0 ? (0 - 2) : (
        pid == 0 ? (
          let c1 = fx_close(o0) in
          let c2 = c1 != 999999999 ? fx_close(e0) : 0 in
          let c3 = c2 != 999999999 ? fx_dup2(o1, 1) : 0 in
          let c4 = c3 != 999999999 ? fx_dup2(e1, 2) : 0 in
          let c5 = c4 != 999999999 ? fx_close(o1) : 0 in
          let c6 = c5 != 999999999 ? fx_close(e1) : 0 in
          let ex = c6 != 999999999 ? fx_execve(b + bin_off, b + 8256, b + 8320) : 0 in
          ex != 999999999 ? fx_exit(124) : 124
        ) : (
          let c1 = fx_close(o1) in
          let c2 = c1 != 999999999 ? fx_close(e1) : 0 in
          let d1 = c2 != 999999999 ? (wr64(b, 4160, o0) + wr64(b, 4192, 16384) + wr64(b, 4168, 0) + wr64(b, 4176, 8191) + wr64(b, 4184, 0)) : 0 in
          let d2 = d1 != 999999999 ? iterate(step_read_buf, 128, b) : 0 in
          let olen = d2 != 999999999 ? rd64(b, 4168) : 0 in
          let d3 = d2 != 999999999 ? (wr64(b, 4280, olen) + buf_set_byte(b, 16384 + olen, 0)) : 0 in
          let d4 = d3 != 999999999 ? (wr64(b, 4160, e0) + wr64(b, 4192, 24576) + wr64(b, 4168, 0) + wr64(b, 4176, 8191) + wr64(b, 4184, 0)) : 0 in
          let d5 = d4 != 999999999 ? iterate(step_read_buf, 128, b) : 0 in
          let elen = d5 != 999999999 ? rd64(b, 4168) : 0 in
          let d6 = d5 != 999999999 ? (wr64(b, 4288, elen) + buf_set_byte(b, 24576 + elen, 0)) : 0 in
          let cl1 = d6 != 999999999 ? fx_close(o0) : 0 in
          let cl2 = cl1 != 999999999 ? fx_close(e0) : 0 in
          let zs = cl2 != 999999999 ? wr64(b, 8224, 0) : 0 in
          let wr = zs != 999999999 ? fx_wait4(pid, b + 8224) : (0 - 1) in
          wr < 0 ? (0 - 3) : (
            let st = rd32(b, 8224) in
            let sig = st & 127 in
            sig != 0 ? (128 + sig) : ((st >> 8) & 255)
          )
        )
      )
    )
  );

effect(write)
fn do_check(b:int, name_off:int, name_len:int, ok:int) -> int =
  let t1 = wr64(b, 4264, rd64(b, 4264) + 1) in
  ok != 0 ? (
    let p1 = t1 != 999999999 ? wr64(b, 4256, rd64(b, 4256) + 1) : 0 in
    let w1 = p1 != 999999999 ? put_s(b, 1, 179, 5) : 0 in
    let w2 = w1 != 999999999 ? put_s(b, 1, name_off, name_len) : 0 in
    let w3 = w2 != 999999999 ? put_s(b, 1, 191, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  ) : (
    let w1 = t1 != 999999999 ? put_s(b, 1, 185, 5) : 0 in
    let w2 = w1 != 999999999 ? put_s(b, 1, name_off, name_len) : 0 in
    let w3 = w2 != 999999999 ? put_s(b, 1, 191, 1) : 0 in
    w3 != 999999999 ? 0 : 0
  );

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn chk1(b:int) -> int =
  let a1 = wr64(b, 8256, b + 8448) + wr64(b, 8256+8, b + 159) + wr64(b, 8256+16, b + 9024) + wr64(b, 8256+24, 0) in
  let r1 = a1 != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let ok1 = (r1 == 0 && buf_contains(b, 16384, rd64(b, 4280), 210, 40) == 1) ? 1 : 0 in
  do_check(b, 193, 16, ok1);

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn chk2(b:int, olen:int) -> int =
  let cp = copy_mem(b, 327680, 65536, olen) in
  let fl = cp != 999999999 ? buf_set_byte(b, 327680 + olen - 1, buf_byte(b, 327680 + olen - 1) ^ 1) : 0 in
  let w1 = fl != 999999999 ? write_all_nofollow(b, 9600, 327680, olen) : (0 - 1) in
  let a2 = w1 != 999999999 ? (wr64(b, 8256, b + 8448) + wr64(b, 8256+8, b + 159) + wr64(b, 8256+16, b + 9024) + wr64(b, 8256+24, 0)) : 0 in
  let r2 = a2 != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let ok2 = (r2 == 20 && buf_contains(b, 24576, rd64(b, 4288), 271, 15) == 1) ? 1 : 0 in
  let k2 = do_check(b, 251, 19, ok2) in
  k2 != 999999999 ? write_all_nofollow(b, 9600, 65536, olen) : (0 - 1);

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn chk3(b:int) -> int =
  let rn3 = fx_rename(b + 9600, b + 10176) in
  let sy3 = rn3 != 999999999 ? fx_symlink(b + 10176, b + 9600) : (0 - 1) in
  let a3 = sy3 != 999999999 ? (wr64(b, 8256, b + 8448) + wr64(b, 8256+8, b + 159) + wr64(b, 8256+16, b + 9024) + wr64(b, 8256+24, 0)) : 0 in
  let r3 = a3 != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let ok3 = (r3 == 10 && buf_contains(b, 24576, rd64(b, 4288), 308, 15) == 1) ? 1 : 0 in
  let k3 = do_check(b, 287, 20, ok3) in
  k3 != 999999999 ? fx_unlink(b + 9600) : (0 - 1);

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn chk4(b:int) -> int =
  let a4 = wr64(b, 8256, b + 8448) + wr64(b, 8256+8, b + 159) + wr64(b, 8256+16, b + 9024) + wr64(b, 8256+24, 0) in
  let r4 = a4 != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let ok4 = (r4 == 10 && buf_contains(b, 24576, rd64(b, 4288), 308, 15) == 1) ? 1 : 0 in
  let k4 = do_check(b, 324, 16, ok4) in
  k4 != 999999999 ? fx_rename(b + 10176, b + 9600) : (0 - 1);

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn chk5(b:int) -> int =
  let a5a = wr64(b, 8256, b + 8448) + wr64(b, 8256+8, b + 159) + wr64(b, 8256+16, 0) in
  let r5a = a5a != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let s5a = wr64(b, 4312, r5a) in
  let a5b = s5a != 999999999 ? (wr64(b, 8256+8, b + 173) + wr64(b, 8256+16, b + 9024) + wr64(b, 8256+24, 0)) : 0 in
  let r5b = a5b != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let ok5 = (r5b != 999999999 && rd64(b, 4312) == 2 && r5b == 2) ? 1 : 0 in
  do_check(b, 341, 21, ok5);

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn chk6(b:int, olen:int) -> int =
  let fx6 = iterate(step_fill_x, 160, b) in
  let w6 = fx6 != 999999999 ? write_all_nofollow(b, 9600, 327680, 160) : (0 - 1) in
  let a6 = w6 != 999999999 ? (wr64(b, 8256, b + 8448) + wr64(b, 8256+8, b + 159) + wr64(b, 8256+16, b + 9024) + wr64(b, 8256+24, 0)) : 0 in
  let r6 = a6 != 999999999 ? run_elf(b, 8448) : (0 - 1) in
  let ok6 = (r6 == 15 && buf_contains(b, 24576, rd64(b, 4288), 377, 9) == 1) ? 1 : 0 in
  let k6 = do_check(b, 363, 13, ok6) in
  k6 != 999999999 ? write_all_nofollow(b, 9600, 65536, olen) : (0 - 1);

effect(openat, read, write, close, rename, unlink, symlink, proc)
fn run_suite(b:int) -> int =
  let jt = join_path(b, 9600, 9024, 46) in
  let jb = jt != 999999999 ? join_path(b, 10176, 9024, 100) : 0 in
  let olen = jb != 999999999 ? read_all_nofollow(b, 9600, 65536, 262144) : (0 - 1) in
  olen <= 0 ? (
    let e = put_s(b, 2, 29, 16) in
    e != 999999999 ? 3 : 3
  ) : (
    let z0 = wr64(b, 4272, olen) + wr64(b, 4256, 0) + wr64(b, 4264, 0) in
    let c1 = z0 != 999999999 ? chk1(b) : 0 in
    let c2 = c1 != 999999999 ? chk2(b, olen) : 0 in
    let c3 = c2 != 999999999 ? chk3(b) : 0 in
    let c4 = c3 != 999999999 ? chk4(b) : 0 in
    let c5 = c4 != 999999999 ? chk5(b) : 0 in
    let c6 = c5 != 999999999 ? chk6(b, olen) : 0 in
    let p_ok = c6 != 999999999 ? rd64(b, 4256) : 0 in
    let p_tot = c6 != 999999999 ? rd64(b, 4264) : 0 in
    let q0 = c6 != 999999999 ? put_s(b, 1, 387, 19) : 0 in
    let q1 = q0 != 999999999 ? put_u64(b, 1, p_ok) : 0 in
    let q2 = q1 != 999999999 ? put_s(b, 1, 407, 1) : 0 in
    let q3 = q2 != 999999999 ? put_u64(b, 1, p_tot) : 0 in
    let q4 = q3 != 999999999 ? (p_ok == p_tot ? put_s(b, 1, 409, 6) : put_s(b, 1, 416, 6)) : 0 in
    q4 != 999999999 ? (p_ok == p_tot ? 0 : 1) : 1
  );

effect(mmap, openat, read, write, close, rename, unlink, symlink, proc)
fn do_main(b:int) -> int =
  let _ip0 = init_pool_0(b) in
  let _ip1 = _ip0 != 999999999 ? init_pool_1(b) : 0 in
  let ac = cli_argc() in
  (_ip1 != 999999999 && ac < 3) ? (
    let e = put_s(b, 2, 0, 28) in
    e != 999999999 ? 2 : 2
  ) : (
    let l1 = _ip1 != 999999999 ? copy_argv(b, 1, 8448) : 0 in
    let l2 = l1 != 999999999 ? copy_argv(b, 2, 9024) : 0 in
    l2 != 999999999 ? run_suite(b) : 2
  );

effect(mmap, openat, read, write, close, rename, unlink, symlink, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? fx_exit(127) : fx_exit(do_main(b));
