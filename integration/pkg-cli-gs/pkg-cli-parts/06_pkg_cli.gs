fn rvc_copy64(b:int, dst:int, src:int) -> int =
  let z0 = wr64(b, 770568, dst) in
  let z1 = wr64(z0, 770560, src) in
  iterate(step_rvc_copy64, 64, z1);

effect(mmap)
fn step_rvc_skip_ws(b:int, i:int) -> int =
  rd64(b, 770600) != 0 ? b : (
    let pos = rd64(b, 770584) in
    let lim = rd64(b, 770592) in
    pos >= lim ? wr64(b, 770600, 1) : (
      let c = buf_byte(b, pos) in
      (c == 32 || c == 9 || c == 10 || c == 13) ? wr64(b, 770584, pos + 1) : wr64(b, 770600, 1)
    )
  );

effect(mmap)
fn rvc_skip_ws(b:int, pos:int, lim:int) -> int =
  let z0 = wr64(b, 770584, pos) in
  let z1 = wr64(z0, 770592, lim) in
  let z2 = wr64(z1, 770600, 0) in
  let z3 = iterate(step_rvc_skip_ws, 64, z2) in
  rd64(z3, 770584);

effect(mmap)
fn step_rvc_extract_hex64(b:int, i:int) -> int =
  rd64(b, 770640) != 0 ? b : (
    let pos = rd64(b, 770648) in
    let lim = rd64(b, 770608) in
    let lo = rd64(b, 770616) in
    let ll = rd64(b, 770624) in
    let dst = rd64(b, 770632) in
    (pos + ll + 68 > lim) ? b : (
      gso_eq(b, pos, lo, ll) == 1 ? (
        let p1 = rvc_skip_ws(b, pos + ll, lim) in
        (p1 < lim && buf_byte(b, p1) == 58) ? (
          let p2 = rvc_skip_ws(b, p1 + 1, lim) in
          (p2 + 66 <= lim && buf_byte(b, p2) == 34 && buf_byte(b, p2 + 65) == 34 && rvc_check_hex64(b, p2 + 1) == 1) ? (
            let zc = rvc_copy64(b, dst, p2 + 1) in
            wr64(zc, 770640, 1)
          ) : wr64(b, 770648, pos + 1)
        ) : wr64(b, 770648, pos + 1)
      ) : wr64(b, 770648, pos + 1)
    )
  );

// Scan [start_pos, req_len) for key literal (lit_off, lit_len) followed by ws ':' ws '"' <64 lowercase hex> '"'
// Writes extracted 64 hex bytes to dst_off and returns 1 on success, else 0.
effect(mmap)
fn rvc_extract_hex64_key(b:int, req_len:int, lit_off:int, lit_len:int, dst_off:int, start_pos:int) -> int =
  let z0 = wr64(b, 770608, req_len) in
  let z1 = wr64(z0, 770616, lit_off) in
  let z2 = wr64(z1, 770624, lit_len) in
  let z3 = wr64(z2, 770632, dst_off) in
  let z4 = wr64(z3, 770640, 0) in
  let z5 = wr64(z4, 770648, start_pos) in
  let z6 = iterate(step_rvc_extract_hex64, 8192, z5) in
  rd64(z6, 770640);

effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
fn rvc_persist_buf_atomic(b:int, jlen:int) -> int =
  (has_dotdot(b, 757504) != 0 || has_dotdot(b, 758528) != 0 || has_dotdot(b, 759808) != 0) ? 0 : (
    let mk = fx_evj_mkdirat(b + 757504, 448) in
    (mk != 0 && mk != (0 - 17)) ? 0 : (
      let dfd = fx_open_dir(b + 757504) in
      dfd < 0 ? 0 : (
        let fd = fx_evj_open_rw(b + 758528, 131265, 384) in
        fd < 0 ? (
          let _cd = fx_close(dfd) in _cd != 999999999 ? 0 : 0
        ) : (
          let wok = prp_write_all(b, fd, 720896, jlen) in
          let fsy = wok == 1 ? fx_evj_fsync(fd) : (0 - 1) in
          let cl = fx_close(fd) in
          (wok != 1 || fsy != 0 || cl == 999999999) ? (
            let _ul = fx_evj_unlinkat(b + 758528) in
            let _cd = fx_close(dfd) in
            (_ul + _cd) != 999999999 ? 0 : 0
          ) : (
            let rn = fx_evj_rename(b + 758528, b + 759808) in
            let _cd = fx_close(dfd) in
            let dfd2 = rn >= 0 ? fx_open_dir(b + 757504) : (0 - 1) in
            let dfsy = dfd2 >= 0 ? fx_evj_fsync(dfd2) : (0 - 1) in
            let _cd2 = dfd2 >= 0 ? fx_close(dfd2) : 0 in
            rn < 0 ? (
              let _ul = fx_evj_unlinkat(b + 758528) in
              (_ul + _cd) != 999999999 ? 0 : 0
            ) : (
              ((dfsy >= 0 || dfsy == (0 - 22)) && (_cd + _cd2) != 999999999) ? 1 : 0
            )
          )
        )
      )
    )
  );

effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
fn rvc_persist_review(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_build_paths(b, 429568, 8, 429584, 9, 429600, 14) in
  let j0 = gso_wr_reset(z0) in
  let j1 = gso_wr_bytes(j0, 429664, 33) in
  let j2 = gso_wr_bytes(j1, 757376, 64) in
  let j3 = gso_wr_bytes(j2, 429704, 18) in
  let j4 = gso_wr_bytes(j3, 757440, 64) in
  let j5 = gso_wr_bytes(j4, 429728, 13) in
  let j6 = gso_wr_u64(j5, head_rev) in
  let j7 = gso_wr_bytes(j6, 429744, 22) in
  let j8 = gso_wr_u64(j7, head_rev) in
  let j9 = gso_wr_bytes(j8, 428096, 23) in
  let ja = gso_wr_bytes(j9, 515600, 64) in
  let jb = gso_wr_bytes(ja, 428120, 22) in
  let jc = gso_wr_bytes(jb, 515680, 64) in
  let jd = gso_wr_bytes(jc, 428144, 19) in
  let je = gso_wr_bytes(jd, 515760, 64) in
  let jf = gso_wr_byte(je, 34) in
  let jg = gso_wr_bytes(jf, 429208, 12) in
  let jh = req_len <= 16384 ? gso_wr_bytes(jg, 0, req_len) : jg in
  let ji = gso_wr_bytes(jh, 429224, 2) in
  rvc_persist_buf_atomic(ji, rd64(ji, 515288));

effect(mmap, write)
fn rvc_emit_reviewed(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429768, 42) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z8q = gso_wr_byte(z8, 34) in
  let z9 = gso_wr_bytes(z8q, 429816, 34) in
  let za = gso_wr_bytes(z9, 757440, 64) in
  let zb = gso_wr_bytes(za, 429856, 14) in
  let zc = gso_wr_bytes(zb, 757376, 64) in
  let zd = gso_wr_bytes(zc, 429872, 3) in
  put_s(zd, 720896, rd64(zd, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn wrk_cmd_review_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    put_e(b, 430336, 49) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      put_e(b, 430280, 50) != 999999999 ? 1 : 1
    ) : (
      let h = rvc_compute_ids(b, req_len, head_rev) in
      rvc_persist_review(h, req_len, head_rev) != 1 ? (
        put_e(h, 430072, 46) != 999999999 ? 1 : 1
      ) : (
        let o = rvc_emit_reviewed(h, head_rev) in
        o != 999999999 ? 0 : 1
      )
    )
  );

effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
fn rvc_persist_receipt(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_build_paths(b, 429616, 9, 429632, 10, 429648, 15) in
  let j0 = gso_wr_reset(z0) in
  let j1 = gso_wr_bytes(j0, 429880, 33) in
  let j2 = gso_wr_bytes(j1, 757376, 64) in
  let j3 = gso_wr_bytes(j2, 429704, 18) in
  let j4 = gso_wr_bytes(j3, 757440, 64) in
  let j5 = gso_wr_bytes(j4, 429728, 13) in
  let j6 = gso_wr_u64(j5, head_rev) in
  let j7 = gso_wr_bytes(j6, 429744, 22) in
  let j8 = gso_wr_u64(j7, head_rev) in
  let j9 = gso_wr_bytes(j8, 428096, 23) in
  let ja = gso_wr_bytes(j9, 515600, 64) in
  let jb = gso_wr_bytes(ja, 428120, 22) in
  let jc = gso_wr_bytes(jb, 515680, 64) in
  let jd = gso_wr_bytes(jc, 428144, 19) in
  let je = gso_wr_bytes(jd, 515760, 64) in
  let jf = gso_wr_byte(je, 34) in
  let jg = gso_wr_bytes(jf, 429208, 12) in
  let jh = req_len <= 16384 ? gso_wr_bytes(jg, 0, req_len) : jg in
  let ji = gso_wr_bytes(jh, 429224, 2) in
  rvc_persist_buf_atomic(ji, rd64(ji, 515288));

effect(mmap, write)
fn rvc_emit_accepted(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429920, 32) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 429952, 17) in
  let z4 = gso_wr_bytes(z3, 757440, 64) in
  let z5 = gso_wr_bytes(z4, 429976, 27) in
  let z6 = gso_wr_bytes(z5, 757376, 64) in
  let z7 = gso_wr_bytes(z6, 430008, 25) in
  put_s(z7, 720896, rd64(z7, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn wrk_cmd_compose_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    put_e(b, 430336, 49) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      put_e(b, 430280, 50) != 999999999 ? 1 : 1
    ) : (
      rvc_extract_hex64_key(b, req_len, 430040, 10, 757376, 0) != 1 ? (
        put_e(b, 430120, 46) != 999999999 ? 1 : 1
      ) : (
        let z0 = rvc_build_review_path(b) in
        has_dotdot(z0, 761088) != 0 ? (
          put_e(z0, 430168, 52) != 999999999 ? 1 : 1
        ) : (
          let rsz = read_file_nofollow(z0, 761088, 762368, 8192) in
          (rsz <= 0 || validate_json_object(z0, 762368, rsz) == 0) ? (
            put_e(z0, 430168, 52) != 999999999 ? 1 : 1
          ) : (
            rvc_extract_hex64_key(z0, 762368 + rsz, 430056, 14, 757440, 762368) != 1 ? (
              put_e(z0, 430168, 52) != 999999999 ? 1 : 1
            ) : (
              rvc_persist_receipt(z0, req_len, head_rev) != 1 ? (
                put_e(z0, 430224, 55) != 999999999 ? 1 : 1
              ) : (
                let o = rvc_emit_accepted(z0, head_rev) in
                o != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn wrk_cmd_anchor(b:int, argc:int) -> int =
  argc != 3 ? (put_e(b, 172080, 67) != 999999999 ? 1 : 1) : (
    let sr = wrk_resolve_store(b) in
    sr != 1 ? wrk_emit_store_err(b, sr) : (
      let head_rev = gso_load_live_anchor(b) in
      head_rev == (0 - 1) ? (put_e(b, 428608, 44) != 999999999 ? 1 : 1) : (
        head_rev < 0 ? (put_e(b, 428568, 37) != 999999999 ? 1 : 1) : (
          let o = gso_emit_anchored(b, head_rev) in
          o != 999999999 ? 0 : 1
        )
      )
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn wrk_cmd_pending(b:int, sz:int) -> int =
  let h = fnv1a_64(b, 0, sz) in
  let e = put_e(b, 172280, 51) + put_ecstr(b, 150528) +
          put_e(b, 172336, 10) + put_u64(b, sz) +
          put_e(b, 172352, 12) + put_hex64(b, h) +
          put_e(b, 172368, 3) in
  e != 999999999 ? 1 : 1;

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn wrk_cmd_with_req(b:int, argc:int, act:int) -> int =
  argc != 4 ? (put_e(b, 172080, 67) != 999999999 ? 1 : 1) : (
    let l3 = load_argv(b, 3, 151552, 1024) in
    l3 < 0 ? 1 : (
      let sz = read_file_nofollow(b, 151552, 0, 65536) in
      sz < 0 ? (
        let e = put_e(b, 163968, 41) + put_ecstr(b, 151552) + put_e(b, 164016, 2) in
        e != 999999999 ? 1 : 1
      ) : (
        validate_json_object(b, 0, sz) == 0 ? (
          put_e(b, 172216, 61) != 999999999 ? 1 : 1
        ) : (
          let pr = wrk_parse_req(b, 0, sz, act) in
          pr == 3 ? (put_e(b, 200000, 88) != 999999999 ? 1 : 1) : (
            pr != 1 ? (put_e(b, 172216, 61) != 999999999 ? 1 : 1) : (
              let sr = wrk_resolve_store(b) in
              sr != 1 ? wrk_emit_store_err(b, sr) : (
                act == 1 ? (
                  rd64(b, 514280) == 0 ? (put_e(b, 426472, 55) != 999999999 ? 1 : 1) : (
                    let o = put_s(b, 427000, 18) + put_s(b, 438272, 64) + put_s(b, 427024, 32) in
                    o != 999999999 ? 3 : 1
                  )
                ) : (
                  rd64(b, 514304) == 0 ? (put_e(b, 426528, 67) != 999999999 ? 1 : 1) : (
                    act == 2 ? wrk_cmd_inspect_live(b, sz) : (
                      act == 3 ? (
                        rd64(b, 514312) == rd64(b, 514320) ? (put_e(b, 426672, 53) != 999999999 ? 1 : 1) : wrk_cmd_propose_live(b, sz)
                      ) : (
                        rd64(b, 514296) == 0 ? (put_e(b, 426728, 48) != 999999999 ? 1 : 1) : (
                          act == 4 ? wrk_cmd_review_live(b, sz) : (
                            rd64(b, 514288) == 0 ? (put_e(b, 426784, 75) != 999999999 ? 1 : 1) : wrk_cmd_compose_live(b, sz)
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
      )
    )
  );

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_work(b:int, argc:int) -> int =
  argc < 3 ? (put_s(b, 164168, 322) != 999999999 ? 0 : 0) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      st_eq(b, 150528, 172032) == 1 ? wrk_cmd_anchor(b, argc) : (
        st_eq(b, 150528, 172040) == 1 ? wrk_cmd_with_req(b, argc, 1) : (
          st_eq(b, 150528, 172048) == 1 ? wrk_cmd_with_req(b, argc, 2) : (
            st_eq(b, 150528, 172056) == 1 ? wrk_cmd_with_req(b, argc, 3) : (
              st_eq(b, 150528, 172064) == 1 ? wrk_cmd_with_req(b, argc, 4) : (
                st_eq(b, 150528, 172072) == 1 ? wrk_cmd_with_req(b, argc, 5) : (
                  put_e(b, 172152, 59) != 999999999 ? 1 : 1
                )
              )
            )
          )
        )
      )
    )
  );

// --- Pure-GS zero-libc Evolution Store Journal Engine (EVJ_BASE_STR=327680) ---
effect(openat) fn fx_evj_open_rw(p:int, fl:int, m:int) -> int = sys_openat(0 - 100, p, fl, m);
effect(mkdirat) fn fx_evj_mkdirat(p:int, m:int) -> int = sys_mkdirat(0 - 100, p, m);
effect(fsync) fn fx_evj_fsync(fd:int) -> int = sys_fsync(fd);
effect(rename) fn fx_evj_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
effect(unlinkat) fn fx_evj_unlinkat(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

effect(mmap)
fn init_evj_pool_0(b:int) -> int =
  let w0 = wr64(b, 327680, 8319390330368516911) in
  let w1 = wr64(b, 327688, 0) in
  let w2 = wr64(b, 327696, 8030036210248868655) in
  let w3 = wr64(b, 327704, 1937010281) in
  let w4 = wr64(b, 327712, 8319390330368516911) in
  let w5 = wr64(b, 327720, 8101259258016247343) in
  let w6 = wr64(b, 327728, 3347416341751489375) in
  let w7 = wr64(b, 327736, 1852797802) in
  let w8 = wr64(b, 327744, 8319390330368516911) in
  let w9 = wr64(b, 327752, 47) in
  let w10 = wr64(b, 327760, 474316237358) in
  let w11 = wr64(b, 327768, 3415246321998459751) in
  let w12 = wr64(b, 327776, 7650882901222121838) in
  let w13 = wr64(b, 327784, 8515581636148098415) in
  let w14 = wr64(b, 327792, 49) in
  let w15 = wr64(b, 327800, 2466321560683244322) in
  let w16 = wr64(b, 327808, 8028075858443859557) in
  let w17 = wr64(b, 327816, 8814) in
  let w18 = wr64(b, 327824, 7598819853036233339) in
  let w19 = wr64(b, 327832, 7161956107058051444) in
  let w20 = wr64(b, 327840, 3977353778967165233) in
  let w21 = wr64(b, 327848, 7306357439415412272) in
  let w22 = wr64(b, 327856, 7364340201494438710) in
  let w23 = wr64(b, 327864, 3617579292817516084) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_1(b:int) -> int =
  let w0 = wr64(b, 327872, 3761130432169587043) in
  let w1 = wr64(b, 327880, 7365746459787223858) in
  let w2 = wr64(b, 327888, 3905526012853773878) in
  let w3 = wr64(b, 327896, 2462380725318793526) in
  let w4 = wr64(b, 327904, 7287451066427140459) in
  let w5 = wr64(b, 327912, 7957695015494119286) in
  let w6 = wr64(b, 327920, 8028925695094828066) in
  let w7 = wr64(b, 327928, 7166109344728245345) in
  let w8 = wr64(b, 327936, 7431566254452598120) in
  let w9 = wr64(b, 327944, 7291157803776028019) in
  let w10 = wr64(b, 327952, 7957695015494119286) in
  let w11 = wr64(b, 327960, 3271139882960249389) in
  let w12 = wr64(b, 327968, 8246128492188676470) in
  let w13 = wr64(b, 327976, 4189037551625533029) in
  let w14 = wr64(b, 327984, 7309942719368689006) in
  let w15 = wr64(b, 327992, 7526466365816991587) in
  let w16 = wr64(b, 328000, 3904673900015008290) in
  let w17 = wr64(b, 328008, 3558178396086612788) in
  let w18 = wr64(b, 328016, 3761688996223465059) in
  let w19 = wr64(b, 328024, 3762869854494863970) in
  let w20 = wr64(b, 328032, 3617570505230923110) in
  let w21 = wr64(b, 328040, 7003210006186438758) in
  let w22 = wr64(b, 328048, 3546975261644173409) in
  let w23 = wr64(b, 328056, 7004050939358556982) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_2(b:int) -> int =
  let w0 = wr64(b, 328064, 7309942718126581048) in
  let w1 = wr64(b, 328072, 4189032028197579126) in
  let w2 = wr64(b, 328080, 7882821499124591664) in
  let w3 = wr64(b, 328088, 7146495070499906145) in
  let w4 = wr64(b, 328096, 7598805597150340207) in
  let w5 = wr64(b, 328104, 7958552612900267382) in
  let w6 = wr64(b, 328112, 35221967920262241) in
  let w7 = wr64(b, 328120, 7018360988809241211) in
  let w8 = wr64(b, 328128, 8246765065116939116) in
  let w9 = wr64(b, 328136, 5716832790299964015) in
  let w10 = wr64(b, 328144, 5359088184033826124) in
  let w11 = wr64(b, 328152, 5287028330926855503) in
  let w12 = wr64(b, 328160, 3180179368479643214) in
  let w13 = wr64(b, 328168, 2466321577963253794) in
  let w14 = wr64(b, 328176, 0) in
  let w15 = wr64(b, 328184, 7018360988809241211) in
  let w16 = wr64(b, 328192, 8246765065116939116) in
  let w17 = wr64(b, 328200, 5716832790299964015) in
  let w18 = wr64(b, 328208, 5935548936337249612) in
  let w19 = wr64(b, 328216, 5714609724223079237) in
  let w20 = wr64(b, 328224, 2469184624015073108) in
  let w21 = wr64(b, 328232, 9634068596073004) in
  let w22 = wr64(b, 328240, 7018360988809241211) in
  let w23 = wr64(b, 328248, 8246765065116939116) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_3(b:int) -> int =
  let w0 = wr64(b, 328256, 6218988546798285423) in
  let w1 = wr64(b, 328264, 5856177459586223169) in
  let w2 = wr64(b, 328272, 5715994125360383317) in
  let w3 = wr64(b, 328280, 175972942) in
  let w4 = wr64(b, 328288, 7018360988809241211) in
  let w5 = wr64(b, 328296, 8246765065116939116) in
  let w6 = wr64(b, 328304, 6218988546798285423) in
  let w7 = wr64(b, 328312, 4995988831246830657) in
  let w8 = wr64(b, 328320, 2472000464621623634) in
  let w9 = wr64(b, 328328, 2685) in
  let w10 = wr64(b, 328336, 7018360988809241211) in
  let w11 = wr64(b, 328344, 8246765065116939116) in
  let w12 = wr64(b, 328352, 5716832790299964015) in
  let w13 = wr64(b, 328360, 5359088184033826124) in
  let w14 = wr64(b, 328368, 6295834647457846607) in
  let w15 = wr64(b, 328376, 5278577613253921106) in
  let w16 = wr64(b, 328384, 11532562089292) in
  let w17 = wr64(b, 328392, 7310583690417932923) in
  let w18 = wr64(b, 328400, 100193972417389) in
  let w19 = wr64(b, 328408, 7598532953533194875) in
  let w20 = wr64(b, 328416, 975335023) in
  let w21 = wr64(b, 328424, 2482439370538361388) in
  let w22 = wr64(b, 328432, 58) in
  let w23 = wr64(b, 328440, 3918467535517131308) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_4(b:int) -> int =
  let w0 = wr64(b, 328448, 574235188) in
  let w1 = wr64(b, 328456, 32034) in
  let w2 = wr64(b, 328464, 44) in
  let w3 = wr64(b, 328472, 8031081556880272477) in
  let w4 = wr64(b, 328480, 35434057720180) in
  let w5 = wr64(b, 328488, 7378707231851678252) in
  let w6 = wr64(b, 328496, 3184080370609186163) in
  let w7 = wr64(b, 328504, 7020378935013679114) in
  let w8 = wr64(b, 328512, 2322206385492291177) in
  let w9 = wr64(b, 328520, 7309942666547571760) in
  let w10 = wr64(b, 328528, 4189032028197579126) in
  let w11 = wr64(b, 328536, 32) in
  let w12 = wr64(b, 328544, 687370) in
  let w13 = wr64(b, 328552, 7521982393043913339) in
  let w14 = wr64(b, 328560, 7431537769171742053) in
  let w15 = wr64(b, 328568, 8227906526269091187) in
  let w16 = wr64(b, 328576, 3271974472196125541) in
  let w17 = wr64(b, 328584, 3564086128738919788) in
  let w18 = wr64(b, 328592, 8531262590495108130) in
  let w19 = wr64(b, 328600, 2482168890276539489) in
  let w20 = wr64(b, 328608, 3834926340430241850) in
  let w21 = wr64(b, 328616, 3474865974181771364) in
  let w22 = wr64(b, 328624, 4051323458034937909) in
  let w23 = wr64(b, 328632, 7365416614821705828) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_5(b:int) -> int =
  let w0 = wr64(b, 328640, 7076898162278031922) in
  let w1 = wr64(b, 328648, 4122027539569074483) in
  let w2 = wr64(b, 328656, 7004846963516716342) in
  let w3 = wr64(b, 328664, 4051099157726770788) in
  let w4 = wr64(b, 328672, 2314861393137252665) in
  let w5 = wr64(b, 328680, 8317129738655724322) in
  let w6 = wr64(b, 328688, 2112034) in
  let w7 = wr64(b, 328696, 8316288284646967852) in
  let w8 = wr64(b, 328704, 8314000554266093940) in
  let w9 = wr64(b, 328712, 138414289765) in
  let w10 = wr64(b, 328720, 8247607290817940012) in
  let w11 = wr64(b, 328728, 7310293562496542066) in
  let w12 = wr64(b, 328736, 540680819) in
  let w13 = wr64(b, 328744, 8390052320731204140) in
  let w14 = wr64(b, 328752, 733013754326969441) in
  let w15 = wr64(b, 328760, 7310299210289651744) in
  let w16 = wr64(b, 328768, 2308706344191533684) in
  let w17 = wr64(b, 328776, 7955997339208000032) in
  let w18 = wr64(b, 328784, 3184080370608336489) in
  let w19 = wr64(b, 328792, 7882834717674840074) in
  let w20 = wr64(b, 328800, 733063485318636147) in
  let w21 = wr64(b, 328808, 7309464668146376736) in
  let w22 = wr64(b, 328816, 7310294712166922786) in
  let w23 = wr64(b, 328824, 7165064418548872818) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_6(b:int) -> int =
  let w0 = wr64(b, 328832, 7956003940567379041) in
  let w1 = wr64(b, 328840, 8295744237529621861) in
  let w2 = wr64(b, 328848, 7431066294489605993) in
  let w3 = wr64(b, 328856, 7070761801812897650) in
  let w4 = wr64(b, 328864, 7956018255764922489) in
  let w5 = wr64(b, 328872, 7307217257604609123) in
  let w6 = wr64(b, 328880, 3347130494295941220) in
  let w7 = wr64(b, 328888, 7954893446713591328) in
  let w8 = wr64(b, 328896, 8029390865705236835) in
  let w9 = wr64(b, 328904, 7598247080510038132) in
  let w10 = wr64(b, 328912, 8029762486526572916) in
  let w11 = wr64(b, 328920, 7214873394832941158) in
  let w12 = wr64(b, 328928, 8007449015860160101) in
  let w13 = wr64(b, 328936, 7954874720940531826) in
  let w14 = wr64(b, 328944, 2338601207764903267) in
  let w15 = wr64(b, 328952, 8315165981059260513) in
  let w16 = wr64(b, 328960, 8030051623728604532) in
  let w17 = wr64(b, 328968, 8583987786512951412) in
  let w18 = wr64(b, 328976, 732998422254809711) in
  let w19 = wr64(b, 328984, 8316308364994945056) in
  let w20 = wr64(b, 328992, 35434057854825) in
  let w21 = wr64(b, 329000, 7521982393043913339) in
  let w22 = wr64(b, 329008, 7431537769171742053) in
  let w23 = wr64(b, 329016, 7147042615700172147) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_7(b:int) -> int =
  let w0 = wr64(b, 329024, 8751735899025141103) in
  let w1 = wr64(b, 329032, 3270005229758144813) in
  let w2 = wr64(b, 329040, 2459000624606490998) in
  let w3 = wr64(b, 329048, 8031151192465831525) in
  let w4 = wr64(b, 329056, 7291386217398674034) in
  let w5 = wr64(b, 329064, 3760894032153425208) in
  let w6 = wr64(b, 329072, 3546692876114407481) in
  let w7 = wr64(b, 329080, 3991092197476022329) in
  let w8 = wr64(b, 329088, 3558461847553336887) in
  let w9 = wr64(b, 329096, 7076617796191478326) in
  let w10 = wr64(b, 329104, 3977582695620688180) in
  let w11 = wr64(b, 329112, 7293691953783529782) in
  let w12 = wr64(b, 329120, 732998455638177848) in
  let w13 = wr64(b, 329128, 8316308364994945056) in
  let w14 = wr64(b, 329136, 35434057854825) in
  let w15 = wr64(b, 329144, 8390052320731204140) in
  let w16 = wr64(b, 329152, 733013754326969441) in
  let w17 = wr64(b, 329160, 7885649520038649888) in
  let w18 = wr64(b, 329168, 3467835632446436449) in
  let w19 = wr64(b, 329176, 4717909983354685996) in
  let w20 = wr64(b, 329184, 9041856110933402994) in
  let w21 = wr64(b, 329192, 4717909983354685996) in
  let w22 = wr64(b, 329200, 2322206415573840995) in
  let w23 = wr64(b, 329208, 8007998409399893371) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_8(b:int) -> int =
  let w0 = wr64(b, 329216, 2322206441176524390) in
  let w1 = wr64(b, 329224, 7309942666547571760) in
  let w2 = wr64(b, 329232, 2479071518993768813) in
  let w3 = wr64(b, 329240, 2459000624607404090) in
  let w4 = wr64(b, 329248, 2322206437014860905) in
  let w5 = wr64(b, 329256, 8296228785551596891) in
  let w6 = wr64(b, 329264, 2459029315949457251) in
  let w7 = wr64(b, 329272, 2334102066134410564) in
  let w8 = wr64(b, 329280, 7307218078032425574) in
  let w9 = wr64(b, 329288, 6998712986469624864) in
  let w10 = wr64(b, 329296, 8245933057956144238) in
  let w11 = wr64(b, 329304, 7235444453054637428) in
  let w12 = wr64(b, 329312, 7021788157861654117) in
  let w13 = wr64(b, 329320, 7742373129396054128) in
  let w14 = wr64(b, 329328, 8462108012104083744) in
  let w15 = wr64(b, 329336, 7142842471366813040) in
  let w16 = wr64(b, 329344, 7809632533312663137) in
  let w17 = wr64(b, 329352, 6998704207775233056) in
  let w18 = wr64(b, 329360, 7598805598274417772) in
  let w19 = wr64(b, 329368, 7451053245830227318) in
  let w20 = wr64(b, 329376, 2338334056325084005) in
  let w21 = wr64(b, 329384, 7310298160996643425) in
  let w22 = wr64(b, 329392, 8097866993876824673) in
  let w23 = wr64(b, 329400, 8079585753440463987) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_9(b:int) -> int =
  let w0 = wr64(b, 329408, 2334675641786396530) in
  let w1 = wr64(b, 329416, 2338340601787213156) in
  let w2 = wr64(b, 329424, 7017293680773984879) in
  let w3 = wr64(b, 329432, 8318822986831306860) in
  let w4 = wr64(b, 329440, 755771454392396136) in
  let w5 = wr64(b, 329448, 0) in
  let w6 = wr64(b, 329456, 7521982393043913339) in
  let w7 = wr64(b, 329464, 7431537769171742053) in
  let w8 = wr64(b, 329472, 7723503368003595635) in
  let w9 = wr64(b, 329480, 7306919307206160238) in
  let w10 = wr64(b, 329488, 8751735890100187437) in
  let w11 = wr64(b, 329496, 2314861393136940589) in
  let w12 = wr64(b, 329504, 8386113089492641058) in
  let w13 = wr64(b, 329512, 3473720209395839599) in
  let w14 = wr64(b, 329520, 3558180398380169317) in
  let w15 = wr64(b, 329528, 4062916673520286004) in
  let w16 = wr64(b, 329536, 7148678499836377393) in
  let w17 = wr64(b, 329544, 7075773361886213943) in
  let w18 = wr64(b, 329552, 3833236601482393137) in
  let w19 = wr64(b, 329560, 3690246024870835298) in
  let w20 = wr64(b, 329568, 4063988723918911031) in
  let w21 = wr64(b, 329576, 3180163906278013029) in
  let w22 = wr64(b, 329584, 7599372962107498506) in
  let w23 = wr64(b, 329592, 9071118810835315) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_10(b:int) -> int =
  let w0 = wr64(b, 329600, 8390052320731204140) in
  let w1 = wr64(b, 329608, 733013754326969441) in
  let w2 = wr64(b, 329616, 7955973201436221472) in
  let w3 = wr64(b, 329624, 733098807129678436) in
  let w4 = wr64(b, 329632, 7310299210289651744) in
  let w5 = wr64(b, 329640, 2308706344191533684) in
  let w6 = wr64(b, 329648, 7955997339208000032) in
  let w7 = wr64(b, 329656, 3184080370608336489) in
  let w8 = wr64(b, 329664, 7882834717674840074) in
  let w9 = wr64(b, 329672, 733063485318636147) in
  let w10 = wr64(b, 329680, 7309464668146376736) in
  let w11 = wr64(b, 329688, 7598246864632166946) in
  let w12 = wr64(b, 329696, 7599372962078418294) in
  let w13 = wr64(b, 329704, 8245933070941714277) in
  let w14 = wr64(b, 329712, 8315168235715458420) in
  let w15 = wr64(b, 329720, 8247252502080004140) in
  let w16 = wr64(b, 329728, 8245918788854772853) in
  let w17 = wr64(b, 329736, 8246782798831973221) in
  let w18 = wr64(b, 329744, 7526747998566772325) in
  let w19 = wr64(b, 329752, 7809632533412408677) in
  let w20 = wr64(b, 329760, 8390321989971440160) in
  let w21 = wr64(b, 329768, 8031170932064136307) in
  let w22 = wr64(b, 329776, 7309940795038198130) in
  let w23 = wr64(b, 329784, 2318354852128318819) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_11(b:int) -> int =
  let w0 = wr64(b, 329792, 8030029676445724257) in
  let w1 = wr64(b, 329800, 7018135580217537650) in
  let w2 = wr64(b, 329808, 8389754676365653363) in
  let w3 = wr64(b, 329816, 7214878162162294899) in
  let w4 = wr64(b, 329824, 2338603432378921833) in
  let w5 = wr64(b, 329832, 7305804402280461925) in
  let w6 = wr64(b, 329840, 3347130481645941536) in
  let w7 = wr64(b, 329848, 7956004993090276640) in
  let w8 = wr64(b, 329856, 8241987967223341159) in
  let w9 = wr64(b, 329864, 7310589519812650085) in
  let w10 = wr64(b, 329872, 7935465019258664056) in
  let w11 = wr64(b, 329880, 7089075327424558191) in
  let w12 = wr64(b, 329888, 7306080083414051180) in
  let w13 = wr64(b, 329896, 8079576897038152814) in
  let w14 = wr64(b, 329904, 2336349386297276776) in
  let w15 = wr64(b, 329912, 7233184987983540087) in
  let w16 = wr64(b, 329920, 7809648991118831219) in
  let w17 = wr64(b, 329928, 7809645717553440108) in
  let w18 = wr64(b, 329936, 7809558848919904371) in
  let w19 = wr64(b, 329944, 8532478930843755892) in
  let w20 = wr64(b, 329952, 2338616625288999781) in
  let w21 = wr64(b, 329960, 7142830391067374192) in
  let w22 = wr64(b, 329968, 7163367052004322927) in
  let w23 = wr64(b, 329976, 5629550607522031988) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_12(b:int) -> int =
  let w0 = wr64(b, 329984, 8603398620390236271) in
  let w1 = wr64(b, 329992, 7598539525067465760) in
  let w2 = wr64(b, 330000, 2338053341641140596) in
  let w3 = wr64(b, 330008, 7598543892949132656) in
  let w4 = wr64(b, 330016, 2334397743343300207) in
  let w5 = wr64(b, 330024, 3342908318323664995) in
  let w6 = wr64(b, 330032, 175966754) in
  let w7 = wr64(b, 330040, 7022364309382498939) in
  let w8 = wr64(b, 330048, 7935940927438419316) in
  let w9 = wr64(b, 330056, 7020389940116663663) in
  let w10 = wr64(b, 330064, 7742373267056585076) in
  let w11 = wr64(b, 330072, 7309942666547571746) in
  let w12 = wr64(b, 330080, 4189032028197579126) in
  let w13 = wr64(b, 330088, 32) in
  let w14 = wr64(b, 330096, 4189021028785791611) in
  let w15 = wr64(b, 330104, 7598827579867817250) in
  let w16 = wr64(b, 330112, 2481605587241168495) in
  let w17 = wr64(b, 330120, 8762) in
  let w18 = wr64(b, 330128, 8028925695094828066) in
  let w19 = wr64(b, 330136, 975332449) in
  let w20 = wr64(b, 330144, 8028077988848345644) in
  let w21 = wr64(b, 330152, 147004224373) in
  let w22 = wr64(b, 330160, 8245918730096356386) in
  let w23 = wr64(b, 330168, 2466321577946466404) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_13(b:int) -> int =
  let w0 = wr64(b, 330176, 0) in
  let w1 = wr64(b, 330184, 8316308364994948130) in
  let w2 = wr64(b, 330192, 249685765993) in
  let w3 = wr64(b, 330200, 7020378893159965228) in
  let w4 = wr64(b, 330208, 8026308934579141154) in
  let w5 = wr64(b, 330216, 8532478930839364964) in
  let w6 = wr64(b, 330224, 7020674717823151461) in
  let w7 = wr64(b, 330232, 2952335579295084) in
  let w8 = wr64(b, 330240, 8247280737127965307) in
  let w9 = wr64(b, 330248, 7307199741554353525) in
  let w10 = wr64(b, 330256, 3275074750730363245) in
  let w11 = wr64(b, 330264, 8031718239700807523) in
  let w12 = wr64(b, 330272, 7146489608496510316) in
  let w13 = wr64(b, 330280, 3564086133118561647) in
  let w14 = wr64(b, 330288, 2466321612234959906) in
  let w15 = wr64(b, 330296, 0) in
  let w16 = wr64(b, 330304, 8316308364994948130) in
  let w17 = wr64(b, 330312, 249685765993) in
  let w18 = wr64(b, 330320, 8319683848551211564) in
  let w19 = wr64(b, 330328, 8245918730096359970) in
  let w20 = wr64(b, 330336, 7309942718126646628) in
  let w21 = wr64(b, 330344, 7526466365816991587) in
  let w22 = wr64(b, 330352, 2243106) in
  let w23 = wr64(b, 330360, 687394) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_14(b:int) -> int =
  let w0 = wr64(b, 330368, 7020378893159965307) in
  let w1 = wr64(b, 330376, 8026308934579141154) in
  let w2 = wr64(b, 330384, 7815838198360139108) in
  let w3 = wr64(b, 330392, 8387235420347786341) in
  let w4 = wr64(b, 330400, 8515583895217139301) in
  let w5 = wr64(b, 330408, 7813868915975266865) in
  let w6 = wr64(b, 330416, 249685108073) in
  let w7 = wr64(b, 330424, 1702195828) in
  let w8 = wr64(b, 330432, 435728179558) in
  let w9 = wr64(b, 330440, 7598532953533194796) in
  let w10 = wr64(b, 330448, 975335023) in
  let w11 = wr64(b, 330456, 8388356097741890092) in
  let w12 = wr64(b, 330464, 3809907) in
  let w13 = wr64(b, 330472, 8319683848551211564) in
  let w14 = wr64(b, 330480, 755798157289470498) in
  let w15 = wr64(b, 330488, 0) in
  let w16 = wr64(b, 330496, 7628135) in
  let w17 = wr64(b, 330504, 121398885639538) in
  let w18 = wr64(b, 330512, 8458438990455795555) in
  let w19 = wr64(b, 330520, 25972) in
  let w20 = wr64(b, 330528, 465490768500) in
  let w21 = wr64(b, 330536, 28555895112692336) in
  let w22 = wr64(b, 330544, 7308613710341240933) in
  let w23 = wr64(b, 330552, 29806) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_15(b:int) -> int =
  let w0 = wr64(b, 330560, 28559206348186223) in
  let w1 = wr64(b, 330568, 128017497353833) in
  let w2 = wr64(b, 330576, 131277444769138) in
  let w3 = wr64(b, 330584, 34177702359543085) in
  let w4 = wr64(b, 330592, 3472328296227680304) in
  let w5 = wr64(b, 330600, 3472328296227680304) in
  let w6 = wr64(b, 330608, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool(b:int) -> int =
  let p0 = init_evj_pool_0(b) in
  let p1 = init_evj_pool_1(b) in
  let p2 = init_evj_pool_2(b) in
  let p3 = init_evj_pool_3(b) in
  let p4 = init_evj_pool_4(b) in
  let p5 = init_evj_pool_5(b) in
  let p6 = init_evj_pool_6(b) in
  let p7 = init_evj_pool_7(b) in
  let p8 = init_evj_pool_8(b) in
  let p9 = init_evj_pool_9(b) in
  let p10 = init_evj_pool_10(b) in
  let p11 = init_evj_pool_11(b) in
  let p12 = init_evj_pool_12(b) in
  let p13 = init_evj_pool_13(b) in
  let p14 = init_evj_pool_14(b) in
  let p15 = init_evj_pool_15(b) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15) != 999999999 ? b : b;

effect(mmap)
fn evj_wr_reset(b:int, dst:int) -> int =
  let z0 = wr64(b, 342016, dst) in
  let z1 = wr64(z0, 342024, 0) in
  rd64(z1, 342024);

effect(mmap)
fn evj_wr_byte(b:int, c:int) -> int =
  let pos = rd64(b, 342024) in
  let z0 = buf_set_byte(b, rd64(b, 342016) + pos, c & 255) in
  let z1 = z0 != 999999999 ? wr64(b, 342024, pos + 1) : b in
  rd64(z1, 342024);

effect(mmap)
fn step_evj_wr_bytes(b:int, i:int) -> int =
  let pos = rd64(b, 342024) in
  let c = buf_byte(b, rd64(b, 342032) + i) in
  let z0 = buf_set_byte(b, rd64(b, 342016) + pos, c) in
  z0 != 999999999 ? wr64(b, 342024, pos + 1) : b;

effect(mmap)
fn evj_wr_bytes(b:int, src:int, n:int) -> int =
  n <= 0 ? rd64(b, 342024) : (
    let z0 = wr64(b, 342032, src) in
    let z1 = iterate(step_evj_wr_bytes, n, z0) in
    rd64(z1, 342024)
  );

effect(mmap)
fn step_evj_wr_cstr(b:int, i:int) -> int =
  rd64(b, 342040) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 342032) + i) in
    c == 0 ? wr64(b, 342040, 1) : (
      let pos = rd64(b, 342024) in
      let z0 = buf_set_byte(b, rd64(b, 342016) + pos, c) in
      z0 != 999999999 ? wr64(b, 342024, pos + 1) : b
    )
  );

effect(mmap)
fn evj_wr_cstr(b:int, src:int) -> int =
  let z0 = wr64(b, 342032, src) in
  let z1 = wr64(z0, 342040, 0) in
  let z2 = iterate(step_evj_wr_cstr, 1024, z1) in
  rd64(z2, 342024);

effect(mmap)
fn evj_wr_u64(b:int, v:int) -> int =
  v == 0 ? evj_wr_byte(b, 48) : (
    let z0 = wr64(b, 157760, v) in
    let z1 = wr64(z0, 157768, 0) in
    let z2 = iterate(step_digits, 24, z1) in
    let ln = rd64(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    evj_wr_bytes(z3, 156880 + 32, ln)
  );

effect(mmap)
fn step_evj_wr_hex64(b:int, i:int) -> int =
  let nib = (rd64(b, 342144) >> (60 - i * 4)) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  let pos = rd64(b, 342024) in
  let z0 = buf_set_byte(b, rd64(b, 342016) + pos, ch) in
  z0 != 999999999 ? wr64(b, 342024, pos + 1) : b;

effect(mmap)
fn evj_wr_hex64(b:int, v:int) -> int =
  let z0 = wr64(b, 342144, v) in
  let z1 = iterate(step_evj_wr_hex64, 16, z0) in
  rd64(z1, 342024);

effect(mmap)
fn step_evj_wr_pad16(b:int, i:int) -> int =
  let v = rd64(b, 342136) in
  let d = v % 10 in
  let pos = rd64(b, 342024) + (15 - i) in
  let z0 = buf_set_byte(b, rd64(b, 342016) + pos, 48 + d) in
  z0 != 999999999 ? wr64(b, 342136, v / 10) : b;

effect(mmap)
fn evj_wr_pad16(b:int, v:int) -> int =
  let z0 = wr64(b, 342136, v) in
  let z1 = iterate(step_evj_wr_pad16, 16, z0) in
  let z2 = wr64(z1, 342024, rd64(z1, 342024) + 16) in
  rd64(z2, 342024);

effect(mmap)
fn evj_build_commits_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327680, 8) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_checkpoints_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327696, 12) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_tmp_commit(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327712, 26) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_commit_path(b:int, store_off:int, rev:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327744, 9) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_pad16(b, rev) : 0 in
  let _4 = _3 != 999999999 ? evj_wr_bytes(b, 327760, 5) : 0 in
  let _5 = _4 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _5;

effect(openat, close)
fn evj_is_dir_nofollow(b:int, path_off:int) -> int =
  let fd = fx_open_dir(b + path_off) in
  fd < 0 ? 0 : (let _c = fx_close(fd) in _c != 999999999 ? 1 : 1);

effect(mmap, openat, write, fsync, rename, unlinkat, close)
fn step_evj_write_loop(b:int, k:int) -> int =
  (rd64(b, 342128) != 0 || rd64(b, 342120) >= rd64(b, 342112)) ? b : (
    let done = rd64(b, 342120) in
    let rem = rd64(b, 342112) - done in
    let chunk = rem > 65536 ? 65536 : rem in
    let w = fx_write(rd64(b, 342104), b + rd64(b, 342032) + done, chunk) in
    w <= 0 ? wr64(b, 342128, 1) : wr64(b, 342120, done + w)
  );

effect(mmap, openat, write, fsync, rename, unlinkat, close)
fn evj_write_file_atomic(b:int, tmp_off:int, dst_off:int, data_off:int, dlen:int) -> int =
  // O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW = 1+64+512+131072 = 131649, mode 0600 = 384
  let fd = fx_evj_open_rw(b + tmp_off, 131649, 384) in
  fd < 0 ? (0 - 1) : (
    let z0 = wr64(b, 342104, fd) in
    let z1 = wr64(z0, 342032, data_off) in
    let z2 = wr64(z1, 342112, dlen) in
    let z3 = wr64(z2, 342120, 0) in
    let z4 = wr64(z3, 342128, 0) in
    let z5 = iterate(step_evj_write_loop, 64, z4) in
    let _fs = fx_evj_fsync(fd) in
    let _cl = fx_close(fd) in
    (rd64(z5, 342128) != 0 || _fs < 0) ? (
      let _u = fx_evj_unlinkat(b + tmp_off) in
      _u != 999999999 ? (0 - 1) : (0 - 1)
    ) : (
      let rn = fx_evj_rename(b + tmp_off, b + dst_off) in
      rn < 0 ? (
        let _u2 = fx_evj_unlinkat(b + tmp_off) in
        _u2 != 999999999 ? (0 - 1) : (0 - 1)
      ) : 0
    )
  );

effect(mmap, openat, fstat, read, close)
fn evj_read_commit(b:int, store_off:int, rev:int, dst_off:int, cap:int) -> int =
  let p_len = evj_build_commit_path(b, store_off, rev, 337920) in
  let sz = read_file_nofollow(b, 337920 + (p_len & 0), dst_off, cap) in
  sz == (0 - 2) ? (0 - 1) : (
    sz < 0 ? (0 - 2) : (
      (validate_json_object(b, dst_off, sz) == 1 &&
       find_sub(b, dst_off, sz, 327768, 25) == 1 &&
       find_sub(b, dst_off, sz, 327800, 18) == 1) ? sz : (0 - 2)
    )
  );

effect(mmap, openat, fstat, read, close)
fn step_evj_scan(b:int, i:int) -> int =
  rd64(b, 342080) != 0 ? b : (
    let rev = i + 1 in
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz == (0 - 1) ? wr64(b, 342080, 1) : (
      sz == (0 - 2) ? wr64(b, 342080, 2) : (
        let h = fnv1a_64(b, 344064, sz) in
        let z0 = wr64(b, 342048, rev) in
        let z1 = wr64(z0, 342056, rd64(z0, 342056) + 1) in
        let z2 = wr64(z1, 342064, h) in
        wr64(z2, 342072, sz)
      )
    )
  );

// Returns:
//  -1 = ENOENT / not a directory
//  -2 = corrupt / non-journal non-empty store / symlink
//   0 = empty uninitialized directory
//  >=1 = valid journal with count = return value (max_rev = ret - 1)
effect(mmap, openat, fstat, read, close)
fn evj_scan_store(b:int, store_off:int) -> int =
  let cnt = count_dir_entries(b, store_off) in
  cnt < 0 ? (0 - 1) : (
    cnt == 0 ? 0 : (
      let p_len = evj_build_commits_dir(b, store_off, 335872) in
      evj_is_dir_nofollow(b, 335872 + (p_len & 0)) == 0 ? (0 - 2) : (
        let sz0 = evj_read_commit(b, store_off, 0, 344064, 65536) in
        sz0 < 0 ? (0 - 2) : (
          let h0 = fnv1a_64(b, 344064, sz0) in
          let z0 = wr64(b, 342048, 0) in
          let z1 = wr64(z0, 342056, 1) in
          let z2 = wr64(z1, 342064, h0) in
          let z3 = wr64(z2, 342072, sz0) in
          let z4 = wr64(z3, 342080, 0) in
          let z5 = iterate(step_evj_scan, 255, z4) in
          rd64(z5, 342080) == 2 ? (0 - 2) : rd64(z5, 342056)
        )
      )
    )
  );

effect(mmap)
fn is_ev_mut_op(b:int) -> int =
  (st_eq(b, 151552, 330512) == 1 ||
   st_eq(b, 151552, 330528) == 1 ||
   st_eq(b, 151552, 330536) == 1 ||
   st_eq(b, 151552, 330544) == 1 ||
   st_eq(b, 151552, 330560) == 1 ||
   st_eq(b, 151552, 330568) == 1 ||
   st_eq(b, 151552, 330576) == 1) ? 1 : 0;

effect(mmap, openat, fstat, read, write, close)
fn step_evj_find_item(b:int, i:int) -> int =
  let rev = i + 1 in
  let max_rev = rd64(b, 342048) in
  rev > max_rev ? b : (
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz < 0 ? b : (
      let h = fnv1a_64(b, 344064, sz) in
      let em = rd64(b, 342096) in
      let _p = (em > 0 ? put_s(b, 328464, 1) : 0) +
               put_s(b, 328408, 12) +
               put_u64(b, rev) +
               put_s(b, 328424, 9) +
               put_u64(b, sz) +
               put_s(b, 328440, 12) +
               put_hex64(b, h) +
               put_s(b, 328456, 2) in
      _p != 999999999 ? wr64(b, 342096, em + 1) : b
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn evj_cmd_query(b:int, argc:int, scan_rc:int) -> int =
  let q_ok = argc == 5 ? (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 0 : (
      has_dotdot(b, 152576) != 0 ? 2 : (
        let qsz = read_file_nofollow(b, 152576, 409600, 65536) in
        qsz < 0 ? 0 : (validate_json_object(b, 409600, qsz) == 1 ? 1 : 0)
      )
    )
  ) : 1 in
  q_ok == 2 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
    q_ok == 0 ? (put_e(b, 328288, 42) != 999999999 ? 1 : 1) : (
      scan_rc <= 1 ? (
        // Empty or rev-0-only store: exact byte-for-byte parity with Node
        (st_eq(b, 151552, 201904) == 1 ? put_s(b, 200200, 441) : (
         st_eq(b, 151552, 201920) == 1 ? put_s(b, 200648, 447) : (
         st_eq(b, 151552, 201928) == 1 ? put_s(b, 201096, 580) : (
         st_eq(b, 151552, 201936) == 1 ? put_s(b, 201680, 53) :
         put_s(b, 200112, 82))))) != 999999999 ? 0 : 1
      ) : (
        let rev = rd64(b, 342048) in
        st_eq(b, 151552, 201904) == 1 ? (
          let p = put_s(b, 328552, 139) + put_u64(b, rev) +
                  put_s(b, 328696, 21) + put_u64(b, rev) +
                  put_s(b, 328720, 20) + put_u64(b, rev) +
                  put_s(b, 328744, 254) + put_u64(b, rev) +
                  put_s(b, 328544, 3) in
          p != 999999999 ? 0 : 1
        ) : (
          st_eq(b, 151552, 201920) == 1 ? (
            let p = put_s(b, 329000, 142) + put_u64(b, rev) +
                    put_s(b, 329144, 304) in
            p != 999999999 ? 0 : 1
          ) : (
            st_eq(b, 151552, 201928) == 1 ? (
              let p = put_s(b, 329456, 143) + put_u64(b, rev) +
                      put_s(b, 329600, 436) in
              p != 999999999 ? 0 : 1
            ) : (
              st_eq(b, 151552, 201936) == 1 ? (
                let p = put_s(b, 330040, 49) + put_u64(b, rev) +
                        put_s(b, 328544, 3) in
                p != 999999999 ? 0 : 1
              ) : (
                // find: emit commit item summaries
                let z0 = wr64(b, 342096, 0) in
                let _h = put_s(b, 328392, 14) in
                let z1 = iterate(step_evj_find_item, rev, z0) in
                let em = rd64(z1, 342096) in
                let _t = put_s(b, 328472, 14) + put_u64(b, em) +
                         put_s(b, 328488, 49) + put_u64(b, rev) +
                         put_s(b, 328544, 3) in
                (_h + _t) != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close)
fn step_evj_get_match(b:int, i:int) -> int =
  rd64(b, 342152) != 0 ? b : (
    let rev = i + 1 in
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz < 0 ? b : (
      let id_len = st_len(b, 152576) in
      (id_len > 0 && find_sub(b, 344064, sz, 152576, id_len) == 1) ? (
        wr64(wr64(b, 342152, rev), 342160, sz)
      ) : b
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn evj_cmd_get(b:int, argc:int, scan_rc:int) -> int =
  argc != 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 1 : (
      scan_rc <= 1 ? (
        let e = put_e(b, 328184, 55) +
                put_ecstr(b, 152576) + put_e(b, 172368, 3) in
        e != 999999999 ? 1 : 1
      ) : (
        let max_rev = rd64(b, 342048) in
        let z0 = wr64(b, 342152, 0) in
        let z1 = iterate(step_evj_get_match, max_rev, z0) in
        rd64(z1, 342152) == 0 ? (
          let e = put_e(b, 328184, 55) +
                  put_ecstr(b, 152576) + put_e(b, 172368, 3) in
          e != 999999999 ? 1 : 1
        ) : (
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
