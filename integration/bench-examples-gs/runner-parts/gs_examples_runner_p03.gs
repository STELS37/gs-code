fn lit_e_10(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 114)
  + buf_set_byte(b, off + 9, 97)
  + buf_set_byte(b, off + 10, 110)
  + buf_set_byte(b, off + 11, 115)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 114)
  + buf_set_byte(b, off + 15, 46)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 115);
effect(mmap)
fn lit_e_11(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 118)
  + buf_set_byte(b, off + 8, 105)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 119)
  + buf_set_byte(b, off + 11, 46)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 115);
effect(mmap)
fn lit_e_12(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 122)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 114)
  + buf_set_byte(b, off + 3, 111)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 99)
  + buf_set_byte(b, off + 6, 111)
  + buf_set_byte(b, off + 7, 112)
  + buf_set_byte(b, off + 8, 121)
  + buf_set_byte(b, off + 9, 45)
  + buf_set_byte(b, off + 10, 102)
  + buf_set_byte(b, off + 11, 114)
  + buf_set_byte(b, off + 12, 97)
  + buf_set_byte(b, off + 13, 109)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 45)
  + buf_set_byte(b, off + 16, 97)
  + buf_set_byte(b, off + 17, 98)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 47)
  + buf_set_byte(b, off + 20, 102)
  + buf_set_byte(b, off + 21, 114)
  + buf_set_byte(b, off + 22, 97)
  + buf_set_byte(b, off + 23, 109)
  + buf_set_byte(b, off + 24, 101)
  + buf_set_byte(b, off + 25, 95)
  + buf_set_byte(b, off + 26, 97)
  + buf_set_byte(b, off + 27, 98)
  + buf_set_byte(b, off + 28, 105)
  + buf_set_byte(b, off + 29, 95)
  + buf_set_byte(b, off + 30, 101)
  + buf_set_byte(b, off + 31, 120)
  + buf_set_byte(b, off + 32, 97)
  + buf_set_byte(b, off + 33, 109)
  + buf_set_byte(b, off + 34, 112)
  + buf_set_byte(b, off + 35, 108)
  + buf_set_byte(b, off + 36, 101)
  + buf_set_byte(b, off + 37, 46)
  + buf_set_byte(b, off + 38, 103)
  + buf_set_byte(b, off + 39, 115);

effect(mmap, write)
fn do_list(b:int) -> int =
  let l = lit_list_body(b, 2048) in
  let w = l != 999999999 ? sys_write(1, b + 2048, 571) : 0 in
  w != 999999999 ? 0 : 0;

effect(mmap, write)
fn do_wallet_observe(b:int) -> int =
  let l1 = lit_wobs_h(b, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 107) : 0 in
  let u1 = w1 != 999999999 ? put_u64(1, b, 70) : 0 in
  let l2 = u1 != 999999999 ? lit_wobs_m(b, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b + 2048, 266) : 0 in
  let u2 = w2 != 999999999 ? put_u64(1, b, 70) : 0 in
  let l3 = u2 != 999999999 ? lit_wobs_t(b, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b + 2048, 6) : 0 in
  w3 != 999999999 ? 0 : 0;

effect(mmap, write)
fn do_contract(b:int, is_preview:int) -> int =
  let b1 = copy_argv_z(b, 2, 512, 63) in
  let b2 = copy_argv_z(b1, 3, 1024, 63) in
  let l1 = c_len(b2, 512, 63) in
  let l2 = c_len(b2, 1024, 63) in
  (parse_i64_buf(b2, 512, l1, 4720) == 0 || parse_i64_buf(b2, 1024, l2, 4728) == 0) ? (
    let le = lit_err_int(b2, 2048) in let w = le != 999999999 ? sys_write(2, b2 + 2048, 16) : 0 in w != 999999999 ? 3 : 3
  ) : (
    let bal = rd64(b2, 4720) in
    let amt = rd64(b2, 4728) in
    (amt < 0 || amt > bal) ? (
      let lt = lit_c_throw(b2, 2048) in let w = lt != 999999999 ? sys_write(1, b2 + 2048, 65) : 0 in w != 999999999 ? 0 : 0
    ) : (
      let res = bal - amt in
      is_preview == 1 ? (
        let lh = lit_c_ret_s(b2, 2048) in let w0 = lh != 999999999 ? sys_write(1, b2 + 2048, 26) : 0 in
        let u0 = w0 != 999999999 ? put_u64(1, b2, res) : 0 in
        let lt = u0 != 999999999 ? lit_c_end_s(b2, 2048) : 0 in let w1 = lt != 999999999 ? sys_write(1, b2 + 2048, 3) : 0 in
        w1 != 999999999 ? 0 : 0
      ) : (
        let lh = lit_c_ret_n(b2, 2048) in let w0 = lh != 999999999 ? sys_write(1, b2 + 2048, 25) : 0 in
        let u0 = w0 != 999999999 ? put_u64(1, b2, res) : 0 in
        let lt = u0 != 999999999 ? lit_c_end_n(b2, 2048) : 0 in let w1 = lt != 999999999 ? sys_write(1, b2 + 2048, 2) : 0 in
        w1 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, read, close, write)
fn man_one_0(b:int, dlen:int) -> int =
  let l = lit_m_0(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_1(b:int, dlen:int) -> int =
  let l = lit_m_1(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_2(b:int, dlen:int) -> int =
  let l = lit_m_2(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 33) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_3(b:int, dlen:int) -> int =
  let l = lit_m_3(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 26) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_4(b:int, dlen:int) -> int =
  let l = lit_m_4(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 19) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_5(b:int, dlen:int) -> int =
  let l = lit_m_5(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_6(b:int, dlen:int) -> int =
  let l = lit_m_6(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 21) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, read, close, write)
fn do_verify_manifests(b:int, has_arg:int) -> int =
  let b1 = has_arg == 1 ? copy_argv_z(b, 2, 512, 400) : (let l = lit_def_ex(b, 512) in l != 999999999 ? b : b) in
  let dlen = c_len(b1, 512, 400) in
  let z = wr64(b1, 4608, 0 - 3750763034362895579) + wr64(b1, 4616, 0) in
  let rc = z != 999999999 ? ((let r0 = man_one_0(b, dlen) in r0 != 0 ? r0 : (let r1 = man_one_1(b, dlen) in r1 != 0 ? r1 : (let r2 = man_one_2(b, dlen) in r2 != 0 ? r2 : (let r3 = man_one_3(b, dlen) in r3 != 0 ? r3 : (let r4 = man_one_4(b, dlen) in r4 != 0 ? r4 : (let r5 = man_one_5(b, dlen) in r5 != 0 ? r5 : (let r6 = man_one_6(b, dlen) in r6 != 0 ? r6 : 0)))))))) : 3 in
  rc != 0 ? rc : (
    let l1 = lit_man_h(b1, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b1 + 2048, 36) : 0 in
    let u1 = w1 != 999999999 ? put_u64(1, b1, rd64(b1, 4616)) : 0 in
    let l2 = u1 != 999999999 ? lit_fnv_k(b1, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b1 + 2048, 9) : 0 in
    let u2 = w2 != 999999999 ? put_hex64(1, b1, rd64(b1, 4608)) : 0 in
    let l3 = u2 != 999999999 ? lit_nf_t(b1, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b1 + 2048, 17) : 0 in
    w3 != 999999999 ? 0 : 0
  );

effect(mmap, openat, read, close, write)
fn allj_one_0(b:int, dlen:int) -> int =
  let l = lit_j_0(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 28) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_0(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_0(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_1(b:int, dlen:int) -> int =
  let l = lit_j_1(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 21) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_1(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 21) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_1(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 21) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_2(b:int, dlen:int) -> int =
  let l = lit_j_2(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_2(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_2(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_3(b:int, dlen:int) -> int =
  let l = lit_j_3(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 33) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_3(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 33) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_3(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 33) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_4(b:int, dlen:int) -> int =
  let l = lit_j_4(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 34) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_4(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 34) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_4(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 34) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_5(b:int, dlen:int) -> int =
  let l = lit_j_5(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_5(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_5(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_6(b:int, dlen:int) -> int =
  let l = lit_j_6(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 30) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_6(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_6(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_7(b:int, dlen:int) -> int =
  let l = lit_j_7(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 29) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_7(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_7(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_8(b:int, dlen:int) -> int =
  let l = lit_j_8(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_8(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_8(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_9(b:int, dlen:int) -> int =
  let l = lit_j_9(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 29) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_9(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_9(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_10(b:int, dlen:int) -> int =
  let l = lit_j_10(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 30) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_10(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_10(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_11(b:int, dlen:int) -> int =
  let l = lit_j_11(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_11(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_11(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_12(b:int, dlen:int) -> int =
  let l = lit_j_12(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_12(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_12(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_13(b:int, dlen:int) -> int =
  let l = lit_j_13(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 28) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_13(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_13(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_14(b:int, dlen:int) -> int =
  let l = lit_j_14(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_14(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_14(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_15(b:int, dlen:int) -> int =
  let l = lit_j_15(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 30) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_15(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_15(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_16(b:int, dlen:int) -> int =
  let l = lit_j_16(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 36) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_16(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 36) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_16(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 36) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_17(b:int, dlen:int) -> int =
  let l = lit_j_17(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 26) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_17(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 26) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_17(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 26) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_18(b:int, dlen:int) -> int =
  let l = lit_j_18(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 29) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_18(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_18(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_19(b:int, dlen:int) -> int =
  let l = lit_j_19(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 19) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_19(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 19) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_19(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 19) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_20(b:int, dlen:int) -> int =
  let l = lit_j_20(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_20(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_20(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_21(b:int, dlen:int) -> int =
  let l = lit_j_21(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 20) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_21(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_21(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_0(b:int, dlen:int) -> int =
  let l = lit_e_0(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 38) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_0(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 38) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_0(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 38) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_1(b:int, dlen:int) -> int =
  let l = lit_e_1(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 20) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_1(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_1(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_2(b:int, dlen:int) -> int =
  let l = lit_e_2(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 27) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_2(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 27) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_2(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 27) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_3(b:int, dlen:int) -> int =
  let l = lit_e_3(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 28) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_3(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_3(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_4(b:int, dlen:int) -> int =
  let l = lit_e_4(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 22) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_4(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 22) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_4(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 22) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_5(b:int, dlen:int) -> int =
  let l = lit_e_5(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_5(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_5(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_6(b:int, dlen:int) -> int =
  let l = lit_e_6(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 23) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_6(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 23) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_6(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 23) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_7(b:int, dlen:int) -> int =
  let l = lit_e_7(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 25) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_7(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 25) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_7(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 25) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
