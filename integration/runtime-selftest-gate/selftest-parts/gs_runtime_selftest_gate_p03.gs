fn run_one_elf(b:int, name_off:int) -> int =
  let nl = c_len(b, name_off, 63) in
  let rt_len = rd64(b, 2568) in
  let bl = join_path(b, 512, rt_len, name_off, nl, 3072) in
  bl < 0 ? (0 - 1) : (
    let is_sc = scalar_vec_for(b, name_off, nl) in
    let p_ok = is_sc == 0 ? 1 : (
      let p1 = sys_pipe2(b + 17024, 0) in
      p1 != 0 ? 0 : (
        let p2 = sys_pipe2(b + 17032, 0) in
        p2 != 0 ? (
          let c0 = sys_close(rd32(b, 17024)) in
          let c1 = c0 != 999999999 ? sys_close(rd32(b, 17028)) : 0 in
          c1 != 999999999 ? 0 : 0
        ) : (
          let wv = sys_write(rd32(b, 17028), b + 6000, 64) in
          let cw = wv != 999999999 ? sys_close(rd32(b, 17028)) : 0 in
          cw != 999999999 ? 1 : 0
        )
      )
    ) in
    p_ok == 0 ? (0 - 1) : (
      let za = wr64(b, 17000, b + 3072) + wr64(b, 17008, 0) + wr64(b, 17016, 0) in
      let pid = za != 999999999 ? sys_fork() : (0 - 1) in
      pid < 0 ? (0 - 1) : (
        pid == 0 ? (
          let sd = is_sc == 0 ? 0 : (
            let in0 = rd32(b, 17024) in
            let out0 = rd32(b, 17032) in
            let out1 = rd32(b, 17036) in
            let d0 = sys_dup2(in0, 0) in
            let d1 = d0 != 999999999 ? sys_dup2(out1, 1) : 0 in
            let c0 = (d1 != 999999999 && in0 > 1) ? sys_close(in0) : 0 in
            let c1 = (c0 != 999999999 && out0 > 1) ? sys_close(out0) : 0 in
            (c1 != 999999999 && out1 > 1) ? sys_close(out1) : 0
          ) in
          let ld = sd != 999999999 ? lit_devnull(b, 2048) : 0 in
          let dn = ld != 999999999 ? sys_openat(0 - 100, b + 2048, 1 + 524288, 0) : (0 - 1) in
          let dd = dn < 0 ? 0 : (
            let dx1 = is_sc == 0 ? sys_dup2(dn, 1) : 0 in
            let dx2 = dx1 != 999999999 ? sys_dup2(dn, 2) : 0 in
            (dx2 != 999999999 && dn > 2) ? sys_close(dn) : dx2
          ) in
          let ex = dd != 999999999 ? sys_execve(b + 3072, b + 17000, b + 17016) : (0 - 1) in
          sys_exit(ex != 999999999 ? 127 : 127)
        ) : (
          let got = is_sc == 0 ? 8 : (
            let c0 = sys_close(rd32(b, 17024)) in
            let c1 = c0 != 999999999 ? sys_close(rd32(b, 17036)) : 0 in
            let z0 = wr64(b, 17048, 1) + (c1 & 0) in
            let rd = z0 != 999999999 ? sys_read(rd32(b, 17032), b + 17048, 8) : 0 in
            let c2 = rd != 999999999 ? sys_close(rd32(b, 17032)) : 0 in
            c2 != 999999999 ? rd : 0
          ) in
          let wt = sys_wait4(pid, b + 17040, 0, 0) in
          wt < 0 ? (0 - 1) : (
            let st = rd32(b, 17040) in
            (st & 127) != 0 ? (0 - 1) : (
              let rc = (st >> 8) & 255 in
              rc != 0 ? rc : (
                (is_sc == 1 && (got != 8 || rd64(b, 17048) != 0)) ? 1 : 0
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close, pipe2, fork, dup2, execve, wait4, exit_group)
fn run_step(b:int, idx:int) -> int =
  let cnt = rd64(b, 2560) in
  idx >= cnt ? b : (
    let no = 4096 + idx * 64 in
    let rc = run_one_elf(b, no) in
    rc == 0 ? (let z = wr64(b, 2608, rd64(b, 2608) + 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 2616, rd64(b, 2616) + 1) in
      let lp = z != 999999999 ? lit_fail_p(b, 2048) : 0 in
      let w0 = lp != 999999999 ? sys_write(2, b + 2048, 5) : 0 in
      let nl = c_len(b, no, 63) in
      let w1 = w0 != 999999999 ? sys_write(2, b + no, nl) : 0 in
      let ln = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? b : b
    )
  );

effect(mmap, openat, read, write, close, getdents64, pipe2, fork, dup2, execve, wait4, exit_group, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  let b1 = ac >= 2 ? copy_argv_z(b, 1, 256, 400) : (let l = lit_dot(b, 256) in let z = wr64(b, 1808, 1) + (l & 0) in z != 999999999 ? b : b) in
  let rl0 = rd64(b1, 1808) in
  let b2 = rl0 == 0 ? (let l = lit_dot(b1, 256) in let z = wr64(b1, 1808, 1) + (l & 0) in z != 999999999 ? b1 : b1) : b1 in
  let rl = rd64(b2, 1808) in
  let ls = lit_rtsub(b2, 2048) in
  let rt_len = ls != 999999999 ? join_path(b2, 256, rl, 2048, 24, 512) : (0 - 1) in
  rt_len < 0 ? (
    let le = lit_err_path(b2, 2048) in
    let w = le != 999999999 ? sys_write(2, b2 + 2048, 51) : 0 in
    w != 999999999 ? 2 : 2
  ) : (
    let z0 = wr64(b2, 2568, rt_len) + wr64(b2, 2560, 0) + wr64(b2, 2600, 0) + wr64(b2, 2624, 0) in
    let dfd = z0 != 999999999 ? sys_openat(0 - 100, b2 + 512, 65536 + 131072 + 524288, 0) : (0 - 1) in
    dfd < 0 ? (
      let le = lit_err_dir(b2, 2048) in
      let w = le != 999999999 ? sys_write(2, b2 + 2048, 53) : 0 in
      w != 999999999 ? 2 : 2
    ) : (
      let z1 = wr64(b2, 2576, dfd) in
      let b3 = z1 != 999999999 ? iterate(gd_loop_step, 128, b2) : b2 in
      let cl = sys_close(dfd) in
      let ef = cl != 999999999 ? rd64(b3, 2624) : 2 in
      ef != 0 ? (
        let le = ef == 2 ? lit_err_gd(b3, 2048) : (ef == 3 ? lit_err_ovf(b3, 2048) : lit_err_nf(b3, 2048)) in
        let ln = ef == 2 ? 53 : (ef == 3 ? 52 : 61) in
        let w = le != 999999999 ? sys_write(2, b3 + 2048, ln) : 0 in
        w != 999999999 ? 2 : 2
      ) : (
        let cnt = rd64(b3, 2560) in
        cnt == 0 ? (
          let le = lit_err_none(b3, 2048) in
          let w = le != 999999999 ? sys_write(2, b3 + 2048, 51) : 0 in
          w != 999999999 ? 1 : 1
        ) : (
          let b4 = iterate(sort_outer_step, 64, b3) in
          let t0 = sys_clock_gettime(1, b4 + 17056) in
          let s0 = t0 != 999999999 ? rd64(b4, 17056) : 0 in
          let n0 = t0 != 999999999 ? rd64(b4, 17064) : 0 in
          let z2 = wr64(b4, 2608, 0) + wr64(b4, 2616, 0) in
          let b5 = z2 != 999999999 ? iterate(run_step, 64, b4) : b4 in
          let t1 = sys_clock_gettime(1, b5 + 17056) in
          let s1 = t1 != 999999999 ? rd64(b5, 17056) : 0 in
          let n1 = t1 != 999999999 ? rd64(b5, 17064) : 0 in
          let raw_ms = (s1 - s0) * 1000 + (n1 - n0) / 1000000 in
          let ms = raw_ms < 0 ? 0 : raw_ms in
          let pass = rd64(b5, 2608) in
          let fail = rd64(b5, 2616) in
          let lh = fail == 0 ? lit_pass_hdr(b5, 2048) : lit_fail_hdr(b5, 2048) in
          let w0 = lh != 999999999 ? sys_write(1, b5 + 2048, 35) : 0 in
          let u0 = w0 != 999999999 ? put_u64(1, b5, pass) : 0 in
          let l1 = u0 != 999999999 ? lit_slash(b5, 2048) : 0 in
          let w1 = l1 != 999999999 ? sys_write(1, b5 + 2048, 1) : 0 in
          let u1 = w1 != 999999999 ? put_u64(1, b5, cnt) : 0 in
          let l2 = u1 != 999999999 ? lit_s_fail(b5, 2048) : 0 in
          let w2 = l2 != 999999999 ? sys_write(1, b5 + 2048, 6) : 0 in
          let u2 = w2 != 999999999 ? put_u64(1, b5, fail) : 0 in
          let l3 = u2 != 999999999 ? lit_s_ms(b5, 2048) : 0 in
          let w3 = l3 != 999999999 ? sys_write(1, b5 + 2048, 12) : 0 in
          let u3 = w3 != 999999999 ? put_u64(1, b5, ms) : 0 in
          let l4 = u3 != 999999999 ? lit_tail(b5, 2048) : 0 in
          let w4 = l4 != 999999999 ? sys_write(1, b5 + 2048, 42) : 0 in
          w4 != 999999999 ? (fail == 0 ? 0 : 1) : 1
        )
      )
    )
  );
