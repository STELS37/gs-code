// gs_examples_runner entry — split into <60KB modules
// Compile: --dep gs_examples_runner_p0.gs --dep gs_examples_runner_p1.gs --dep gs_examples_runner_p2.gs

effect(mmap, openat, read, close, write)
fn allj_one_21(b:int, dlen:int) -> int =
  let l = lit_j_21(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 20) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 14) + (le & 0) in
      let lr = lit_j_21(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 20) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 17) + (le & 0) in
        let lr = lit_j_21(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 20) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_0(b:int, dlen:int) -> int =
  let l = lit_e_0(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 38) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_0(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 38) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_0(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 38) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_1(b:int, dlen:int) -> int =
  let l = lit_e_1(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 20) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_1(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 20) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_1(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 20) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_2(b:int, dlen:int) -> int =
  let l = lit_e_2(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 27) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_2(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 27) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_2(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 27) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_3(b:int, dlen:int) -> int =
  let l = lit_e_3(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 28) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_3(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 28) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_3(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 28) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_4(b:int, dlen:int) -> int =
  let l = lit_e_4(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 22) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_4(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 22) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_4(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 22) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_5(b:int, dlen:int) -> int =
  let l = lit_e_5(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 18) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_5(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 18) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_5(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 18) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_6(b:int, dlen:int) -> int =
  let l = lit_e_6(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 23) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_6(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 23) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_6(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 23) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_7(b:int, dlen:int) -> int =
  let l = lit_e_7(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 25) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_7(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 25) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_7(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 25) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_8(b:int, dlen:int) -> int =
  let l = lit_e_8(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 27) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_8(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 27) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_8(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 27) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_9(b:int, dlen:int) -> int =
  let l = lit_e_9(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 16) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_9(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 16) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_9(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 16) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_10(b:int, dlen:int) -> int =
  let l = lit_e_10(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 18) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_10(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 18) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_10(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 18) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_11(b:int, dlen:int) -> int =
  let l = lit_e_11(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 14) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_11(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 14) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_11(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 14) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_12(b:int, dlen:int) -> int =
  let l = lit_e_12(b, 2048) in
  let okj = join_path(b, 3072, 1024, 512, dlen, 2048, 40) + (l & 0) in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = sys_write(2, b + 2048, 9) + (le & 0) in 3 + (w & 0)) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
      let lr = lit_e_12(b, 2048) + (w0 & 0) in
      let w1 = sys_write(2, b + 2048, 40) + (lr & 0) in
      let ln1 = lit_nl(b, 2048) + (w1 & 0) in
      let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
      3 + (w2 & 0)
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = sys_write(2, b + 2048, 15) + (le & 0) in
        let lr = lit_e_12(b, 2048) + (w0 & 0) in
        let w1 = sys_write(2, b + 2048, 40) + (lr & 0) in
        let ln1 = lit_nl(b, 2048) + (w1 & 0) in
        let w2 = sys_write(2, b + 2048, 1) + (ln1 & 0) in
        3 + (w2 & 0)
      ) : (
        let cl = sys_close(fd) in
        let z = wr64(b, 4632, rd64(b, 4632) + 1) + (cl & 0) in
        0 + (z & 0)
      )
    )
  );

effect(mmap, openat, read, close, write)
fn do_verify_all_examples(b:int, has_arg:int) -> int =
  let b1 = has_arg == 1 ? copy_argv_z(b, 2, 512, 400) : (let l = lit_def_ex(b, 512) in b + (l & 0)) in
  let dlen = c_len(b1, 512, 400) in
  let z = wr64(b1, 4608, 0 - 3750763034362895579) + wr64(b1, 4616, 0) + wr64(b1, 4624, 0) + wr64(b1, 4632, 0) in
  let rc1 = z != 999999999 ? ((let r0 = allj_one_0(b, dlen) in r0 != 0 ? r0 : (let r1 = allj_one_1(b, dlen) in r1 != 0 ? r1 : (let r2 = allj_one_2(b, dlen) in r2 != 0 ? r2 : (let r3 = allj_one_3(b, dlen) in r3 != 0 ? r3 : (let r4 = allj_one_4(b, dlen) in r4 != 0 ? r4 : (let r5 = allj_one_5(b, dlen) in r5 != 0 ? r5 : (let r6 = allj_one_6(b, dlen) in r6 != 0 ? r6 : (let r7 = allj_one_7(b, dlen) in r7 != 0 ? r7 : (let r8 = allj_one_8(b, dlen) in r8 != 0 ? r8 : (let r9 = allj_one_9(b, dlen) in r9 != 0 ? r9 : (let r10 = allj_one_10(b, dlen) in r10 != 0 ? r10 : (let r11 = allj_one_11(b, dlen) in r11 != 0 ? r11 : (let r12 = allj_one_12(b, dlen) in r12 != 0 ? r12 : (let r13 = allj_one_13(b, dlen) in r13 != 0 ? r13 : (let r14 = allj_one_14(b, dlen) in r14 != 0 ? r14 : (let r15 = allj_one_15(b, dlen) in r15 != 0 ? r15 : (let r16 = allj_one_16(b, dlen) in r16 != 0 ? r16 : (let r17 = allj_one_17(b, dlen) in r17 != 0 ? r17 : (let r18 = allj_one_18(b, dlen) in r18 != 0 ? r18 : (let r19 = allj_one_19(b, dlen) in r19 != 0 ? r19 : (let r20 = allj_one_20(b, dlen) in r20 != 0 ? r20 : (let r21 = allj_one_21(b, dlen) in r21 != 0 ? r21 : 0))))))))))))))))))))))) : 3 in
  rc1 != 0 ? rc1 : (
    let rc2 = ((let r0 = ent_one_0(b, dlen) in r0 != 0 ? r0 : (let r1 = ent_one_1(b, dlen) in r1 != 0 ? r1 : (let r2 = ent_one_2(b, dlen) in r2 != 0 ? r2 : (let r3 = ent_one_3(b, dlen) in r3 != 0 ? r3 : (let r4 = ent_one_4(b, dlen) in r4 != 0 ? r4 : (let r5 = ent_one_5(b, dlen) in r5 != 0 ? r5 : (let r6 = ent_one_6(b, dlen) in r6 != 0 ? r6 : (let r7 = ent_one_7(b, dlen) in r7 != 0 ? r7 : (let r8 = ent_one_8(b, dlen) in r8 != 0 ? r8 : (let r9 = ent_one_9(b, dlen) in r9 != 0 ? r9 : (let r10 = ent_one_10(b, dlen) in r10 != 0 ? r10 : (let r11 = ent_one_11(b, dlen) in r11 != 0 ? r11 : (let r12 = ent_one_12(b, dlen) in r12 != 0 ? r12 : 0)))))))))))))) in
    rc2 != 0 ? rc2 : (
      let l1 = lit_all_h(b1, 2048) in let w1 = sys_write(1, b1 + 2048, 21) + (l1 & 0) in
      let u1 = put_u64(1, b1, rd64(b1, 4624)) + (w1 & 0) in
      let l2 = lit_all_e(b1, 2048) + (u1 & 0) in let w2 = sys_write(1, b1 + 2048, 9) + (l2 & 0) in
      let u2 = put_u64(1, b1, rd64(b1, 4632)) + (w2 & 0) in
      let l3 = lit_all_b(b1, 2048) + (u2 & 0) in let w3 = sys_write(1, b1 + 2048, 7) + (l3 & 0) in
      let u3 = put_u64(1, b1, rd64(b1, 4616)) + (w3 & 0) in
      let l4 = lit_fnv_k(b1, 2048) + (u3 & 0) in let w4 = sys_write(1, b1 + 2048, 9) + (l4 & 0) in
      let u4 = put_hex64(1, b1, rd64(b1, 4608)) + (w4 & 0) in
      let l5 = lit_nf_t(b1, 2048) + (u4 & 0) in let w5 = sys_write(1, b1 + 2048, 17) + (l5 & 0) in
      0 + (w5 & 0)
    )
  );

effect(mmap, openat, read, close, write)
fn do_verify_file(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 512, 400) in
  let pl = c_len(b1, 512, 400) in
  let sz = read_file_nf(b1, 512, pl, 8192, 65536) in
  sz < 0 ? (let le = lit_err_ofil(b1, 2048) in let w = sys_write(2, b1 + 2048, 14) + (le & 0) in 3 + (w & 0)) : (
    validate_json(b1, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b1, 2048) in let w = sys_write(2, b1 + 2048, 17) + (le & 0) in 3 + (w & 0)) : (
      let h = fnv1a_64(b1, 8192, sz) in
      let l1 = lit_fil_h(b1, 2048) in let w1 = sys_write(1, b1 + 2048, 19) + (l1 & 0) in
      let u1 = put_u64(1, b1, sz) + (w1 & 0) in
      let l2 = lit_fnv_k(b1, 2048) + (u1 & 0) in let w2 = sys_write(1, b1 + 2048, 9) + (l2 & 0) in
      let u2 = put_hex64(1, b1, h) + (w2 & 0) in
      let l3 = lit_nf_t(b1, 2048) + (u2 & 0) in let w3 = sys_write(1, b1 + 2048, 17) + (l3 & 0) in
      0 + (w3 & 0)
    )
  );

effect(mmap)
fn bench_step(b:int, i:int) -> int =
  let amt = i & 127 in
  let res = amt <= 1000 ? (1000 - amt) : (0 - 1) in
  let acc = (rd64(b, 4736) ^ res) * 1099511628211 in
  let z = wr64(b, 4736, acc) in
  b + (z & 0);

effect(mmap, write, clock_gettime)
fn do_bench(b:int, has_arg:int) -> int =
  let ok = has_arg == 0 ? wr64(b, 4720, 100000) : (
    let b1 = copy_argv_z(b, 2, 512, 63) in
    let nl = c_len(b1, 512, 63) in
    parse_i64_buf(b1, 512, nl, 4720)
  ) in
  let iters = ok == 1 ? rd64(b, 4720) : 0 in
  (ok != 1 || iters <= 0 || iters > 10000000) ? (
    let le = lit_err_bi(b, 2048) in let w = sys_write(2, b + 2048, 16) + (le & 0) in 3 + (w & 0)
  ) : (
    let t0 = sys_clock_gettime(1, b + 4752) in
    let z = wr64(b, 4736, 0 - 3750763034362895579) + (t0 & 0) in
    let b1 = iterate(bench_step, iters, b) + (z & 0) in
    let t1 = sys_clock_gettime(1, b1 + 4768) in
    let ns_raw = ((rd64(b1, 4768) - rd64(b1, 4752)) * 1000000000 + (rd64(b1, 4776) - rd64(b1, 4760))) + (t1 & 0) in
    let ns = ns_raw < 0 ? 0 : ns_raw in
    let l1 = lit_bn_h(b1, 2048) in let w1 = sys_write(1, b1 + 2048, 15) + (l1 & 0) in
    let u1 = put_u64(1, b1, iters) + (w1 & 0) in
    let l2 = lit_bn_n(b1, 2048) + (u1 & 0) in let w2 = sys_write(1, b1 + 2048, 4) + (l2 & 0) in
    let u2 = put_u64(1, b1, ns) + (w2 & 0) in
    let l3 = lit_bn_c(b1, 2048) + (u2 & 0) in let w3 = sys_write(1, b1 + 2048, 10) + (l3 & 0) in
    let u3 = put_hex64(1, b1, rd64(b1, 4736)) + (w3 & 0) in
    let ln = lit_nl(b1, 2048) + (u3 & 0) in let wn = sys_write(1, b1 + 2048, 1) + (ln & 0) in
    0 + (wn & 0)
  );

effect(mmap, write)
fn do_selftest(b:int) -> int =
  let l1 = lit_st_ok_j(b, 8192) in
  let ok1 = validate_json(b, 8192, 19, 1) + (l1 & 0) in
  let l2 = lit_st_bad_j(b, 8192) in
  let ok2 = l2 != 999999999 ? validate_json(b, 8192, 10, 1) : 1 in
  let l3 = lit_st_ok_a(b, 8192) in
  let ok3 = validate_json(b, 8192, 13, 0) + (l3 & 0) in
  let l4 = lit_st_bad_a(b, 8192) in
  let ok4 = l4 != 999999999 ? validate_json(b, 8192, 5, 0) : 1 in
  let l5 = lit_st_dd(b, 8192) in
  let ok5 = has_dotdot(b, 8192, 9) + (l5 & 0) in
  let l6 = lit_st_nodd(b, 8192) in
  let ok6 = l6 != 999999999 ? has_dotdot(b, 8192, 28) : 1 in
  (ok1 == 1 && ok2 == 0 && ok3 == 1 && ok4 == 0 && ok5 == 1 && ok6 == 0) ? (
    let l = lit_st_ok(b, 2048) in let w = sys_write(1, b + 2048, 33) + (l & 0) in 0 + (w & 0)
  ) : 1;

effect(mmap)
fn cmd_eq(b:int, cmd_len:int, lit_len:int) -> int =
  (cmd_len == lit_len && cmp_buf_eq(b, 256, 2048, lit_len) == 1) ? 1 : 0;

effect(mmap, openat, read, close, write, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? (let l = lit_usage(b, 2048) in let w = sys_write(2, b + 2048, 194) + (l & 0) in 2 + (w & 0)) : (
    let b1 = copy_argv_z(b, 1, 256, 127) in
    let cl = c_len(b1, 256, 127) in
    let is_l1 = (let l = lit_c_list(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 6) : 0) in
    let is_l2 = (let l = lit_c_help(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 4) : 0) in
    let is_l3 = (let l = lit_c_help2(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 6) : 0) in
    (is_l1 == 1 || is_l2 == 1 || is_l3 == 1) ? do_list(b1) : (
      (let l = lit_c_selftest(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 10) : 0) == 1 ? do_selftest(b1) : (
        (let l = lit_c_wobs(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 14) : 0) == 1 ? do_wallet_observe(b1) : (
          (let l = lit_c_cdeb(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 14) : 0) == 1 ? (
            ac != 4 ? (let le = lit_err_args(b1, 2048) in let w = sys_write(2, b1 + 2048, 9) + (le & 0) in 2 + (w & 0)) : do_contract(b1, 0)
          ) : (
            (let l = lit_c_cpre(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 16) : 0) == 1 ? (
              ac != 4 ? (let le = lit_err_args(b1, 2048) in let w = sys_write(2, b1 + 2048, 9) + (le & 0) in 2 + (w & 0)) : do_contract(b1, 1)
            ) : (
              (let l = lit_c_vman(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 16) : 0) == 1 ? do_verify_manifests(b1, ac >= 3 ? 1 : 0) : (
                (let l = lit_c_vall(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 19) : 0) == 1 ? do_verify_all_examples(b1, ac >= 3 ? 1 : 0) : (
                  (let l = lit_c_vfil(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 11) : 0) == 1 ? (
                    ac != 3 ? (let le = lit_err_args(b1, 2048) in let w = sys_write(2, b1 + 2048, 9) + (le & 0) in 2 + (w & 0)) : do_verify_file(b1)
                  ) : (
                    (let l = lit_c_bench(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 5) : 0) == 1 ? do_bench(b1, ac >= 3 ? 1 : 0) : (
                      let le = lit_err_unk(b1, 2048) in let w = sys_write(2, b1 + 2048, 16) + (le & 0) in 3 + (w & 0)
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
