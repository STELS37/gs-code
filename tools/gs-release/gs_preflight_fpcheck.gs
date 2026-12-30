/// Pure zero-libc GS Wave-1 prototype replacing /usr/local/bin/gs-precommit-preflight
/// and /usr/local/bin/gs-selfhost-fp-check (Goal #4 Dogfooding, salt 296270).
/// Usage:
///   gs_wave1 fp-check [--strict] [--root=<dir>]
///   gs_wave1 preflight [--sync-only|--passport-check|--run-hook]

/// Store 64-bit little-endian value v at buf+off.
effect(mmap) fn w1_put64(buf:int, off:int, v:int) -> int =
  let u0 = buf_set_byte(buf, off, v & 255) + buf_set_byte(buf, off + 1, (v >> 8) & 255) +
           buf_set_byte(buf, off + 2, (v >> 16) & 255) + buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  let u1 = buf_set_byte(buf, off + 4, (v >> 32) & 255) + buf_set_byte(buf, off + 5, (v >> 40) & 255) +
           buf_set_byte(buf, off + 6, (v >> 48) & 255) + buf_set_byte(buf, off + 7, (v >> 56) & 255) in
  (u0 + u1) & 0;

/// Step function measuring NUL-terminated string length up to cap.
effect(mmap) fn w1_strlen_step(acc:int, i:int, p:int) -> int =
  acc != (0 - 1) ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));

/// Return length of NUL-terminated string at p, bounded by cap.
effect(mmap) fn w1_strlen(p:int, cap:int) -> int =
  let r = iterate(w1_strlen_step, cap, 0 - 1, p) in
  r < 0 ? cap : r;

/// Step function checking exact byte equality between two slices stored in st[0], st[8].
effect(mmap) fn w1_eq_step(ok:int, i:int, st:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf_u64(st, 0), i) == buf_byte(buf_u64(st, 8), i) ? 1 : 0);

/// Return 1 if byte slices (p1, l1) and (p2, l2) are identical, else 0.
effect(mmap) fn w1_eq(p1:int, l1:int, p2:int, l2:int, sc:int) -> int =
  l1 != l2 ? 0 : (
    l1 <= 0 ? 1 : (
      let u = w1_put64(sc, 0, p1) + w1_put64(sc, 8, p2) in
      iterate(w1_eq_step, l1, 1 + (u & 0), sc)
    )
  );

/// Return 1 if slice (p1, l1) starts with prefix (p2, l2).
effect(mmap) fn w1_starts(p1:int, l1:int, p2:int, l2:int, sc:int) -> int =
  l1 < l2 ? 0 : w1_eq(p1, l2, p2, l2, sc);

/// Step function copying bytes from st[0] to st[8].
effect(mmap) fn w1_cpy_step(acc:int, i:int, st:int) -> int =
  acc + buf_set_byte(buf_u64(st, 8), i, buf_byte(buf_u64(st, 0), i));

/// Copy n bytes from src into dst and return 0.
effect(mmap) fn w1_memcpy(dst:int, src:int, n:int, sc:int) -> int =
  n <= 0 ? 0 : (
    let u = w1_put64(sc, 0, src) + w1_put64(sc, 8, dst) in
    iterate(w1_cpy_step, n, 0 + (u & 0), sc) & 0
  );

/// Check whether slice (hay, hlen) contains needle (ndl, nlen) starting at pos.
effect(mmap) fn w1_find_step(found:int, pos:int, st:int) -> int =
  found != 0 ? found : (
    let hay = buf_u64(st, 0) in let ndl = buf_u64(st, 8) in
    let nlen = buf_u64(st, 16) in let sc = buf_u64(st, 24) in
    w1_eq(hay + pos, nlen, ndl, nlen, sc) == 1 ? 1 : 0
  );

/// Return 1 if haystack (hay, hlen) contains needle (ndl, nlen).
effect(mmap) fn w1_contains(hay:int, hlen:int, ndl:int, nlen:int, sc:int) -> int =
  (nlen <= 0 || hlen < nlen) ? 0 : (
    let u = w1_put64(sc, 0, hay) + w1_put64(sc, 8, ndl) +
            w1_put64(sc, 16, nlen) + w1_put64(sc, 24, sc + 32) in
    iterate(w1_find_step, hlen - nlen + 1, 0 + (u & 0), sc)
  );

/// Strip trailing CR/LF/space/tab bytes from slice (buf, len).
effect(mmap) fn w1_trim_step(n:int, idx:int, buf:int) -> int =
  n <= 0 ? 0 : (
    let b = buf_byte(buf, n - 1) in
    (b == 10 || b == 13 || b == 32 || b == 9) ? (n - 1) : n
  );

/// Return trimmed length of buffer without trailing whitespace.
effect(mmap) fn w1_trim_end(buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(w1_trim_step, n, n, buf);

/// Read 32-bit little-endian integer from buf+off.
effect(mmap) fn w1_rd32(buf:int, off:int) -> int =
  buf_byte(buf, off) | (buf_byte(buf, off + 1) << 8) |
  (buf_byte(buf, off + 2) << 16) | (buf_byte(buf, off + 3) << 24);

/// Write NUL-terminated "/dev/null" at p and return p.
effect(mmap) fn w1_s_devnull(p:int) -> int =
  let u = buf_set_byte(p,0,47)+buf_set_byte(p,1,100)+buf_set_byte(p,2,101)+buf_set_byte(p,3,118)+buf_set_byte(p,4,47)+
          buf_set_byte(p,5,110)+buf_set_byte(p,6,117)+buf_set_byte(p,7,108)+buf_set_byte(p,8,108)+buf_set_byte(p,9,0) in
  p + (u & 0);

/// Write NUL-terminated "fp-check" at p and return p.
effect(mmap) fn w1_s_fpcheck(p:int) -> int =
  let u = buf_set_byte(p,0,102)+buf_set_byte(p,1,112)+buf_set_byte(p,2,45)+buf_set_byte(p,3,99)+
          buf_set_byte(p,4,104)+buf_set_byte(p,5,101)+buf_set_byte(p,6,99)+buf_set_byte(p,7,107)+buf_set_byte(p,8,0) in
  p + (u & 0);

/// Write NUL-terminated "preflight" at p and return p.
effect(mmap) fn w1_s_preflight(p:int) -> int =
  let u = buf_set_byte(p,0,112)+buf_set_byte(p,1,114)+buf_set_byte(p,2,101)+buf_set_byte(p,3,102)+buf_set_byte(p,4,108)+
          buf_set_byte(p,5,105)+buf_set_byte(p,6,103)+buf_set_byte(p,7,104)+buf_set_byte(p,8,116)+buf_set_byte(p,9,0) in
  p + (u & 0);

/// Write NUL-terminated "--strict" at p and return p.
effect(mmap) fn w1_s_strict(p:int) -> int =
  let u = buf_set_byte(p,0,45)+buf_set_byte(p,1,45)+buf_set_byte(p,2,115)+buf_set_byte(p,3,116)+
          buf_set_byte(p,4,114)+buf_set_byte(p,5,105)+buf_set_byte(p,6,99)+buf_set_byte(p,7,116)+buf_set_byte(p,8,0) in
  p + (u & 0);

/// Write NUL-terminated "--root=" at p and return p.
effect(mmap) fn w1_s_root_eq(p:int) -> int =
  let u = buf_set_byte(p,0,45)+buf_set_byte(p,1,45)+buf_set_byte(p,2,114)+buf_set_byte(p,3,111)+
          buf_set_byte(p,4,111)+buf_set_byte(p,5,116)+buf_set_byte(p,6,61)+buf_set_byte(p,7,0) in
  p + (u & 0);

/// Write NUL-terminated "/opt/gs-code-live" at p and return p.
effect(mmap) fn w1_s_live(p:int) -> int =
  let u0 = buf_set_byte(p,0,47)+buf_set_byte(p,1,111)+buf_set_byte(p,2,112)+buf_set_byte(p,3,116)+buf_set_byte(p,4,47)+
           buf_set_byte(p,5,103)+buf_set_byte(p,6,115)+buf_set_byte(p,7,45)+buf_set_byte(p,8,99)+buf_set_byte(p,9,111) in
  let u1 = buf_set_byte(p,10,100)+buf_set_byte(p,11,101)+buf_set_byte(p,12,45)+buf_set_byte(p,13,108)+buf_set_byte(p,14,105)+
           buf_set_byte(p,15,118)+buf_set_byte(p,16,101)+buf_set_byte(p,17,0) in
  p + ((u0 + u1) & 0);

/// Write NUL-terminated "/usr/local/libexec/gs/gs_selfhost_fp_cache.elf" at p and return p.
effect(mmap) fn w1_s_cbin(p:int) -> int =
  let u0 = buf_set_byte(p,0,47)+buf_set_byte(p,1,117)+buf_set_byte(p,2,115)+buf_set_byte(p,3,114)+buf_set_byte(p,4,47)+
           buf_set_byte(p,5,108)+buf_set_byte(p,6,111)+buf_set_byte(p,7,99)+buf_set_byte(p,8,97)+buf_set_byte(p,9,108)+
           buf_set_byte(p,10,47)+buf_set_byte(p,11,108)+buf_set_byte(p,12,105)+buf_set_byte(p,13,98)+buf_set_byte(p,14,101)+buf_set_byte(p,15,120) in
  let u1 = buf_set_byte(p,16,101)+buf_set_byte(p,17,99)+buf_set_byte(p,18,47)+buf_set_byte(p,19,103)+buf_set_byte(p,20,115)+
           buf_set_byte(p,21,47)+buf_set_byte(p,22,103)+buf_set_byte(p,23,115)+buf_set_byte(p,24,95)+buf_set_byte(p,25,115)+
           buf_set_byte(p,26,101)+buf_set_byte(p,27,108)+buf_set_byte(p,28,102)+buf_set_byte(p,29,104)+buf_set_byte(p,30,111)+buf_set_byte(p,31,115) in
  let u2 = buf_set_byte(p,32,116)+buf_set_byte(p,33,95)+buf_set_byte(p,34,102)+buf_set_byte(p,35,112)+buf_set_byte(p,36,95)+
           buf_set_byte(p,37,99)+buf_set_byte(p,38,97)+buf_set_byte(p,39,99)+buf_set_byte(p,40,104)+buf_set_byte(p,41,101)+
           buf_set_byte(p,42,46)+buf_set_byte(p,43,101)+buf_set_byte(p,44,108)+buf_set_byte(p,45,102)+buf_set_byte(p,46,0) in
  p + ((u0 + u1 + u2) & 0);

/// Write NUL-terminated "/usr/local/bin/gs-seed" at p and return p.
effect(mmap) fn w1_s_seed(p:int) -> int =
  let u0 = buf_set_byte(p,0,47)+buf_set_byte(p,1,117)+buf_set_byte(p,2,115)+buf_set_byte(p,3,114)+buf_set_byte(p,4,47)+
           buf_set_byte(p,5,108)+buf_set_byte(p,6,111)+buf_set_byte(p,7,99)+buf_set_byte(p,8,97)+buf_set_byte(p,9,108)+
           buf_set_byte(p,10,47)+buf_set_byte(p,11,98) in
  let u1 = buf_set_byte(p,12,105)+buf_set_byte(p,13,110)+buf_set_byte(p,14,47)+buf_set_byte(p,15,103)+buf_set_byte(p,16,115)+
           buf_set_byte(p,17,45)+buf_set_byte(p,18,115)+buf_set_byte(p,19,101)+buf_set_byte(p,20,101)+buf_set_byte(p,21,100)+buf_set_byte(p,22,0) in
  p + ((u0 + u1) & 0);

/// Write NUL-terminated "--fixed-point" at p and return p.
effect(mmap) fn w1_s_fpflag(p:int) -> int =
  let u = buf_set_byte(p,0,45)+buf_set_byte(p,1,45)+buf_set_byte(p,2,102)+buf_set_byte(p,3,105)+buf_set_byte(p,4,120)+
          buf_set_byte(p,5,101)+buf_set_byte(p,6,100)+buf_set_byte(p,7,45)+buf_set_byte(p,8,112)+buf_set_byte(p,9,111)+
          buf_set_byte(p,10,105)+buf_set_byte(p,11,110)+buf_set_byte(p,12,116)+buf_set_byte(p,13,0) in
  p + (u & 0);

/// Write NUL-terminated "FP_CACHE_HIT" at p and return p.
effect(mmap) fn w1_s_hit(p:int) -> int =
  let u = buf_set_byte(p,0,70)+buf_set_byte(p,1,80)+buf_set_byte(p,2,95)+buf_set_byte(p,3,67)+buf_set_byte(p,4,65)+
          buf_set_byte(p,5,67)+buf_set_byte(p,6,72)+buf_set_byte(p,7,69)+buf_set_byte(p,8,95)+buf_set_byte(p,9,72)+
          buf_set_byte(p,10,73)+buf_set_byte(p,11,84)+buf_set_byte(p,12,0) in
  p + (u & 0);

/// Write NUL-terminated "FP_CACHE_COLD_WRITTEN" at p and return p.
effect(mmap) fn w1_s_cold(p:int) -> int =
  let u0 = buf_set_byte(p,0,70)+buf_set_byte(p,1,80)+buf_set_byte(p,2,95)+buf_set_byte(p,3,67)+buf_set_byte(p,4,65)+
           buf_set_byte(p,5,67)+buf_set_byte(p,6,72)+buf_set_byte(p,7,69)+buf_set_byte(p,8,95)+buf_set_byte(p,9,67)+buf_set_byte(p,10,79) in
  let u1 = buf_set_byte(p,11,76)+buf_set_byte(p,12,68)+buf_set_byte(p,13,95)+buf_set_byte(p,14,87)+buf_set_byte(p,15,82)+
           buf_set_byte(p,16,73)+buf_set_byte(p,17,84)+buf_set_byte(p,18,84)+buf_set_byte(p,19,69)+buf_set_byte(p,20,78)+buf_set_byte(p,21,0) in
  p + ((u0 + u1) & 0);

/// Write NUL-terminated "FP_CACHE_FAIL" at p and return p.
effect(mmap) fn w1_s_fail(p:int) -> int =
  let u = buf_set_byte(p,0,70)+buf_set_byte(p,1,80)+buf_set_byte(p,2,95)+buf_set_byte(p,3,67)+buf_set_byte(p,4,65)+
          buf_set_byte(p,5,67)+buf_set_byte(p,6,72)+buf_set_byte(p,7,69)+buf_set_byte(p,8,95)+buf_set_byte(p,9,70)+
          buf_set_byte(p,10,65)+buf_set_byte(p,11,73)+buf_set_byte(p,12,76)+buf_set_byte(p,13,0) in
  p + (u & 0);

/// Write NUL-terminated "ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5" at p and return p.
effect(mmap) fn w1_s_zdep(p:int) -> int =
  let u0 = buf_set_byte(p,0,90)+buf_set_byte(p,1,69)+buf_set_byte(p,2,82)+buf_set_byte(p,3,79)+buf_set_byte(p,4,95)+
           buf_set_byte(p,5,68)+buf_set_byte(p,6,69)+buf_set_byte(p,7,80)+buf_set_byte(p,8,69)+buf_set_byte(p,9,78)+
           buf_set_byte(p,10,68)+buf_set_byte(p,11,69)+buf_set_byte(p,12,78)+buf_set_byte(p,13,67) in
  let u1 = buf_set_byte(p,14,89)+buf_set_byte(p,15,95)+buf_set_byte(p,16,83)+buf_set_byte(p,17,69)+buf_set_byte(p,18,76)+
           buf_set_byte(p,19,70)+buf_set_byte(p,20,72)+buf_set_byte(p,21,79)+buf_set_byte(p,22,83)+buf_set_byte(p,23,84)+
           buf_set_byte(p,24,95)+buf_set_byte(p,25,66)+buf_set_byte(p,26,79)+buf_set_byte(p,27,79) in
  let u2 = buf_set_byte(p,28,84)+buf_set_byte(p,29,83)+buf_set_byte(p,30,84)+buf_set_byte(p,31,82)+buf_set_byte(p,32,65)+
           buf_set_byte(p,33,80)+buf_set_byte(p,34,95)+buf_set_byte(p,35,79)+buf_set_byte(p,36,75)+buf_set_byte(p,37,32)+
           buf_set_byte(p,38,53)+buf_set_byte(p,39,47)+buf_set_byte(p,40,53)+buf_set_byte(p,41,0) in
  p + ((u0 + u1 + u2) & 0);

/// Write NUL-terminated "/.gs-cache/selfhost-fp.key" at p and return p.
effect(mmap) fn w1_s_krel(p:int) -> int =
  let u0 = buf_set_byte(p,0,47)+buf_set_byte(p,1,46)+buf_set_byte(p,2,103)+buf_set_byte(p,3,115)+buf_set_byte(p,4,45)+
           buf_set_byte(p,5,99)+buf_set_byte(p,6,97)+buf_set_byte(p,7,99)+buf_set_byte(p,8,104)+buf_set_byte(p,9,101)+
           buf_set_byte(p,10,47)+buf_set_byte(p,11,115)+buf_set_byte(p,12,101) in
  let u1 = buf_set_byte(p,13,108)+buf_set_byte(p,14,102)+buf_set_byte(p,15,104)+buf_set_byte(p,16,111)+buf_set_byte(p,17,115)+
           buf_set_byte(p,18,116)+buf_set_byte(p,19,45)+buf_set_byte(p,20,102)+buf_set_byte(p,21,112)+buf_set_byte(p,22,46)+
           buf_set_byte(p,23,107)+buf_set_byte(p,24,101)+buf_set_byte(p,25,121)+buf_set_byte(p,26,0) in
  p + ((u0 + u1) & 0);

/// Write NUL-terminated "/.gs-cache/selfhost-fp.key.prev" at p and return p.
effect(mmap) fn w1_s_prel(p:int) -> int =
  let u0 = w1_s_krel(p) in
  let u1 = buf_set_byte(p,26,46)+buf_set_byte(p,27,112)+buf_set_byte(p,28,114)+buf_set_byte(p,29,101)+buf_set_byte(p,30,118)+buf_set_byte(p,31,0) in
  p + ((u0 + u1) & 0);

/// Write NUL-terminated "--passport-check" at p and return p.
effect(mmap) fn w1_s_ppflag(p:int) -> int =
  let u0 = buf_set_byte(p,0,45)+buf_set_byte(p,1,45)+buf_set_byte(p,2,112)+buf_set_byte(p,3,97)+buf_set_byte(p,4,115)+buf_set_byte(p,5,115)+buf_set_byte(p,6,112)+buf_set_byte(p,7,111) in
  let u1 = buf_set_byte(p,8,114)+buf_set_byte(p,9,116)+buf_set_byte(p,10,45)+buf_set_byte(p,11,99)+buf_set_byte(p,12,104)+buf_set_byte(p,13,101)+buf_set_byte(p,14,99)+buf_set_byte(p,15,107)+buf_set_byte(p,16,0) in
  p + ((u0 + u1) & 0);

/// Write NUL-terminated "--sync-only" at p and return p.
effect(mmap) fn w1_s_syncflag(p:int) -> int =
  let u = buf_set_byte(p,0,45)+buf_set_byte(p,1,45)+buf_set_byte(p,2,115)+buf_set_byte(p,3,121)+buf_set_byte(p,4,110)+buf_set_byte(p,5,99)+
          buf_set_byte(p,6,45)+buf_set_byte(p,7,111)+buf_set_byte(p,8,110)+buf_set_byte(p,9,108)+buf_set_byte(p,10,121)+buf_set_byte(p,11,0) in
  p + (u & 0);

/// Write NUL-terminated "sync" at p and return p.
effect(mmap) fn w1_s_sync(p:int) -> int =
  let u = buf_set_byte(p,0,115)+buf_set_byte(p,1,121)+buf_set_byte(p,2,110)+buf_set_byte(p,3,99)+buf_set_byte(p,4,0) in
  p + (u & 0);

/// Write NUL-terminated "check" at p and return p.
effect(mmap) fn w1_s_check(p:int) -> int =
  let u = buf_set_byte(p,0,99)+buf_set_byte(p,1,104)+buf_set_byte(p,2,101)+buf_set_byte(p,3,99)+buf_set_byte(p,4,107)+buf_set_byte(p,5,0) in
  p + (u & 0);

/// Write NUL-terminated "--roadmap-convergence-guard" at p and return p.
effect(mmap) fn w1_s_rmg(p:int) -> int =
  let u0 = buf_set_byte(p,0,45)+buf_set_byte(p,1,45)+buf_set_byte(p,2,114)+buf_set_byte(p,3,111)+buf_set_byte(p,4,97)+buf_set_byte(p,5,100)+buf_set_byte(p,6,109)+buf_set_byte(p,7,97)+buf_set_byte(p,8,112) in
  let u1 = buf_set_byte(p,9,45)+buf_set_byte(p,10,99)+buf_set_byte(p,11,111)+buf_set_byte(p,12,110)+buf_set_byte(p,13,118)+buf_set_byte(p,14,101)+buf_set_byte(p,15,114)+buf_set_byte(p,16,103)+buf_set_byte(p,17,101) in
  let u2 = buf_set_byte(p,18,110)+buf_set_byte(p,19,99)+buf_set_byte(p,20,101)+buf_set_byte(p,21,45)+buf_set_byte(p,22,103)+buf_set_byte(p,23,117)+buf_set_byte(p,24,97)+buf_set_byte(p,25,114)+buf_set_byte(p,26,100)+buf_set_byte(p,27,0) in
  p + ((u0 + u1 + u2) & 0);

/// Write NUL-terminated "/usr/local/libexec/gs/gs_atlas.elf" at p and return p.
effect(mmap) fn w1_s_atlas(p:int) -> int =
  let u0 = buf_set_byte(p,0,47)+buf_set_byte(p,1,117)+buf_set_byte(p,2,115)+buf_set_byte(p,3,114)+buf_set_byte(p,4,47)+buf_set_byte(p,5,108)+buf_set_byte(p,6,111)+buf_set_byte(p,7,99)+buf_set_byte(p,8,97)+buf_set_byte(p,9,108) in
  let u1 = buf_set_byte(p,10,47)+buf_set_byte(p,11,108)+buf_set_byte(p,12,105)+buf_set_byte(p,13,98)+buf_set_byte(p,14,101)+buf_set_byte(p,15,120)+buf_set_byte(p,16,101)+buf_set_byte(p,17,99)+buf_set_byte(p,18,47)+buf_set_byte(p,19,103)+buf_set_byte(p,20,115)+buf_set_byte(p,21,47) in
  let u2 = buf_set_byte(p,22,103)+buf_set_byte(p,23,115)+buf_set_byte(p,24,95)+buf_set_byte(p,25,97)+buf_set_byte(p,26,116)+buf_set_byte(p,27,108)+buf_set_byte(p,28,97)+buf_set_byte(p,29,115)+buf_set_byte(p,30,46)+buf_set_byte(p,31,101)+buf_set_byte(p,32,108)+buf_set_byte(p,33,102)+buf_set_byte(p,34,0) in
  p + ((u0 + u1 + u2) & 0);

/// Write NUL-terminated "/usr/local/libexec/gs/gs_passport_integrity.elf" at p and return p.
effect(mmap) fn w1_s_pi(p:int) -> int =
  let u0 = buf_set_byte(p,0,47)+buf_set_byte(p,1,117)+buf_set_byte(p,2,115)+buf_set_byte(p,3,114)+buf_set_byte(p,4,47)+buf_set_byte(p,5,108)+buf_set_byte(p,6,111)+buf_set_byte(p,7,99)+buf_set_byte(p,8,97)+buf_set_byte(p,9,108)+buf_set_byte(p,10,47)+buf_set_byte(p,11,108) in
  let u1 = buf_set_byte(p,12,105)+buf_set_byte(p,13,98)+buf_set_byte(p,14,101)+buf_set_byte(p,15,120)+buf_set_byte(p,16,101)+buf_set_byte(p,17,99)+buf_set_byte(p,18,47)+buf_set_byte(p,19,103)+buf_set_byte(p,20,115)+buf_set_byte(p,21,47)+buf_set_byte(p,22,103)+buf_set_byte(p,23,115) in
  let u2 = buf_set_byte(p,24,95)+buf_set_byte(p,25,112)+buf_set_byte(p,26,97)+buf_set_byte(p,27,115)+buf_set_byte(p,28,115)+buf_set_byte(p,29,112)+buf_set_byte(p,30,111)+buf_set_byte(p,31,114)+buf_set_byte(p,32,116)+buf_set_byte(p,33,95)+buf_set_byte(p,34,105)+buf_set_byte(p,35,110) in
  let u3 = buf_set_byte(p,36,116)+buf_set_byte(p,37,101)+buf_set_byte(p,38,103)+buf_set_byte(p,39,114)+buf_set_byte(p,40,105)+buf_set_byte(p,41,116)+buf_set_byte(p,42,121)+buf_set_byte(p,43,46)+buf_set_byte(p,44,101)+buf_set_byte(p,45,108)+buf_set_byte(p,46,102)+buf_set_byte(p,47,0) in
  p + ((u0 + u1 + u2 + u3) & 0);

/// Write NUL-terminated "apps/pure-gs/gs.projects.jsonl" at p and return p.
effect(mmap) fn w1_s_proj(p:int) -> int =
  let u0 = buf_set_byte(p,0,97)+buf_set_byte(p,1,112)+buf_set_byte(p,2,112)+buf_set_byte(p,3,115)+buf_set_byte(p,4,47)+buf_set_byte(p,5,112)+buf_set_byte(p,6,117)+buf_set_byte(p,7,114)+buf_set_byte(p,8,101)+buf_set_byte(p,9,45)+buf_set_byte(p,10,103)+buf_set_byte(p,11,115) in
  let u1 = buf_set_byte(p,12,47)+buf_set_byte(p,13,103)+buf_set_byte(p,14,115)+buf_set_byte(p,15,46)+buf_set_byte(p,16,112)+buf_set_byte(p,17,114)+buf_set_byte(p,18,111)+buf_set_byte(p,19,106)+buf_set_byte(p,20,101)+buf_set_byte(p,21,99)+buf_set_byte(p,22,116)+buf_set_byte(p,23,115) in
  let u2 = buf_set_byte(p,24,46)+buf_set_byte(p,25,106)+buf_set_byte(p,26,115)+buf_set_byte(p,27,111)+buf_set_byte(p,28,110)+buf_set_byte(p,29,108)+buf_set_byte(p,30,0) in
  p + ((u0 + u1 + u2) & 0);

/// Write NUL-terminated "evolution/atlas-roadmap.tsv" at p and return p.
effect(mmap) fn w1_s_rmtsv(p:int) -> int =
  let u0 = buf_set_byte(p,0,101)+buf_set_byte(p,1,118)+buf_set_byte(p,2,111)+buf_set_byte(p,3,108)+buf_set_byte(p,4,117)+buf_set_byte(p,5,116)+buf_set_byte(p,6,105)+buf_set_byte(p,7,111)+buf_set_byte(p,8,110)+buf_set_byte(p,9,47) in
  let u1 = buf_set_byte(p,10,97)+buf_set_byte(p,11,116)+buf_set_byte(p,12,108)+buf_set_byte(p,13,97)+buf_set_byte(p,14,115)+buf_set_byte(p,15,45)+buf_set_byte(p,16,114)+buf_set_byte(p,17,111)+buf_set_byte(p,18,97)+buf_set_byte(p,19,100) in
  let u2 = buf_set_byte(p,20,109)+buf_set_byte(p,21,97)+buf_set_byte(p,22,112)+buf_set_byte(p,23,46)+buf_set_byte(p,24,116)+buf_set_byte(p,25,115)+buf_set_byte(p,26,118)+buf_set_byte(p,27,0) in
  p + ((u0 + u1 + u2) & 0);

/// Write NUL-terminated "evolution/atlas-boot.txt" at p and return p.
effect(mmap) fn w1_s_boot(p:int) -> int =
  let u0 = buf_set_byte(p,0,101)+buf_set_byte(p,1,118)+buf_set_byte(p,2,111)+buf_set_byte(p,3,108)+buf_set_byte(p,4,117)+buf_set_byte(p,5,116)+buf_set_byte(p,6,105)+buf_set_byte(p,7,111)+buf_set_byte(p,8,110)+buf_set_byte(p,9,47) in
  let u1 = buf_set_byte(p,10,97)+buf_set_byte(p,11,116)+buf_set_byte(p,12,108)+buf_set_byte(p,13,97)+buf_set_byte(p,14,115)+buf_set_byte(p,15,45)+buf_set_byte(p,16,98)+buf_set_byte(p,17,111)+buf_set_byte(p,18,111)+buf_set_byte(p,19,116)+buf_set_byte(p,20,46)+buf_set_byte(p,21,116)+buf_set_byte(p,22,120)+buf_set_byte(p,23,116)+buf_set_byte(p,24,0) in
  p + ((u0 + u1) & 0);

/// Check if path is readable via O_RDONLY|O_NOFOLLOW (131072).
effect(mmap, fs_ro, close) fn w1_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

/// Loop step reading stdout bytes from pipe fd stored in st[0] into buf at st[8] up to cap st[16].
effect(mmap, read) fn w1_drain_step(tot:int, iter:int, st:int) -> int =
  let fd = buf_u64(st, 0) in let buf = buf_u64(st, 8) in
  let cap = buf_u64(st, 16) in let done = buf_u64(st, 24) in
  (done != 0 || tot >= cap) ? tot : (
    let r = sys_read(fd, buf + tot, cap - tot) in
    r <= 0 ? (let u = w1_put64(st, 24, 1) in tot + (u & 0)) : (tot + r)
  );

/// Run executable at path with argv array and empty envp, capturing stdout into outbuf (cap).
/// Returns (exit_code << 32) | out_len.
effect(mmap, fs_ro, read, write, close, proc, exit_group) fn w1_run_cap(path:int, av:int, outbuf:int, cap:int, sc:int) -> int =
  let fds = sc + 64 in
  let pr = sys_pipe2(fds, 0) in
  pr < 0 ? (127 << 32) : (
    let rfd = w1_rd32(fds, 0) in let wfd = w1_rd32(fds, 4) in
    let ep = sc + 80 in let ue = w1_put64(ep, 0, 0) in
    let pid = sys_fork() in
    pid < 0 ? (let c0 = sys_close(rfd) in let c1 = sys_close(wfd) in (127 << 32) + ((c0 + c1 + ue) & 0)) :
    pid == 0 ? (
      let cr = sys_close(rfd) in
      let d1 = sys_dup2(wfd, 1) in
      let nfd = sys_openat(0 - 100, w1_s_devnull(sc + 256), 131073, 0) in
      let d2 = nfd >= 0 ? sys_dup2(nfd, 2) : 0 in
      let cn = nfd >= 0 ? sys_close(nfd) : 0 in
      let cw = sys_close(wfd) in
      let ex = sys_execve(path, av, ep + ((cr + d1 + d2 + cn + cw + ue) & 0)) in
      sys_exit(127 + (ex & 0))
    ) : (
      let cw = sys_close(wfd) in
      let st = sc + 128 in
      let us = w1_put64(st, 0, rfd) + w1_put64(st, 8, outbuf) +
               w1_put64(st, 16, cap) + w1_put64(st, 24, 0) in
      let nread = iterate(w1_drain_step, 128, 0 + ((cw + us) & 0), st) in
      let cr = sys_close(rfd) in
      let stp = sc + 96 in
      let wr = sys_wait4(pid, stp, 0, 0) in
      let wst = w1_rd32(stp, 0) in
      let exc = (wr < 0) ? 127 : ((wst & 127) == 0 ? ((wst >> 8) & 255) : 127) in
      (exc << 32) | ((nread + (cr & 0)) & 4294967295)
    )
  );

/// Run executable at path with argv array and empty envp, inheriting stdout/stderr.
effect(mmap, proc, exit_group) fn w1_run_inh(path:int, av:int, sc:int) -> int =
  let ep = sc + 80 in let ue = w1_put64(ep, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? (127 + (ue & 0)) :
  pid == 0 ? (
    let ex = sys_execve(path, av, ep + (ue & 0)) in
    sys_exit(127 + (ex & 0))
  ) : (
    let stp = sc + 96 in
    let wr = sys_wait4(pid, stp, 0, 0) in
    let wst = w1_rd32(stp, 0) in
    wr < 0 ? 127 : ((wst & 127) == 0 ? ((wst >> 8) & 255) : 127)
  );

/// Join prefix a and suffix b NUL-terminated into dst. Returns 0.
effect(mmap) fn w1_join2(dst:int, a:int, b:int, sc:int) -> int =
  let al = w1_strlen(a, 512) in let bl = w1_strlen(b, 512) in
  let u0 = w1_memcpy(dst, a, al, sc) in
  let u1 = w1_memcpy(dst + al, b, bl, sc) in
  let u2 = buf_set_byte(dst, al + bl, 0) in
  (u0 + u1 + u2) & 0;

/// Step scanning fp-check argv starting at index st[0].
effect(mmap) fn w1_fp_arg_step(acc:int, i:int, st:int) -> int =
  let err = buf_u64(st, 32) in
  err != 0 ? acc : (
    let idx = buf_u64(st, 0) + i in
    let p = cli_argv_ptr(idx) in
    let n = w1_strlen(p, 512) in
    let sc = buf_u64(st, 24) in
    let tok = sc + 128 in
    w1_eq(p, n, w1_s_strict(tok), 8, sc) == 1 ? (let u = w1_put64(st, 8, 1) in acc + (u & 0)) :
    w1_starts(p, n, w1_s_root_eq(tok), 7, sc) == 1 ? (let u = w1_put64(st, 16, p + 7) in acc + (u & 0)) :
    (let u = w1_put64(st, 32, 1) in acc + (u & 0))
  );

/// Run gs-seed --fixed-point and check for ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5.
effect(mmap, fs_ro, read, write, close, proc, exit_group) fn w1_verify_fp(mem:int) -> int =
  let sb = w1_s_seed(mem + 4200) in
  let fb = w1_s_fpflag(mem + 4300) in
  let av = mem + 4096 in
  let u = w1_put64(av, 0, sb) + w1_put64(av, 8, fb) + w1_put64(av, 16, 0) in
  let outbuf = mem + 8192 in
  let res = w1_run_cap(sb, av + (u & 0), outbuf, 65000, mem + 1024) in
  let rc = res >> 32 in
  let n = res & 4294967295 in
  let zb = w1_s_zdep(mem + 4400) in
  (rc == 0 && w1_contains(outbuf, n, zb, 41, mem + 1536) == 1) ? 1 : 0;

/// Execute atomic self-heal refresh for stale selfhost-fp.key.
effect(mmap, fs_ro, fs_rw, read, write, close, rename, unlinkat, proc, exit_group) fn w1_fp_self_heal(mem:int, cbin:int, cav:int, root:int) -> int =
  let ok_fp = w1_verify_fp(mem) in
  ok_fp == 0 ? (let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_FIXED_POINT\n", 43) in 1 + (w & 0)) : (
    let kf = mem + 2048 in let pf = mem + 2560 in
    let u0 = w1_join2(kf, root, w1_s_krel(mem + 4500), mem + 1536) in
    let u1 = w1_join2(pf, root, w1_s_prel(mem + 4600), mem + 1536) in
    let has_k = w1_exists(kf + ((u0 + u1) & 0)) in
    let mv1 = has_k == 1 ? sys_rename(kf, pf) : 0 in
    let outbuf = mem + 8192 in
    let res = w1_run_cap(cbin, cav, outbuf, 4096, mem + 1024) in
    let rc = res >> 32 in
    let n = w1_trim_end(outbuf, res & 4294967295) in
    let is_cold = (rc == 0 && w1_eq(outbuf, n, w1_s_cold(mem + 4700), 21, mem + 1536) == 1) ? 1 : 0 in
    is_cold == 0 ? (
      let rst = has_k == 1 ? sys_rename(pf, kf) : 0 in
      let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_REFRESH\n", 39) in
      1 + ((mv1 + rst + w) & 0)
    ) : (
      let ul = has_k == 1 ? sys_unlinkat(0 - 100, pf, 0) : 0 in
      let res2 = w1_run_cap(cbin, cav, outbuf, 4096, mem + 1024) in
      let rc2 = res2 >> 32 in
      let n2 = w1_trim_end(outbuf, res2 & 4294967295) in
      (rc2 == 0 && w1_eq(outbuf, n2, w1_s_hit(mem + 4700), 12, mem + 1536) == 1) ? (
        let w = sys_write(1, "SELFHOST_FP_FASTPATH=SELF_HEALED_VERIFIED\n", 42) in
        0 + ((mv1 + ul + w) & 0)
      ) : (
        let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_REFRESH_VERIFY\n", 46) in
        1 + ((mv1 + ul + w) & 0)
      )
    )
  );

/// Pure zero-libc implementation of /usr/local/bin/gs-selfhost-fp-check.
effect(mmap, fs_ro, fs_rw, read, write, close, rename, unlinkat, proc, exit_group) fn w1_cmd_fp_check(mem:int, ac:int, start:int) -> int =
  let st = mem + 256 in
  let live = w1_s_live(mem + 3200) in
  let us = w1_put64(st, 0, start) + w1_put64(st, 8, 0) +
           w1_put64(st, 16, live) + w1_put64(st, 24, mem + 1536) + w1_put64(st, 32, 0) in
  let narg = ac > start ? (ac - start) : 0 in
  let up = narg > 0 ? iterate(w1_fp_arg_step, narg, 0 + (us & 0), st) : 0 in
  buf_u64(st, 32) != 0 ? (let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=BAD_ARG\n", 34) in 2 + ((up + w) & 0)) : (
    let strict = buf_u64(st, 8) in
    let root = buf_u64(st, 16) in
    let cbin = w1_s_cbin(mem + 3300) in
    w1_exists(cbin) == 0 ? (let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=MISSING_CACHE_BIN\n", 44) in 1 + (w & 0)) : (
      let cd = sys_chdir(root) in
      cd < 0 ? (let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_CACHE\n", 37) in 1 + (w & 0)) : (
        let cav = mem + 3584 in
        let uc = w1_put64(cav, 0, cbin) + w1_put64(cav, 8, 0) in
        let outbuf = mem + 8192 in
        let res = w1_run_cap(cbin, cav + (uc & 0), outbuf, 4096, mem + 1024) in
        let rc = res >> 32 in
        let n = w1_trim_end(outbuf, res & 4294967295) in
        rc == 0 ? (
          w1_eq(outbuf, n, w1_s_hit(mem + 4700), 12, mem + 1536) == 1 ? (
            let w = sys_write(1, "SELFHOST_FP_FASTPATH=WARM_HIT\n", 30) in 0 + (w & 0)
          ) :
          w1_eq(outbuf, n, w1_s_cold(mem + 4700), 21, mem + 1536) == 1 ? (
            strict == 1 ? (
              let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=MISS_STRICT\n", 38) in 1 + (w & 0)
            ) : (
              w1_verify_fp(mem) == 1 ? (
                let w = sys_write(1, "SELFHOST_FP_FASTPATH=COLD_VERIFIED\n", 35) in 0 + (w & 0)
              ) : (
                let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_FIXED_POINT\n", 43) in 1 + (w & 0)
              )
            )
          ) : (
            let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_UNEXPECTED\n", 42) in 1 + (w & 0)
          )
        ) : (
          (strict == 0 && w1_eq(outbuf, n, w1_s_fail(mem + 4700), 13, mem + 1536) == 1) ?
            w1_fp_self_heal(mem, cbin, cav, root) :
            (let w = sys_write(2, "ERR: SELFHOST_FP_FASTPATH=FAIL_CACHE\n", 37) in 1 + (w & 0))
        )
      )
    )
  );

/// Pure zero-libc passport check matching gs-precommit-preflight --passport-check.
effect(mmap, fs_ro, write, close, proc, exit_group) fn w1_pf_passport(mem:int) -> int =
  let pbin = w1_s_pi(mem + 3300) in
  w1_exists(pbin) == 0 ? (let w = sys_write(2, "ERR: PREFLIGHT_PASSPORT_FAIL: missing gs_passport_integrity.elf\n", 64) in 1 + (w & 0)) : (
    let w0 = sys_write(1, "PREFLIGHT_PASSPORT_BIN=", 23) +
             sys_write(1, pbin, w1_strlen(pbin, 256)) + sys_write(1, "\n", 1) in
    let proj = w1_s_proj(mem + 3400) in
    let av = mem + 3584 in
    let u = w1_put64(av, 0, pbin) + w1_put64(av, 8, proj) + w1_put64(av, 16, 0) in
    let rc = w1_run_inh(pbin, av + ((w0 + u) & 0), mem + 1024) in
    rc != 0 ? rc : (let w1 = sys_write(1, "PREFLIGHT_PASSPORT_CHECK=OK\nPREFLIGHT_STATUS=PASS\n", 50) in 0 + (w1 & 0))
  );

/// Run gs_atlas.elf with a single subcommand arg under empty env.
effect(mmap, write, proc, exit_group) fn w1_pf_atlas_cmd(mem:int, abin:int, arg:int) -> int =
  let av = mem + 3584 in
  let u = w1_put64(av, 0, abin) + w1_put64(av, 8, arg) + w1_put64(av, 16, 0) in
  w1_run_inh(abin, av + (u & 0), mem + 1024);

/// Pure zero-libc implementation of /usr/local/bin/gs-precommit-preflight core modes.
effect(mmap, fs_ro, write, close, proc, exit_group) fn w1_cmd_preflight(mem:int, ac:int, start:int) -> int =
  let mode = ac > start ? (
    let p = cli_argv_ptr(start) in let n = w1_strlen(p, 64) in
    w1_eq(p, n, w1_s_ppflag(mem + 4700), 16, mem + 1536) == 1 ? 1 :
    w1_eq(p, n, w1_s_syncflag(mem + 4700), 11, mem + 1536) == 1 ? 2 : 9
  ) : 0 in
  mode == 9 ? (let w = sys_write(2, "ERR: PREFLIGHT_FAIL: unknown arg\n", 33) in 2 + (w & 0)) :
  mode == 1 ? w1_pf_passport(mem) : (
    let abin = w1_s_atlas(mem + 3300) in
    w1_exists(abin) == 0 ? (let w = sys_write(2, "ERR: PREFLIGHT_FAIL: no gs_atlas binary\n", 40) in 1 + (w & 0)) : (
      let w0 = sys_write(1, "PREFLIGHT_ATLAS_BIN=", 20) +
               sys_write(1, abin, w1_strlen(abin, 256)) + sys_write(1, "\n", 1) in
      let rc1 = w1_pf_atlas_cmd(mem, abin, w1_s_sync(mem + 4700)) in
      rc1 != 0 ? (rc1 + (w0 & 0)) : (
        let w1 = sys_write(1, "PREFLIGHT_ATLAS_SYNC=OK\n", 24) in
        let rc2 = w1_pf_atlas_cmd(mem, abin, w1_s_check(mem + 4700)) in
        rc2 != 0 ? (rc2 + (w1 & 0)) : (
          let w2 = sys_write(1, "PREFLIGHT_ATLAS_CHECK=OK\n", 25) in
          mode == 2 ? (0 + (w2 & 0)) : (
            let has_rm = (w1_exists(w1_s_rmtsv(mem + 4700)) == 1 && w1_exists(w1_s_boot(mem + 4800)) == 1) ? 1 : 0 in
            let rc3 = has_rm == 1 ? w1_pf_atlas_cmd(mem, abin, w1_s_rmg(mem + 4700)) : 0 in
            rc3 != 0 ? rc3 : (
              let w3 = has_rm == 1 ? sys_write(1, "PREFLIGHT_ROADMAP_GUARD=OK\n", 27) : 0 in
              let w4 = sys_write(1, "PREFLIGHT_STATUS=PASS\n", 22) in
              0 + ((w3 + w4) & 0)
            )
          )
        )
      )
    )
  );

/// Entrypoint dispatching fp-check or preflight subcommand (defaults to usage exit 2).
effect(mmap, fs_ro, fs_rw, read, write, close, rename, unlinkat, proc, exit_group) fn main() -> int =
  let ac = cli_argc() in
  let mem = sys_mmap_rw(131072) in
  ac < 2 ? (let w = sys_write(2, "Usage: fp-check [--strict] [--root=<dir>] | preflight [--sync-only|--passport-check]\n", 85) in 2 + (w & 0)) : (
    let p = cli_argv_ptr(1) in let n = w1_strlen(p, 64) in
    w1_eq(p, n, w1_s_fpcheck(mem + 4700), 8, mem + 1536) == 1 ? w1_cmd_fp_check(mem, ac, 2) :
    w1_eq(p, n, w1_s_preflight(mem + 4700), 9, mem + 1536) == 1 ? w1_cmd_preflight(mem, ac, 2) :
    (let w = sys_write(2, "Usage: fp-check [--strict] [--root=<dir>] | preflight [--sync-only|--passport-check]\n", 85) in 2 + (w & 0))
  );
