          put_s(b, 344064, rd64(z1, 342160)) != 999999999 ? 0 : 1
        )
      )
    )
  );

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn evj_ensure_initialized(b:int, store_off:int) -> int =
  let l1 = evj_build_commits_dir(b, store_off, 335872) in
  let m1 = fx_evj_mkdirat(b + 335872 + (l1 & 0), 448) in
  let l2 = evj_build_checkpoints_dir(b, store_off + (m1 & 0), 337920) in
  let m2 = fx_evj_mkdirat(b + 337920 + (l2 & 0), 448) in
  let lt = evj_build_tmp_commit(b, store_off + (m2 & 0), 339968) in
  let lc = evj_build_commit_path(b, store_off + (lt & 0), 0, 337920) in
  evj_write_file_atomic(b, 339968 + (lc & 0), 337920, 327824, 295);

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn evj_cmd_mutate(b:int, argc:int, scan_rc:int) -> int =
  argc != 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 1 : (
      has_dotdot(b, 152576) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
        let rsz = read_file_nofollow(b, 152576, 409600, 32768) in
        rsz < 0 ? (
          let e = put_e(b, 163968, 41) + put_ecstr(b, 152576) + put_e(b, 164016, 2) in
          e != 999999999 ? 1 : 1
        ) : (
          validate_json_object(b, 409600, rsz) == 0 ? (
            put_e(b, 328240, 44) != 999999999 ? 1 : 1
          ) : (
            let init_rc = scan_rc == 0 ? evj_ensure_initialized(b, 150528) : 0 in
            init_rc < 0 ? (put_e(b, 328336, 54) != 999999999 ? 1 : 1) : (
              let next_rev = scan_rc == 0 ? 1 : (rd64(b, 342048) + 1) in
              let prev_h = scan_rc == 0 ? fnv1a_64(b, 327824, 295) : rd64(b, 342064) in
              let req_h = fnv1a_64(b, 409600, rsz) in
              let _r0 = evj_wr_reset(b, 344064) in
              let _r1 = _r0 != 999999999 ? evj_wr_bytes(b, 330096, 26) : 0 in
              let _r2 = _r1 != 999999999 ? evj_wr_cstr(b, 151552) : 0 in
              let _r3 = _r2 != 999999999 ? evj_wr_bytes(b, 330128, 12) : 0 in
              let _r4 = _r3 != 999999999 ? evj_wr_bytes(b, 409600, rsz) : 0 in
              let _r5 = _r4 != 999999999 ? evj_wr_bytes(b, 330144, 13) : 0 in
              let _r6 = _r5 != 999999999 ? evj_wr_hex64(b, prev_h) : 0 in
              let _r7 = _r6 != 999999999 ? evj_wr_bytes(b, 330160, 16) : 0 in
              let _r8 = _r7 != 999999999 ? evj_wr_hex64(b, req_h) : 0 in
              let _r9 = _r8 != 999999999 ? evj_wr_bytes(b, 330184, 13) : 0 in
              let _r10 = _r9 != 999999999 ? evj_wr_u64(b, next_rev) : 0 in
              let _r = _r10 != 999999999 ? evj_wr_bytes(b, 330200, 39) : 0 in
              let clen = rd64(b, 342024 + (_r & 0)) in
              let _tp = evj_build_tmp_commit(b, 150528 + (clen & 0), 339968) in
              let _dp = evj_build_commit_path(b, 150528 + (_tp & 0), next_rev, 337920) in
              let wrc = evj_write_file_atomic(b, 339968 + (_dp & 0), 337920, 344064, clen) in
              wrc < 0 ? (put_e(b, 328336, 54) != 999999999 ? 1 : 1) : (
                let new_h = fnv1a_64(b, 344064, clen) in
                let p = put_s(b, 330240, 56) +
                        put_cstr(b, 151552) +
                        put_s(b, 330304, 13) +
                        put_u64(b, next_rev) +
                        put_s(b, 330320, 35) +
                        put_hex64(b, new_h) +
                        put_s(b, 330360, 3) in
                (_r + p) != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn evj_cmd_retain(b:int, argc:int, scan_rc:int) -> int =
  let apply = argc == 5 ? (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 2 : (st_eq(b, 152576, 330584) == 1 ? 1 : 2)
  ) : (argc == 4 ? 0 : 2) in
  apply == 2 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let rev = scan_rc <= 0 ? 0 : rd64(b, 342048) in
    let cnt = scan_rc <= 0 ? 0 : scan_rc in
    let p = put_s(b, 330368, 53) +
            (apply == 1 ? put_s(b, 330424, 4) : put_s(b, 330432, 5)) +
            put_s(b, 330440, 12) + put_u64(b, rev) +
            put_s(b, 330456, 11) + put_u64(b, cnt) +
            put_s(b, 330472, 16) in
    p != 999999999 ? 0 : 1
  );

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_evolution_store(b:int, argc:int) -> int =
  let l3 = load_argv(b, 3, 151552, 1024) in
  l3 < 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    is_ev_known_op(b) == 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
      has_dotdot(b, 150528) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
        let scan_rc = evj_scan_store(b, 150528) in
        scan_rc == (0 - 1) ? (
          let e = put_e(b, 201840, 53) + put_ecstr(b, 150528) + put_e(b, 172368, 3) in
          e != 999999999 ? 1 : 1
        ) : (
          scan_rc == (0 - 2) ? (
            let e = put_e(b, 328120, 56) + put_ecstr(b, 150528) + put_e(b, 172368, 3) in
            e != 999999999 ? 1 : 1
          ) : (
            is_ev_query_op(b) == 1 ? (
              argc > 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)
            ) : (
              st_eq(b, 151552, 330496) == 1 ? evj_cmd_get(b, argc, scan_rc) : (
                st_eq(b, 151552, 330504) == 1 ? evj_cmd_retain(b, argc, scan_rc) : (
                  is_ev_mut_op(b) == 1 ? evj_cmd_mutate(b, argc, scan_rc) : (
                    (is_ev_req1_op(b) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
                      (st_eq(b, 151552, 202160) == 1 && argc != 6) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
                        let e = put_e(b, 173216, 85) + put_ecstr(b, 151552) + put_e(b, 172368, 3) in
                        e != 999999999 ? 1 : 1
                      )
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

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_evolution(b:int, argc:int) -> int =
  argc < 3 ? (put_s(b, 172376, 761) != 999999999 ? 0 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      st_eq(b, 150528, 163872) == 1 ? (put_s(b, 172376, 761) != 999999999 ? 0 : 1) : (
        st_eq(b, 150528, 163888) == 1 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
          (st_eq(b, 150528, 173800) == 1 || st_eq(b, 150528, 173816) == 1 || st_eq(b, 150528, 173824) == 1 || st_eq(b, 150528, 173840) == 1 || st_eq(b, 150528, 173864) == 1 || st_eq(b, 150528, 173888) == 1 || st_eq(b, 150528, 173904) == 1 || st_eq(b, 150528, 173920) == 1 || st_eq(b, 150528, 173936) == 1 || st_eq(b, 150528, 173960) == 1 || st_eq(b, 150528, 173984) == 1 || st_eq(b, 150528, 174008) == 1 || st_eq(b, 150528, 174024) == 1 || st_eq(b, 150528, 174040) == 1 || st_eq(b, 150528, 174056) == 1 || st_eq(b, 150528, 174072) == 1 || st_eq(b, 150528, 174088) == 1) ? (
            exec_pure_gs_elf(b, 173144, argc, 2, 173304, 70)
          ) : (
            argc >= 4 ? cmd_evolution_store(b, argc) : (
              put_e(b, 172376, 761) != 999999999 ? 1 : 1
            )
          )
        )
      )
    )
  );



effect(mmap, proc, fs_ro, fs_rw, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(786432) in
  b <= 0 ? fx_exit(127) : (
    let _ip0 = init_pool_0(b) in
    let _ip1 = init_pool_1(b) in
    let _is0 = init_stateful_all(b) in
    let _iev = init_evj_pool(b) in
    let _ip2 = init_pool_2(b) in
    let _ip3 = init_pool_3(b) in
    let _ip4 = init_pool_4(b) in
    let _ip5 = init_pool_5(b) in
    let _ip6 = init_pool_6(b) in
    let _ip7 = init_pool_7(b) in
    let _ip8 = init_pool_8(b) in
    let _ip9 = init_pool_9(b) in
    let _ip10 = init_pool_10(b) in
    let _ipe = init_ext_pool(b) in
    let _ipe2 = init_ext2_pool(b) in
    let argc = cli_argc() in
    let rc = (_ip0 + _ip1 + _ip2 + _ip3 + _ip4 + _ip5 + _ip6 + _ip7 + _ip8 + _ip9 + _ip10 + _ipe + _ipe2 + _is0 + _iev) != 999999999 ? cmd_evolution(b, argc) : 127 in
    fx_exit(rc)
  );

