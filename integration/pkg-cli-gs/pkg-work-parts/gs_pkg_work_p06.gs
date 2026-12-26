                  let ok = gso_try_hex64_val(b, base, ln, p + 12, rd64(b, 515224)) in
                  let z0 = ok == 1 ? wr64(b, 515176, 1) : b in
                  wr64(z0, 515136, p + 12)
                ) : (
                  // Check "semanticHash" at depth 2
                  (dep == 2 && p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1) ? (
                    let ok = gso_try_hex64_val(b, base, ln, p + 14, rd64(b, 515232)) in
                    let z0 = ok == 1 ? wr64(b, 515184, 1) : b in
                    wr64(z0, 515136, p + 14)
                  ) : wr64(wr64(b, 515200, 1), 515136, p + 1)
                )
              )
            )
          ) : wr64(b, 515136, p + 1)
        )
      )
    )
  );

// Streaming scan fallback for plain JSON commits > 128 KiB (matches key tokens inside 64 KiB chunks)
effect(mmap)
fn step_gso_stream_scan(b:int, i:int) -> int =
  let p = rd64(b, 515136) in
  let ln = rd64(b, 515144) in
  p >= ln ? b : (
    let base = rd64(b, 515296) in
    let c = buf_byte(b, base + p) in
    c != 34 ? wr64(b, 515136, p + 1) : (
      (p + 6 <= ln && gso_eq(b, base + p, 428400, 6) == 1 && rd64(b, 515152) == 0) ? (
        let z0 = gso_skip_ws(wr64(b, 515136, p + 6)) in
        let p1 = rd64(z0, 515136) in
        (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
          let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
          let p2 = rd64(z1, 515136) in
          (p2 + 17 <= ln && gso_eq(z1, base + p2, 428408, 17) == 1) ?
            wr64(wr64(z1, 515152, 1), 515136, p2 + 17) : wr64(z1, 515136, p + 6)
        ) : wr64(z0, 515136, p + 6)
      ) : (
        (p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1 && rd64(b, 515160) == 0) ? (
          let z0 = gso_skip_ws(wr64(b, 515136, p + 10)) in
          let p1 = rd64(z0, 515136) in
          (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
            let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
            let z2 = wr64(z1, 515168, 0) in
            iterate(step_gso_parse_dec, 20, z2)
          ) : wr64(z0, 515136, p + 10)
        ) : (
          (p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1 && rd64(b, 515176) == 0) ? (
            let ok = gso_try_hex64_val(b, base, ln, p + 12, rd64(b, 515224)) in
            let z0 = ok == 1 ? wr64(b, 515176, 1) : b in
            wr64(z0, 515136, p + 12)
          ) : (
            (p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1 && rd64(b, 515184) == 0) ? (
              let ok = gso_try_hex64_val(b, base, ln, p + 14, rd64(b, 515232)) in
              let z0 = ok == 1 ? wr64(b, 515184, 1) : b in
              wr64(z0, 515136, p + 14)
            ) : wr64(b, 515136, p + 1)
          )
        )
      )
    )
  );

effect(mmap, read)
fn step_gso_stream_chunks(b:int, k:int) -> int =
  rd64(b, 515080) != 0 ? b : (
    let nr = fx_read(rd64(b, 515008), b + 524288 + 256, 65280) in
    nr <= 0 ? wr64(b, 515080, 1) : (
      let tot = 256 + nr in
      let z0 = wr64(b, 515296, 524288) in
      let z1 = wr64(z0, 515144, tot) in
      let z2 = wr64(z1, 515136, 0) in
      let z3 = iterate(step_gso_stream_scan, 65536, z2) in
      copy_mem(z3, 524288, 524288 + tot - 256, 256)
    )
  );

// Reads commit `rev` from store at b+436224, handles GSJOBJ01 & plain JSON.
// Stores recordHash->rh_dst, semanticHash->sh_dst.
// Stores metadata summary in 515248(is_gsjobj), 515256(obj_count), 515264(page_size), 515272(meta_len).
// Returns 1 on success, -1 open/stat err, -2 invalid GSJOBJ01 header, -3 invalid metadata.
effect(mmap, openat, fstat, read, close)
fn gso_read_commit(b:int, rev:int, rh_dst:int, sh_dst:int) -> int =
  let pl = evj_build_commit_path(b, 436224, rev, 515920) in
  has_dotdot(b, 515920 + (pl & 0)) != 0 ? (0 - 1) : (
    let fd = fx_open_nf(b + 515920) in
    fd < 0 ? (0 - 1) : (
      let st_rc = fx_fstat(fd, b + 515328) in
      let mode = rd32(b, 515328 + 24) in
      let fsize = rd64(b, 515328 + 48) in
      (st_rc != 0 || (mode & 61440) != 32768 || fsize < 8) ? (
        let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 1) : (0 - 1)
      ) : (
        let hn = fx_read(fd, b + 515520, fsize < 32 ? fsize : 32) in
        hn < 8 ? (
          let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
        ) : (
          // Reset parse state
          let z0 = wr64(b, 515152, 0) in
          let z1 = wr64(z0, 515160, 0) in
          let z2 = wr64(z1, 515168, 0) in
          let z3 = wr64(z2, 515176, 0) in
          let z4 = wr64(z3, 515184, 0) in
          let z5 = wr64(z4, 515192, 0) in
          let z6 = wr64(z5, 515200, 0) in
          let z7 = wr64(z6, 515208, 0) in
          let z8 = wr64(z7, 515224, rh_dst) in
          let z9 = wr64(z8, 515232, sh_dst) in
          let za = wr64(z9, 515248, 0) in
          let zb = wr64(za, 515256, 0) in
          let zc = wr64(zb, 515264, 0) in
          let zd = wr64(zc, 515272, 0) in
          // Check GSJOBJ01 magic: "GSJOBJ01" = 3544414555399148359 LE
          rd64(zd, 515520) == 3544414555399148359 ? (
            hn < 32 ? (
              let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
            ) : (
              let hdr_rev = rd64(zd, 515528) in
              let obj_cnt = rd32(zd, 515536) in
              let pg_sz = rd32(zd, 515540) in
              let meta_len = rd64(zd, 515544) in
              (hdr_rev != rev || obj_cnt < 1 || pg_sz < 1 || pg_sz > 64 || meta_len < 1 || meta_len > 131072) ? (
                let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
              ) : (
                let pages = (obj_cnt + pg_sz - 1) / pg_sz in
                let meta_off = 32 + pages * 24 in
                (meta_off > fsize || meta_len > fsize - meta_off) ? (
                  let _cl = fx_close(fd) in _cl != 999999999 ? (0 - 2) : (0 - 2)
                ) : (
                  let sk = gso_skip_bytes(zd, fd, meta_off - 32) in
                  let rdok = sk == 1 ? gso_read_exact(zd, fd, 589824, meta_len) : 0 in
                  let _cl = fx_close(fd) in
                  (rdok != 1 || _cl == 999999999) ? (0 - 2) : (
                    let zm0 = wr64(zd, 515248, 1) in
                    let zm1 = wr64(zm0, 515256, obj_cnt) in
                    let zm2 = wr64(zm1, 515264, pg_sz) in
                    let zm3 = wr64(zm2, 515272, meta_len) in
                    let zm4 = wr64(zm3, 515296, 589824) in
                    let zm5 = wr64(zm4, 515144, meta_len) in
                    let zm6 = wr64(zm5, 515136, 0) in
                    let zm7 = iterate(step_gso_scan_meta, 131072, zm6) in
                    (rd64(zm7, 515152) == 1 && rd64(zm7, 515160) == 1 && rd64(zm7, 515168) == rev &&
                     rd64(zm7, 515176) == 1 && rd64(zm7, 515184) == 1) ? 1 : (0 - 3)
                  )
                )
              )
            )
          ) : (
            // Plain JSON branch
            let _cp = copy_mem(zd, 589824, 515520, hn) in
            let rem = fsize - hn in
            fsize <= 131072 ? (
              let rdok = rem > 0 ? gso_read_exact(_cp, fd, 589824 + hn, rem) : 1 in
              let _cl = fx_close(fd) in
              (rdok != 1 || _cl == 999999999) ? (0 - 3) : (
                let zp0 = wr64(_cp, 515248, 0) in
                let zp1 = wr64(zp0, 515272, fsize) in
                let zp2 = wr64(zp1, 515296, 589824) in
                let zp3 = wr64(zp2, 515144, fsize) in
                let zp4 = wr64(zp3, 515136, 0) in
                let zp5 = iterate(step_gso_scan_meta, 131072, zp4) in
                (rd64(zp5, 515152) == 1 && rd64(zp5, 515160) == 1 && rd64(zp5, 515168) == rev &&
                 rd64(zp5, 515176) == 1 && rd64(zp5, 515184) == 1) ? 1 : (0 - 3)
              )
            ) : (
              // Large plain JSON > 128 KiB: streaming scan in 64 KiB chunks with 256-byte overlap
              let _z0 = zero_mem(_cp, 524288, 256) in
              let _z1 = copy_mem(_z0, 524288 + 256 - hn, 515520, hn) in
              let _z2 = wr64(_z1, 515008, fd) in
              let _z3 = wr64(_z2, 515080, 0) in
              let _z4 = wr64(_z3, 515272, fsize) in
              let _z5 = iterate(step_gso_stream_chunks, 256, _z4) in
              let _cl = fx_close(fd) in
              (_cl != 999999999 &&
               rd64(_z5, 515152) == 1 && rd64(_z5, 515160) == 1 && rd64(_z5, 515168) == rev &&
               rd64(_z5, 515176) == 1 && rd64(_z5, 515184) == 1) ? 1 : (0 - 3)
            )
          )
        )
      )
    )
  );

// Parse request JSON "anchor" fields (revision, semanticHash, recordHash, genesis)
// Uses 518280(rev), 518040(sh), 518120(rh), 518200(gen), and flags 515160, 515184, 515176, 515152.
effect(mmap)
fn step_gso_parse_req_anc(b:int, i:int) -> int =
  let p = rd64(b, 515136) in
  let ln = rd64(b, 515144) in
  p >= ln ? b : (
    let base = rd64(b, 515296) in
    let c = buf_byte(b, base + p) in
    c != 34 ? wr64(b, 515136, p + 1) : (
      (p + 10 <= ln && gso_eq(b, base + p, 428432, 10) == 1) ? (
        let z0 = gso_skip_ws(wr64(b, 515136, p + 10)) in
        let p1 = rd64(z0, 515136) in
        (p1 < ln && buf_byte(z0, base + p1) == 58) ? (
          let z1 = gso_skip_ws(wr64(z0, 515136, p1 + 1)) in
          let z2 = wr64(z1, 515168, 0) in
          let z3 = iterate(step_gso_parse_dec, 20, z2) in
          wr64(z3, 518280, rd64(z3, 515168))
        ) : wr64(z0, 515136, p + 10)
      ) : (
        (p + 14 <= ln && gso_eq(b, base + p, 428464, 14) == 1) ? (
          let ok = gso_try_hex64_val(b, base, ln, p + 14, 518040) in
          wr64(ok == 1 ? wr64(b, 515184, 1) : b, 515136, p + 14)
        ) : (
          (p + 12 <= ln && gso_eq(b, base + p, 428448, 12) == 1) ? (
            let ok = gso_try_hex64_val(b, base, ln, p + 12, 518120) in
            wr64(ok == 1 ? wr64(b, 515176, 1) : b, 515136, p + 12)
          ) : (
            (p + 9 <= ln && gso_eq(b, base + p, 428480, 9) == 1) ? (
              let ok = gso_try_hex64_val(b, base, ln, p + 9, 518200) in
              wr64(ok == 1 ? wr64(b, 515152, 1) : b, 515136, p + 9)
            ) : wr64(b, 515136, p + 1)
          )
        )
      )
    )
  );

effect(mmap)
fn gso_verify_req_anchor(b:int, req_len:int, head_rev:int) -> int =
  let z0 = wr64(b, 515152, 0) in
  let z1 = wr64(z0, 515160, 0) in
  let z2 = wr64(z1, 515168, 0) in
  let z3 = wr64(z2, 515176, 0) in
  let z4 = wr64(z3, 515184, 0) in
  let z5 = wr64(z4, 515296, 0) in
  let z6 = wr64(z5, 515144, req_len) in
  let z7 = wr64(z6, 515136, 0) in
  let z8 = iterate(step_gso_parse_req_anc, 4096, z7) in
  (rd64(z8, 515160) == 1 && rd64(z8, 515184) == 1 &&
   rd64(z8, 515176) == 1 && rd64(z8, 515152) == 1 &&
   rd64(z8, 518280) == head_rev &&
   wrk_bytes_eq(z8, 518040, 515600, 64) == 1 &&
   wrk_bytes_eq(z8, 518120, 515680, 64) == 1 &&
   wrk_bytes_eq(z8, 518200, 515760, 64) == 1) ? 1 : 0;

// Loads genesis (rev 0) and head (max_rev) anchors into 515760(gen_rh), 515680(head_rh), 515600(head_sh).
// Returns head_rev >= 0 on success, -1 empty commits, -2/-3 corrupt record.
effect(mmap, openat, fstat, read, close)
fn gso_load_live_anchor(b:int) -> int =
  let head_rev = gso_scan_head_rev(b) in
  head_rev < 0 ? (0 - 1) : (
    let grc = gso_read_commit(b, 0, 515760, 515840) in
    grc != 1 ? grc : (
      head_rev == 0 ? (
        let z0 = copy_mem(b, 515680, 515760, 64) in
        let z1 = copy_mem(z0, 515600, 515840, 64) in
        z1 != 999999999 ? 0 : (0 - 1)
      ) : (
        let hrc = gso_read_commit(b, head_rev, 515680, 515600) in
        hrc != 1 ? hrc : head_rev
      )
    )
  );

effect(mmap, write)
fn gso_emit_anchored(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 428032, 56) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z9 = gso_wr_bytes(z8, 428168, 8) in
  put_s(z9, 720896, rd64(z9, 515288));

effect(mmap, write)
fn gso_emit_inspected(b:int, head_rev:int) -> int =
  let is_p = rd64(b, 515248) in
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 428184, 40) in
  let z2 = is_p == 1 ? gso_wr_bytes(z1, 428376, 8) : gso_wr_bytes(z1, 428392, 4) in
  let z3 = gso_wr_bytes(z2, 428232, 33) in
  let z4 = gso_wr_u64(z3, head_rev) in
  let z5 = gso_wr_bytes(z4, 428096, 23) in
  let z6 = gso_wr_bytes(z5, 515600, 64) in
  let z7 = gso_wr_bytes(z6, 428120, 22) in
  let z8 = gso_wr_bytes(z7, 515680, 64) in
  let z9 = gso_wr_bytes(z8, 428144, 19) in
  let za = gso_wr_bytes(z9, 515760, 64) in
  let zb = gso_wr_bytes(za, 428272, 24) in
  let zc = gso_wr_u64(zb, rd64(zb, 515256)) in
  let zd = gso_wr_bytes(zc, 428304, 16) in
  let ze = gso_wr_u64(zd, rd64(zd, 515264)) in
  let zf = gso_wr_bytes(ze, 428328, 22) in
  let zg = gso_wr_u64(zf, rd64(zf, 515272)) in
  let zh = gso_wr_bytes(zg, 428352, 23) in
  put_s(zh, 720896, rd64(zh, 515288));

effect(mmap, openat, fstat, read, write, close)
fn wrk_cmd_inspect_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    put_e(b, 428568, 37) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      put_e(b, 428496, 64) != 999999999 ? 1 : 1
    ) : (
      let o = gso_emit_inspected(b, head_rev) in
      o != 999999999 ? 0 : 1
    )
  );

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

effect(mmap)
fn s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(s256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)
fn init_prp_pool_0(b:int) -> int =
  let w0 = wr64(b, 429056, 7022078772697526319) in
  let w1 = wr64(w0, 429064, 29548) in
  let w2 = wr64(w1, 429072, 7022078772697526319) in
  let w3 = wr64(w2, 429080, 3346294868894774124) in
  let w4 = wr64(w3, 429088, 0) in
  let w5 = wr64(w4, 429096, 7022078772697526319) in
  let w6 = wr64(w5, 429104, 3109740) in
  let w7 = wr64(w6, 429112, 474316237358) in
  let w8 = wr64(w7, 429120, 4189021028785791611) in
  let w9 = wr64(w8, 429128, 8246140857220036386) in
  let w10 = wr64(w9, 429136, 3180223452681302127) in
  let w11 = wr64(w10, 429144, 2482456962322952994) in
  let w12 = wr64(w11, 429152, 8317990660740227642) in
  let w13 = wr64(w12, 429160, 7953752912891634789) in
  let w14 = wr64(w13, 429168, 4189020869821362020) in
  let w15 = wr64(w14, 429176, 34) in
  let w16 = wr64(w15, 429184, 8027775661515090978) in
  let w17 = wr64(w16, 429192, 8531350561545134706) in
  let w18 = wr64(w17, 429200, 16363406360146793) in
  let w19 = wr64(w18, 429208, 7310874250626346109) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_1(b:int) -> int =
  let w0 = wr64(b, 429216, 975336563) in
  let w1 = wr64(w0, 429224, 2685) in
  let w2 = wr64(w1, 429232, 7022364309382498939) in
  let w3 = wr64(w2, 429240, 8080056115514275188) in
  let w4 = wr64(w3, 429248, 2478217241425899378) in
  let w5 = wr64(w4, 429256, 7164770856388790828) in
  let w6 = wr64(w5, 429264, 755232796572807016) in
  let w7 = wr64(w6, 429272, 8531350560016703520) in
  let w8 = wr64(w7, 429280, 2322206415573840745) in
  let w9 = wr64(w8, 429288, 0) in
  let w10 = wr64(w9, 429296, 2314861394662531082) in
  let w11 = wr64(w10, 429304, 7378707516632426530) in
  let w12 = wr64(w11, 429312, 37521809630281) in
  let w13 = wr64(w12, 429320, 175966754) in
  let w14 = wr64(w13, 429328, 8027775661514969927) in
  let w15 = wr64(w14, 429336, 7306930285074129010) in
  let w16 = wr64(w15, 429344, 7309955058905397860) in
  let w17 = wr64(w16, 429352, 7142820508308890721) in
  let w18 = wr64(w17, 429360, 7647240184772326005) in
  let w19 = wr64(w18, 429368, 6998712986654373231) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_2(b:int) -> int =
  let w0 = wr64(b, 429376, 7307502048463840366) in
  let w1 = wr64(w0, 429384, 751654054884614263) in
  let w2 = wr64(w1, 429392, 0) in
  let w3 = wr64(w2, 429400, 2334106421097295433) in
  let w4 = wr64(w3, 429408, 8462952472512590447) in
  let w5 = wr64(w4, 429416, 8028264827789014128) in
  let w6 = wr64(w5, 429424, 7309940795038921333) in
  let w7 = wr64(w6, 429432, 44634894179) in
  let w8 = wr64(w7, 429440, 8367798494427701574) in
  let w9 = wr64(w8, 429448, 7163377007770804335) in
  let w10 = wr64(w9, 429456, 8243117977749974113) in
  let w11 = wr64(w10, 429464, 2329283636998924659) in
  let w12 = wr64(w11, 429472, 8030604370098941815) in
  let w13 = wr64(w12, 429480, 11460607700848) in
  let w14 = wr64(w13, 429488, 3978425819141910832) in
  let w15 = wr64(w14, 429496, 7378413942531504440) in
  let w16 = wr64(w15, 429504, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(mmap)
fn init_prp_pool(b:int) -> int =
  let p0 = init_prp_pool_0(b) in
  let p1 = init_prp_pool_1(b) in
  let p2 = init_prp_pool_2(b) in
  p0 + p1 + p2;

// --- Pure-GS zero-libc work propose atomic write-path (PRP_STR_BASE=429056) ---
// Scratch:
//   753664 = handoffId (64-hex)
//   753728 = proposals_dir cstr
//   754752 = tmp_path cstr
//   756032 = final_path cstr
//   757312 = fnv seed/acc scratch, 757320 = src_off, 757328 = write_rem, 757336 = write_pos, 757344 = write_err, 757352 = write_fd, 757360 = path_dst, 757368 = path_pos

effect(mmap)
fn step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, rd64(b, 772112) + i) in
  let _w = buf_set_byte(b, rd64(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
fn rvc_sha256_domain_to(b:int, tag_le64:int, head_rev:int, req_len:int, dst_off:int) -> int =
  let c = b + 771072 in
  let _h0 = wr64(b, 772096, tag_le64) in
  let _h1 = wr64(_h0, 772104, head_rev) in
  let _i = s256_init(c) in
  let _u1 = sha256_feed_fast(c + (_i & 0), _h1 + 772096, 16) in
  let _u2 = sha256_feed_fast(c + (_u1 & 0), _h1, req_len) in
  let _f = s256_final_hex(c + (_u2 & 0)) in
  let _s0 = wr64(_h1 + (_f & 0), 772112, 771312) in
  let _s1 = wr64(_s0, 772120, dst_off) in
  iterate(step_s256_cp64, 64, _s1);

effect(mmap)
fn prp_compute_handoff_id(b:int, req_len:int, head_rev:int) -> int =
  rvc_sha256_domain_to(b, 4210988188890395495, head_rev, req_len, 753664);

effect(mmap)
fn prp_p_reset(b:int, dst:int) -> int =
  let z0 = wr64(b, 757360, dst) in
  wr64(z0, 757368, 0);

effect(mmap)
fn prp_p_byte(b:int, c:int) -> int =
  let p = rd64(b, 757368) in
  p >= 1200 ? b : (
    let z = buf_set_byte(b, rd64(b, 757360) + p, c & 255) in
    z != 999999999 ? wr64(b, 757368, p + 1) : b
  );

effect(mmap)
fn step_prp_p_bytes(b:int, i:int) -> int =
  prp_p_byte(b, buf_byte(b, rd64(b, 757320) + i));

effect(mmap)
fn prp_p_bytes(b:int, src:int, n:int) -> int =
  let z0 = wr64(b, 757320, src) in
  iterate(step_prp_p_bytes, n, z0);

effect(mmap)
fn prp_p_cstr(b:int, src:int) -> int =
  let n = st_len(b, src) in
  prp_p_bytes(b, src, n);

effect(mmap)
fn prp_build_paths(b:int) -> int =
  // proposals_dir = <store>/proposals
  let a0 = prp_p_reset(b, 753728) in
  let a1 = prp_p_cstr(a0, 436224) in
  let a2 = prp_p_bytes(a1, 429056, 10) in
  let a3 = prp_p_byte(a2, 0) in
  // tmp_path = <store>/proposals/.tmp.<handoffId>.json
  let t0 = prp_p_reset(a3, 754752) in
  let t1 = prp_p_cstr(t0, 436224) in
  let t2 = prp_p_bytes(t1, 429072, 16) in
  let t3 = prp_p_bytes(t2, 753664, 64) in
  let t4 = prp_p_bytes(t3, 429112, 5) in
  let t5 = prp_p_byte(t4, 0) in
  // final_path = <store>/proposals/<handoffId>.json
  let f0 = prp_p_reset(t5, 756032) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, 429096, 11) in
  let f3 = prp_p_bytes(f2, 753664, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap, write)
fn step_prp_write_all(b:int, i:int) -> int =
  let rem = rd64(b, 757328) in
  (rem <= 0 || rd64(b, 757344) != 0) ? b : (
    let pos = rd64(b, 757336) in
    let nw = fx_write(rd64(b, 757352), b + pos, rem) in
    nw <= 0 ? wr64(b, 757344, 1) : (
      let z0 = wr64(b, 757336, pos + nw) in
      wr64(z0, 757328, rem - nw)
    )
  );

effect(mmap, write)
fn prp_write_all(b:int, fd:int, src:int, len:int) -> int =
  let z0 = wr64(b, 757352, fd) in
  let z1 = wr64(z0, 757336, src) in
  let z2 = wr64(z1, 757328, len) in
  let z3 = wr64(z2, 757344, 0) in
  let z4 = iterate(step_prp_write_all, 64, z3) in
  (rd64(z4, 757344) == 0 && rd64(z4, 757328) == 0) ? 1 : 0;

// Atomically persist proposal record:
//   mkdirat(0700) -> openat(O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW, 0600) -> write_all -> fsync -> close -> rename -> dir fsync
effect(mmap, openat, mkdirat, write, fsync, rename, unlinkat, close)
fn prp_persist_atomic(b:int, req_len:int, head_rev:int) -> int =
  let z0 = prp_build_paths(b) in
  (has_dotdot(z0, 753728) != 0 || has_dotdot(z0, 754752) != 0 || has_dotdot(z0, 756032) != 0) ? 0 : (
    let mk = fx_evj_mkdirat(z0 + 753728, 448) in
    (mk != 0 && mk != (0 - 17)) ? 0 : (
      // Check proposals_dir is a real directory (O_DIRECTORY|O_NOFOLLOW)
      let dfd = fx_open_dir(z0 + 753728) in
      dfd < 0 ? 0 : (
        // Build proposal JSON in gso_wr buffer (720896)
        let j0 = gso_wr_reset(z0) in
        let j1 = gso_wr_bytes(j0, 429120, 57) in
        let j2 = gso_wr_bytes(j1, 753664, 64) in
        let j3 = gso_wr_bytes(j2, 429184, 23) in
        let j4 = gso_wr_u64(j3, head_rev) in
        let j5 = gso_wr_bytes(j4, 428096, 23) in
        let j6 = gso_wr_bytes(j5, 515600, 64) in
        let j7 = gso_wr_bytes(j6, 428120, 22) in
        let j8 = gso_wr_bytes(j7, 515680, 64) in
        let j9 = gso_wr_bytes(j8, 428144, 19) in
        let ja = gso_wr_bytes(j9, 515760, 64) in
        let ja_q = gso_wr_byte(ja, 34) in
        let jb = gso_wr_bytes(ja_q, 429208, 12) in
        let jc = req_len <= 16384 ? gso_wr_bytes(jb, 0, req_len) : jb in
        let jd = gso_wr_bytes(jc, 429224, 2) in
        let jlen = rd64(jd, 515288) in
        // Open temp file: O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW = 1|64|128|131072 = 131265, mode 0600 = 384
        let fd = fx_evj_open_rw(jd + 754752, 131265, 384) in
        fd < 0 ? (
          let _cd = fx_close(dfd) in _cd != 999999999 ? 0 : 0
        ) : (
          let wok = prp_write_all(jd, fd, 720896, jlen) in
          let fsy = wok == 1 ? fx_evj_fsync(fd) : (0 - 1) in
          let cl = fx_close(fd) in
          (wok != 1 || fsy != 0 || cl == 999999999) ? (
            let _ul = fx_evj_unlinkat(jd + 754752) in
            let _cd = fx_close(dfd) in
            (_ul + _cd) != 999999999 ? 0 : 0
          ) : (
            let rn = fx_evj_rename(jd + 754752, jd + 756032) in
            let _cd = fx_close(dfd) in
            let dfd2 = rn >= 0 ? fx_open_dir(jd + 753728) : (0 - 1) in
            let dfsy = dfd2 >= 0 ? fx_evj_fsync(dfd2) : (0 - 1) in
            let _cd2 = dfd2 >= 0 ? fx_close(dfd2) : 0 in
            rn < 0 ? (
              let _ul = fx_evj_unlinkat(jd + 754752) in
              (_ul + _cd) != 999999999 ? 0 : 0
            ) : (
              ((dfsy >= 0 || dfsy == (0 - 22)) && (_cd + _cd2) != 999999999) ? 1 : 0
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn prp_emit_proposed(b:int, head_rev:int) -> int =
  let z0 = gso_wr_reset(b) in
  let z1 = gso_wr_bytes(z0, 429232, 56) in
  let z2 = gso_wr_u64(z1, head_rev) in
  let z3 = gso_wr_bytes(z2, 428096, 23) in
  let z4 = gso_wr_bytes(z3, 515600, 64) in
  let z5 = gso_wr_bytes(z4, 428120, 22) in
  let z6 = gso_wr_bytes(z5, 515680, 64) in
  let z7 = gso_wr_bytes(z6, 428144, 19) in
  let z8 = gso_wr_bytes(z7, 515760, 64) in
  let z8q = gso_wr_byte(z8, 34) in
  let z9 = gso_wr_bytes(z8q, 429296, 22) in
  let za = gso_wr_bytes(z9, 753664, 64) in
  let zb = gso_wr_bytes(za, 429320, 4) in
  put_s(zb, 720896, rd64(zb, 515288));

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn wrk_cmd_propose_live(b:int, req_len:int) -> int =
  let head_rev = gso_load_live_anchor(b) in
  head_rev < 0 ? (
    put_e(b, 429400, 37) != 999999999 ? 1 : 1
  ) : (
    gso_verify_req_anchor(b, req_len, head_rev) != 1 ? (
      put_e(b, 429328, 64) != 999999999 ? 1 : 1
    ) : (
      let h = prp_compute_handoff_id(b, req_len, head_rev) in
      prp_persist_atomic(h, req_len, head_rev) != 1 ? (
        put_e(h, 429440, 46) != 999999999 ? 1 : 1
      ) : (
        let o = prp_emit_proposed(h, head_rev) in
        o != 999999999 ? 0 : 1
      )
    )
  );


effect(mmap)
fn init_rvc_pool_0(b:int) -> int =
  let w0 = wr64(b, 429568, 8320230340222612015) in
  let w1 = wr64(w0, 429576, 0) in
  let w2 = wr64(w1, 429584, 8320230340222612015) in
  let w3 = wr64(w2, 429592, 47) in
  let w4 = wr64(w3, 429600, 8320230340222612015) in
  let w5 = wr64(w4, 429608, 51060407545391) in
  let w6 = wr64(w5, 429616, 8390321989971440175) in
  let w7 = wr64(w6, 429624, 115) in
  let w8 = wr64(w7, 429632, 8390321989971440175) in
  let w9 = wr64(w8, 429640, 12147) in
  let w10 = wr64(w9, 429648, 8390321989971440175) in
  let w11 = wr64(w10, 429656, 13071464331620211) in
  let w12 = wr64(w11, 429664, 8319683848551211643) in
  let w13 = wr64(w12, 429672, 7307502048463960610) in
  let w14 = wr64(w13, 429680, 7309942718126646647) in
  let w15 = wr64(w14, 429688, 4189020870106507638) in
  let w16 = wr64(w15, 429696, 34) in
  let w17 = wr64(w16, 429704, 7953758699403750434) in
  let w18 = wr64(w17, 429712, 2479358456530954612) in
  let w19 = wr64(w18, 429720, 8762) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_1(b:int) -> int =
  let w0 = wr64(b, 429728, 8316308364994948130) in
  let w1 = wr64(w0, 429736, 249685765993) in
  let w2 = wr64(w1, 429744, 8245924219001578028) in
  let w3 = wr64(w2, 429752, 7599372962113468962) in
  let w4 = wr64(w3, 429760, 63919556094323) in
  let w5 = wr64(w4, 429768, 8319683848551211643) in
  let w6 = wr64(w5, 429776, 7307502048463960610) in
  let w7 = wr64(w6, 429784, 7953675989863916919) in
  let w8 = wr64(w7, 429792, 2484643539048163427) in
  let w9 = wr64(w8, 429800, 7957695010998478194) in
  let w10 = wr64(w9, 429808, 14882) in
  let w11 = wr64(w10, 429816, 8026661800519019645) in
  let w12 = wr64(w11, 429824, 6573604485099775590) in
  let w13 = wr64(w12, 429832, 7953758699403750493) in
  let w14 = wr64(w13, 429840, 2479358456530954612) in
  let w15 = wr64(w14, 429848, 8762) in
  let w16 = wr64(w15, 429856, 7307502048463957026) in
  let w17 = wr64(w16, 429864, 37633080445303) in
  let w18 = wr64(w17, 429872, 687394) in
  let w19 = wr64(w18, 429880, 8319683848551211643) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_2(b:int) -> int =
  let w0 = wr64(b, 429888, 8098988783378250274) in
  let w1 = wr64(w0, 429896, 7309942718126646644) in
  let w2 = wr64(w1, 429904, 4189020870106507638) in
  let w3 = wr64(w2, 429912, 34) in
  let w4 = wr64(w3, 429920, 8319683848551211643) in
  let w5 = wr64(w4, 429928, 8098988783378250274) in
  let w6 = wr64(w5, 429936, 7309942718126646644) in
  let w7 = wr64(w6, 429944, 4189032028197579126) in
  let w8 = wr64(w7, 429952, 8389750278319186476) in
  let w9 = wr64(w8, 429960, 4189025448170644329) in
  let w10 = wr64(w9, 429968, 34) in
  let w11 = wr64(w10, 429976, 7594585633987898402) in
  let w12 = wr64(w11, 429984, 2484679924669183088) in
  let w13 = wr64(w12, 429992, 7226438354537440626) in
  let w14 = wr64(w13, 430000, 2243106) in
  let w15 = wr64(w14, 430008, 8463496752511724578) in
  let w16 = wr64(w15, 430016, 7305792289362289267) in
  let w17 = wr64(w16, 430024, 9033514014241813616) in
  let w18 = wr64(w17, 430032, 10) in
  let w19 = wr64(w18, 430040, 5293811390629638690) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_3(b:int) -> int =
  let w0 = wr64(b, 430048, 8804) in
  let w1 = wr64(w0, 430056, 7598819836007117602) in
  let w2 = wr64(w1, 430064, 2466321577946466403) in
  let w3 = wr64(w2, 430072, 8245940423039799877) in
  let w4 = wr64(w3, 430080, 8603398620390236267) in
  let w5 = wr64(w4, 430088, 2334102023183623712) in
  let w6 = wr64(w5, 430096, 7598542776302595956) in
  let w7 = wr64(w6, 430104, 7596850692080301171) in
  let w8 = wr64(w7, 430112, 11516626362723) in
  let w9 = wr64(w8, 430120, 8245940423039799877) in
  let w10 = wr64(w9, 430128, 8317990652099108971) in
  let w11 = wr64(w10, 430136, 7956017156253884517) in
  let w12 = wr64(w11, 430144, 8533873931993423975) in
  let w13 = wr64(w12, 430152, 8531350552572423265) in
  let w14 = wr64(w13, 430160, 11425845568873) in
  let w15 = wr64(w14, 430168, 8245940423039799877) in
  let w16 = wr64(w15, 430176, 8317990652099108971) in
  let w17 = wr64(w16, 430184, 8603398620390236261) in
  let w18 = wr64(w17, 430192, 2334116329619288608) in
  let w19 = wr64(w18, 430200, 2334956331002456429) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_4(b:int) -> int =
  let w0 = wr64(b, 430208, 7309462460549853807) in
  let w1 = wr64(w0, 430216, 174351730) in
  let w2 = wr64(w1, 430224, 8245940423039799877) in
  let w3 = wr64(w2, 430232, 8317990652099108971) in
  let w4 = wr64(w3, 430240, 7234307576302018661) in
  let w5 = wr64(w4, 430248, 8318822993961645088) in
  let w6 = wr64(w5, 430256, 7305794561370256233) in
  let w7 = wr64(w6, 430264, 7885649433054179433) in
  let w8 = wr64(w7, 430272, 2948256348857193) in
  let w9 = wr64(w8, 430280, 8245940423039799877) in
  let w10 = wr64(w9, 430288, 8603398620390236267) in
  let w11 = wr64(w10, 430296, 7310309148815483695) in
  let w12 = wr64(w11, 430304, 2338053650694168864) in
  let w13 = wr64(w12, 430312, 7521983764435790189) in
  let w14 = wr64(w13, 430320, 7809651266651582240) in
  let w15 = wr64(w14, 430328, 2661) in
  let w16 = wr64(w15, 430336, 8245940423039799877) in
  let w17 = wr64(w16, 430344, 8603398620390236267) in
  let w18 = wr64(w17, 430352, 7310309148815483695) in
  let w19 = wr64(w18, 430360, 7953674037063412768) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_5(b:int) -> int =
  let w0 = wr64(b, 430368, 7020677651336489059) in
  let w1 = wr64(w0, 430376, 7308324465885667702) in
  let w2 = wr64(w1, 430384, 10) in
  w0 + w1 + w2;

effect(mmap)
fn init_rvc_pool(b:int) -> int =
  let p0 = init_rvc_pool_0(b) in
  let p1 = init_rvc_pool_1(b) in
  let p2 = init_rvc_pool_2(b) in
  let p3 = init_rvc_pool_3(b) in
  let p4 = init_rvc_pool_4(b) in
  let p5 = init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Pure-GS zero-libc work review & compose atomic write-path (RVC_STR_BASE=429568, end=430392) ---
// Scratch:
//   757376 = reviewId (64-hex)
//   757440 = semanticHash (64-hex)
//   757504 = dir_path cstr
//   758528 = tmp_path cstr
//   759808 = final_path cstr
//   761088 = review_path cstr (compose check)
//   762368 = read buffer for review verification (8192 B)
//   770560 = reviewId parse found flag/offset, 770568 = req_len

effect(mmap)
fn rvc_compute_ids(b:int, req_len:int, head_rev:int) -> int =
  let z0 = rvc_sha256_domain_to(b, 4209025504833794919, head_rev, req_len, 757376) in
  rvc_sha256_domain_to(z0, 4208734134269211495, head_rev, req_len, 757440);

effect(mmap)
fn rvc_build_paths(b:int, dir_off:int, dir_len:int, pfx_off:int, pfx_len:int, tmp_off:int, tmp_len:int) -> int =
  let a0 = prp_p_reset(b, 757504) in
  let a1 = prp_p_cstr(a0, 436224) in
  let a2 = prp_p_bytes(a1, dir_off, dir_len) in
  let a3 = prp_p_byte(a2, 0) in
  let t0 = prp_p_reset(a3, 758528) in
  let t1 = prp_p_cstr(t0, 436224) in
  let t2 = prp_p_bytes(t1, tmp_off, tmp_len) in
  let t3 = prp_p_bytes(t2, 757376, 64) in
  let t4 = prp_p_bytes(t3, 429112, 5) in
  let t5 = prp_p_byte(t4, 0) in
  let f0 = prp_p_reset(t5, 759808) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, pfx_off, pfx_len) in
  let f3 = prp_p_bytes(f2, 757376, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap)
fn rvc_build_review_path(b:int) -> int =
  let f0 = prp_p_reset(b, 761088) in
  let f1 = prp_p_cstr(f0, 436224) in
  let f2 = prp_p_bytes(f1, 429584, 9) in
  let f3 = prp_p_bytes(f2, 757376, 64) in
  let f4 = prp_p_bytes(f3, 429112, 5) in
  prp_p_byte(f4, 0);

effect(mmap)
fn rvc_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

// Scratch for rvc iterate helpers:
//   770560 = check/copy src_off, 770568 = copy dst_off, 770576 = check ok flag
//   770584 = ws pos, 770592 = ws lim, 770600 = ws done
//   770608 = scan lim, 770616 = scan lit_off, 770624 = scan lit_len, 770632 = scan dst_off, 770640 = scan found, 770648 = scan pos

effect(mmap)
fn step_rvc_check_hex64(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 770560) + i) in
  rvc_is_hex_lower(c) == 1 ? b : wr64(b, 770576, 0);

effect(mmap)
fn rvc_check_hex64(b:int, off:int) -> int =
  let z0 = wr64(b, 770560, off) in
  let z1 = wr64(z0, 770576, 1) in
  let z2 = iterate(step_rvc_check_hex64, 64, z1) in
  rd64(z2, 770576);

effect(mmap)
fn step_rvc_copy64(b:int, i:int) -> int =
  let v = buf_byte(b, rd64(b, 770560) + i) in
  let _w = buf_set_byte(b, rd64(b, 770568) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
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
