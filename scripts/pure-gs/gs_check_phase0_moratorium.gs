import "std/slice.gs"

// Pure-GS zero-libc replacement for scripts/check-phase0-moratorium.sh
// Rejects newly added paths matching:
//   - *-hdr-pure-gs (path segment anywhere in path)
//   - *cores-bundle-* (anywhere in path)
//   - gs_coreutils_elim_w*.gs (basename)
//   - SCORECARD_*.md (basename)
//   - *.elf (basename, except bootstrap/gs-seed.x86_64.elf)
//
// Usage:
//   gs_check_phase0_moratorium.elf --self-test
//   gs_check_phase0_moratorium.elf --check-list < paths.txt
//   gs_check_phase0_moratorium.elf [--base <git-ref>]

/// Copies one byte from source pointer into buffer b while stopping at NUL or cap.
fn copy_from_ptr_step(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u32_le(b, 0) in
  let n = bslice_get_u32_le(b, 4) in
  let src = bslice_get_u64_le(b, 8) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(src, k)) : 0;

effect(mmap)
/// Copies a NUL-terminated C string from ptr into buffer b at dst_off.
fn copy_cstr_ptr(b:int, dst_off:int, src:int, max_len:int) -> int =
  let raw = bslice_cstr_len(src, 1024) in
  let n = raw < max_len ? raw : max_len in
  let w0 = bslice_put_u32_le(b, 0, dst_off) in
  let w1 = bslice_put_u32_le(b, 4, n) in
  let w2 = bslice_put_u64_le(b, 8, src) in
  let w3 = iterate(copy_from_ptr_step, max_len, 0, b) in
  let w4 = buf_set_byte(b, dst_off + n, 0) in
  n + (w0 + w1 + w2 + w3 + w4) * 0;

/// Compares one byte pair across two buffer slices and clears match state on mismatch.
fn bytes_eq_step(acc:int, k:int, b:int) -> int =
  let a = bslice_get_u32_le(b, 0) in
  let c = bslice_get_u32_le(b, 4) in
  let n = bslice_get_u32_le(b, 8) in
  k >= n ? acc :
  buf_byte(b, a + k) == buf_byte(b, c + k) ? acc : 0;

/// Returns 1 if two len-byte slices in buffer b are equal.
fn w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b:int, off1:int, off2:int, n:int) -> int =
  let w0 = bslice_put_u32_le(b, 0, off1) in
  let w1 = bslice_put_u32_le(b, 4, off2) in
  let w2 = bslice_put_u32_le(b, 8, n) in
  iterate(bytes_eq_step, n, 1, b) + (w0 + w1 + w2) * 0;

/// Tests whether needle matches haystack at offset pos.
fn w22_gs_check_phase0_moratorium_73b8b2_contains_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let base = bslice_get_u32_le(b, 16) in
  let n = bslice_get_u32_le(b, 20) in
  let pat = bslice_get_u32_le(b, 24) in
  let plen = bslice_get_u32_le(b, 28) in
  (k + plen > n) ? 0 : w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, base + k, pat, plen);

/// Returns 1 if buffer haystack contains needle substring.
fn w22_gs_check_phase0_moratorium_73b8b2_buf_contains(b:int, off:int, n:int, pat_off:int, plen:int) -> int =
  n < plen ? 0 :
  let w0 = bslice_put_u32_le(b, 16, off) in
  let w1 = bslice_put_u32_le(b, 20, n) in
  let w2 = bslice_put_u32_le(b, 24, pat_off) in
  let w3 = bslice_put_u32_le(b, 28, plen) in
  iterate(w22_gs_check_phase0_moratorium_73b8b2_contains_step, n - plen + 1, 0, b) + (w0 + w1 + w2 + w3) * 0;

/// Compares one byte of the line header against the pure-GS marker prefix.
fn match_hdr_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let base = bslice_get_u32_le(b, 16) in
  let n = bslice_get_u32_le(b, 20) in
  let pat = bslice_get_u32_le(b, 24) in
  (k + 12 > n) ? 0 :
  let eq = w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, base + k, pat, 12) in
  eq == 0 ? 0 :
  (k + 12 == n) ? 1 :
  buf_byte(b, base + k + 12) == 47 ? 1 : 0;

/// Returns 1 if line begins with a valid pure-GS header prefix.
fn is_hdr_pure_gs(b:int, off:int, n:int) -> int =
  n < 12 ? 0 :
  let w0 = bslice_put_u32_le(b, 16, off) in
  let w1 = bslice_put_u32_le(b, 20, n) in
  let w2 = bslice_put_u32_le(b, 24, 512) in
  iterate(match_hdr_step, n - 11, 0, b) + (w0 + w1 + w2) * 0;

/// Tracks the last '/' offset to locate the basename of a path slice.
fn base_start_step(acc:int, k:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 32) in
  let n = bslice_get_u32_le(b, 36) in
  k >= n ? acc :
  buf_byte(b, base + k) == 47 ? (k + 1) : acc;

/// Returns byte offset where the filename basename starts in a path slice.
fn basename_start(b:int, off:int, n:int) -> int =
  let w0 = bslice_put_u32_le(b, 32, off) in
  let w1 = bslice_put_u32_le(b, 36, n) in
  iterate(base_start_step, n, 0, b) + (w0 + w1) * 0;

/// Populates forbidden file extension and path pattern tables inside buffer b.
fn init_patterns(b:int) -> int =
  // 512: "-hdr-pure-gs" (12)
  let s0 = buf_set_byte(b, 512, 45) + buf_set_byte(b, 513, 104) + buf_set_byte(b, 514, 100) + buf_set_byte(b, 515, 114) +
           buf_set_byte(b, 516, 45) + buf_set_byte(b, 517, 112) + buf_set_byte(b, 518, 117) + buf_set_byte(b, 519, 114) +
           buf_set_byte(b, 520, 101) + buf_set_byte(b, 521, 45) + buf_set_byte(b, 522, 103) + buf_set_byte(b, 523, 115) in
  // 544: "cores-bundle-" (13)
  let s1 = buf_set_byte(b, 544, 99) + buf_set_byte(b, 545, 111) + buf_set_byte(b, 546, 114) + buf_set_byte(b, 547, 101) +
           buf_set_byte(b, 548, 115) + buf_set_byte(b, 549, 45) + buf_set_byte(b, 550, 98) + buf_set_byte(b, 551, 117) +
           buf_set_byte(b, 552, 110) + buf_set_byte(b, 553, 100) + buf_set_byte(b, 554, 108) + buf_set_byte(b, 555, 101) +
           buf_set_byte(b, 556, 45) in
  // 576: "gs_coreutils_elim_w" (19)
  let s2 = buf_set_byte(b, 576, 103) + buf_set_byte(b, 577, 115) + buf_set_byte(b, 578, 95) + buf_set_byte(b, 579, 99) +
           buf_set_byte(b, 580, 111) + buf_set_byte(b, 581, 114) + buf_set_byte(b, 582, 101) + buf_set_byte(b, 583, 117) +
           buf_set_byte(b, 584, 116) + buf_set_byte(b, 585, 105) + buf_set_byte(b, 586, 108) + buf_set_byte(b, 587, 115) +
           buf_set_byte(b, 588, 95) + buf_set_byte(b, 589, 101) + buf_set_byte(b, 590, 108) + buf_set_byte(b, 591, 105) +
           buf_set_byte(b, 592, 109) + buf_set_byte(b, 593, 95) + buf_set_byte(b, 594, 119) in
  // 608: "SCORECARD_" (10)
  let s3 = buf_set_byte(b, 608, 83) + buf_set_byte(b, 609, 67) + buf_set_byte(b, 610, 79) + buf_set_byte(b, 611, 82) +
           buf_set_byte(b, 612, 69) + buf_set_byte(b, 613, 67) + buf_set_byte(b, 614, 65) + buf_set_byte(b, 615, 82) +
           buf_set_byte(b, 616, 68) + buf_set_byte(b, 617, 95) in
  // 640: "bootstrap/gs-seed.x86_64.elf" (28)
  let s4 = buf_set_byte(b, 640, 98) + buf_set_byte(b, 641, 111) + buf_set_byte(b, 642, 111) + buf_set_byte(b, 643, 116) +
           buf_set_byte(b, 644, 115) + buf_set_byte(b, 645, 116) + buf_set_byte(b, 646, 114) + buf_set_byte(b, 647, 97) +
           buf_set_byte(b, 648, 112) + buf_set_byte(b, 649, 47) + buf_set_byte(b, 650, 103) + buf_set_byte(b, 651, 115) +
           buf_set_byte(b, 652, 45) + buf_set_byte(b, 653, 115) + buf_set_byte(b, 654, 101) + buf_set_byte(b, 655, 101) +
           buf_set_byte(b, 656, 100) + buf_set_byte(b, 657, 46) + buf_set_byte(b, 658, 120) + buf_set_byte(b, 659, 56) +
           buf_set_byte(b, 660, 54) + buf_set_byte(b, 661, 95) + buf_set_byte(b, 662, 54) + buf_set_byte(b, 663, 52) +
           buf_set_byte(b, 664, 46) + buf_set_byte(b, 665, 101) + buf_set_byte(b, 666, 108) + buf_set_byte(b, 667, 102) in
  // 672: "std/" (4)
  let s5 = buf_set_byte(b, 672, 115) + buf_set_byte(b, 673, 116) + buf_set_byte(b, 674, 100) + buf_set_byte(b, 675, 47) in
  // 680: "_gate.gs" (8)
  let s6 = buf_set_byte(b, 680, 95) + buf_set_byte(b, 681, 103) + buf_set_byte(b, 682, 97) + buf_set_byte(b, 683, 116) +
           buf_set_byte(b, 684, 101) + buf_set_byte(b, 685, 46) + buf_set_byte(b, 686, 103) + buf_set_byte(b, 687, 115) in
  // 696: "-parts/" (7)
  let s7 = buf_set_byte(b, 696, 45) + buf_set_byte(b, 697, 112) + buf_set_byte(b, 698, 97) + buf_set_byte(b, 699, 114) +
           buf_set_byte(b, 700, 116) + buf_set_byte(b, 701, 115) + buf_set_byte(b, 702, 47) in
  // 712: ".mcpbackup" (10)
  let s8 = buf_set_byte(b, 712, 46) + buf_set_byte(b, 713, 109) + buf_set_byte(b, 714, 99) + buf_set_byte(b, 715, 112) +
           buf_set_byte(b, 716, 98) + buf_set_byte(b, 717, 97) + buf_set_byte(b, 718, 99) + buf_set_byte(b, 719, 107) +
           buf_set_byte(b, 720, 117) + buf_set_byte(b, 721, 112) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8) & 1;

/// Initializes static git diff command string constants inside buffer b.
fn init_git_strs(b:int) -> int =
  // 2600: "/usr/bin/git\0"
  let g0 = buf_set_byte(b, 2600, 47) + buf_set_byte(b, 2601, 117) + buf_set_byte(b, 2602, 115) + buf_set_byte(b, 2603, 114) +
           buf_set_byte(b, 2604, 47) + buf_set_byte(b, 2605, 98) + buf_set_byte(b, 2606, 105) + buf_set_byte(b, 2607, 110) +
           buf_set_byte(b, 2608, 47) + buf_set_byte(b, 2609, 103) + buf_set_byte(b, 2610, 105) + buf_set_byte(b, 2611, 116) +
           buf_set_byte(b, 2612, 0) in
  // 2624: "diff\0"
  let g1 = buf_set_byte(b, 2624, 100) + buf_set_byte(b, 2625, 105) + buf_set_byte(b, 2626, 102) + buf_set_byte(b, 2627, 102) +
           buf_set_byte(b, 2628, 0) in
  // 2640: "--cached\0"
  let g2 = buf_set_byte(b, 2640, 45) + buf_set_byte(b, 2641, 45) + buf_set_byte(b, 2642, 99) + buf_set_byte(b, 2643, 97) +
           buf_set_byte(b, 2644, 99) + buf_set_byte(b, 2645, 104) + buf_set_byte(b, 2646, 101) + buf_set_byte(b, 2647, 100) +
           buf_set_byte(b, 2648, 0) in
  // 2656: "--name-only\0"
  let g3 = buf_set_byte(b, 2656, 45) + buf_set_byte(b, 2657, 45) + buf_set_byte(b, 2658, 110) + buf_set_byte(b, 2659, 97) +
           buf_set_byte(b, 2660, 109) + buf_set_byte(b, 2661, 101) + buf_set_byte(b, 2662, 45) + buf_set_byte(b, 2663, 111) +
           buf_set_byte(b, 2664, 110) + buf_set_byte(b, 2665, 108) + buf_set_byte(b, 2666, 121) + buf_set_byte(b, 2667, 0) in
  // 2672: "--diff-filter=A\0"
  let g4 = buf_set_byte(b, 2672, 45) + buf_set_byte(b, 2673, 45) + buf_set_byte(b, 2674, 100) + buf_set_byte(b, 2675, 105) +
           buf_set_byte(b, 2676, 102) + buf_set_byte(b, 2677, 102) + buf_set_byte(b, 2678, 45) + buf_set_byte(b, 2679, 102) +
           buf_set_byte(b, 2680, 105) + buf_set_byte(b, 2681, 108) + buf_set_byte(b, 2682, 116) + buf_set_byte(b, 2683, 101) +
           buf_set_byte(b, 2684, 114) + buf_set_byte(b, 2685, 61) + buf_set_byte(b, 2686, 65) + buf_set_byte(b, 2687, 0) in
  // 2696: "HEAD\0"
  let g5 = buf_set_byte(b, 2696, 72) + buf_set_byte(b, 2697, 69) + buf_set_byte(b, 2698, 65) + buf_set_byte(b, 2699, 68) +
           buf_set_byte(b, 2700, 0) in
  (g0 + g1 + g2 + g3 + g4 + g5) & 1;

/// Returns 1 if path ends with a forbidden foreign source extension.
fn w22_gs_check_phase0_moratorium_73b8b2_is_foreign_ext(b:int, bo:int, bn:int) -> int =
  let e_c = (bn >= 2 && buf_byte(b, bo + bn - 2) == 46 && buf_byte(b, bo + bn - 1) == 99) ? 1 : 0 in
  e_c == 1 ? 1 :
  let e_py = (bn >= 3 && buf_byte(b, bo + bn - 3) == 46 && buf_byte(b, bo + bn - 2) == 112 && buf_byte(b, bo + bn - 1) == 121) ? 1 : 0 in
  e_py == 1 ? 1 :
  let e_sh = (bn >= 3 && buf_byte(b, bo + bn - 3) == 46 && buf_byte(b, bo + bn - 2) == 115 && buf_byte(b, bo + bn - 1) == 104) ? 1 : 0 in
  e_sh == 1 ? 1 :
  let e_js = (bn >= 3 && buf_byte(b, bo + bn - 3) == 46 && buf_byte(b, bo + bn - 2) == 106 && buf_byte(b, bo + bn - 1) == 115) ? 1 : 0 in
  e_js == 1 ? 1 :
  let e_ts = (bn >= 3 && buf_byte(b, bo + bn - 3) == 46 && buf_byte(b, bo + bn - 2) == 116 && buf_byte(b, bo + bn - 1) == 115) ? 1 : 0 in
  e_ts == 1 ? 1 :
  let e_mjs = (bn >= 4 && buf_byte(b, bo + bn - 4) == 46 && buf_byte(b, bo + bn - 3) == 109 && buf_byte(b, bo + bn - 2) == 106 && buf_byte(b, bo + bn - 1) == 115) ? 1 : 0 in
  e_mjs == 1 ? 1 :
  let e_bak = (bn >= 4 && buf_byte(b, bo + bn - 4) == 46 && buf_byte(b, bo + bn - 3) == 98 && buf_byte(b, bo + bn - 2) == 97 && buf_byte(b, bo + bn - 1) == 107) ? 1 : 0 in
  e_bak == 1 ? 1 :
  let e_tmp = (bn >= 4 && buf_byte(b, bo + bn - 4) == 46 && buf_byte(b, bo + bn - 3) == 116 && buf_byte(b, bo + bn - 2) == 109 && buf_byte(b, bo + bn - 1) == 112) ? 1 : 0 in
  e_tmp == 1 ? 1 :
  let e_orig = (bn >= 5 && buf_byte(b, bo + bn - 5) == 46 && buf_byte(b, bo + bn - 4) == 111 && buf_byte(b, bo + bn - 3) == 114 && buf_byte(b, bo + bn - 2) == 105 && buf_byte(b, bo + bn - 1) == 103) ? 1 : 0 in
  e_orig;

/// Returns 1 if path violates phase-0 moratorium policy rules.
fn w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  is_hdr_pure_gs(b, off, n) == 1 ? 1 :
  w22_gs_check_phase0_moratorium_73b8b2_buf_contains(b, off, n, 544, 13) == 1 ? 1 :
  w22_gs_check_phase0_moratorium_73b8b2_buf_contains(b, off, n, 696, 7) == 1 ? 1 :
  w22_gs_check_phase0_moratorium_73b8b2_buf_contains(b, off, n, 712, 10) == 1 ? 1 :
  let m_std_gate = (n >= 12 && w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, off, 672, 4) == 1 && w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, off + n - 8, 680, 8) == 1) ? 1 : 0 in
  m_std_gate == 1 ? 1 :
  let bs = basename_start(b, off, n) in
  let bo = off + bs in
  let bn = n - bs in
  w22_gs_check_phase0_moratorium_73b8b2_is_foreign_ext(b, bo, bn) == 1 ? 1 :
  let m_elim = (bn >= 22 && w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, bo, 576, 19) == 1 &&
                buf_byte(b, bo + bn - 3) == 46 &&
                buf_byte(b, bo + bn - 2) == 103 &&
                buf_byte(b, bo + bn - 1) == 115) ? 1 : 0 in
  m_elim == 1 ? 1 :
  let m_score = (bn >= 13 && w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, bo, 608, 10) == 1 &&
                 buf_byte(b, bo + bn - 3) == 46 &&
                 buf_byte(b, bo + bn - 2) == 109 &&
                 buf_byte(b, bo + bn - 1) == 100) ? 1 : 0 in
  m_score == 1 ? 1 :
  let m_elf = (bn >= 4 &&
               buf_byte(b, bo + bn - 4) == 46 &&
               buf_byte(b, bo + bn - 3) == 101 &&
               buf_byte(b, bo + bn - 2) == 108 &&
               buf_byte(b, bo + bn - 1) == 102) ? 1 : 0 in
  m_elf == 0 ? 0 :
  (n == 28 && w22_gs_check_phase0_moratorium_73b8b2_bytes_eq(b, off, 640, 28) == 1) ? 0 : 1;

/// Extracts one decimal digit in reverse order for unsigned 64-bit formatting.
fn w22_gs_check_phase0_moratorium_73b8b2_fmt_u64_rev_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let len = acc % 65536 in
  done == 1 ? acc :
  let tmp = bslice_get_u32_le(b, 44) in
  let v = bslice_get_u64_le(b, 56) in
  let d0 = buf_set_byte(b, tmp + len, 48 + (v % 10)) in
  let nv = v / 10 in
  let w0 = bslice_put_u64_le(b, 56, nv) in
  let nlen = len + 1 in
  (nv == 0 ? (65536 + nlen) : nlen) + (d0 + w0) * 0;

/// Copies reversed decimal digits into canonical left-to-right order.
fn fmt_u64_rev_copy(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u32_le(b, 40) in
  let tmp = bslice_get_u32_le(b, 44) in
  let n = bslice_get_u32_le(b, 48) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(b, tmp + n - 1 - k)) : 0;

/// Formats unsigned integer v as decimal ASCII inside buffer b.
fn w22_gs_check_phase0_moratorium_73b8b2_fmt_u64(b:int, dst_off:int, v:int) -> int =
  let tmp = 3264 in
  let w0 = bslice_put_u32_le(b, 40, dst_off) in
  let w1 = bslice_put_u32_le(b, 44, tmp) in
  let wv = bslice_put_u64_le(b, 56, v) in
  let n = (iterate(w22_gs_check_phase0_moratorium_73b8b2_fmt_u64_rev_step, 24, 0, b)) % 65536 in
  let w2 = bslice_put_u32_le(b, 48, n) in
  let w3 = iterate(fmt_u64_rev_copy, 24, 0, b) in
  n + (w0 + w1 + wv + w2 + w3) * 0;

effect(write)
/// Prints a moratorium violation line for a blocked path.
fn report_block(b:int, off:int, n:int) -> int =
  let w0 = sys_write(2, "MORATORIUM_BLOCK: ", 18) in
  let w1 = sys_write(2, b + off, n) in
  let w2 = sys_write(2, "\n", 1) in
  1 + (w0 + w1 + w2) * 0;

effect(write, mem)
/// Prints summary failure count of moratorium violations.
fn report_fail_count(b:int, bad:int) -> int =
  let w0 = sys_write(2, "PHASE0_MORATORIUM_FAIL count=", 29) in
  let nl = w22_gs_check_phase0_moratorium_73b8b2_fmt_u64(b, 3200, bad) in
  let w1 = sys_write(2, b + 3200, nl) in
  let w2 = sys_write(2, "\n", 1) in
  1 + (w0 + w1 + w2) * 0;

effect(write)
/// Prints phase-0 moratorium PASS summary line.
fn report_ok(x:int) -> int =
  let w0 = sys_write(1, "PHASE0_MORATORIUM_OK\n", 21) in
  0 + (w0 + x) * 0;

effect(write, mem)
/// Evaluates one changed file path line against moratorium rules.
fn check_line(b:int, off:int, n:int, bad:int) -> int =
  n <= 0 ? bad :
  let n2 = buf_byte(b, off + n - 1) == 13 ? (n - 1) : n in
  n2 <= 0 ? bad :
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, off, n2) == 1 ? (bad + report_block(b, off, n2)) : bad;

effect(write, mem)
/// Splits input buffer into newline-delimited path lines and checks each.
fn w22_gs_check_phase0_moratorium_73b8b2_scan_buf_step(acc:int, pos:int, b:int) -> int =
  let len = bslice_get_u32_le(b, 64) in
  let start = bslice_get_u32_le(b, 68) in
  pos > len ? acc :
  pos == len ? (
    let w0 = bslice_put_u32_le(b, 68, len + 1) in
    check_line(b, 4096 + start, pos - start, acc) + w0 * 0
  ) :
  buf_byte(b, 4096 + pos) == 10 ? (
    let nacc = check_line(b, 4096 + start, pos - start, acc) in
    let w0 = bslice_put_u32_le(b, 68, pos + 1) in
    nacc + w0 * 0
  ) : acc;

effect(read, write, mem)
/// Reads one chunk from file descriptor into buffer b until EOF or cap.
fn w22_gs_check_phase0_moratorium_73b8b2_read_all_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let total = acc % 1048576 in
  done == 1 ? acc :
  total >= 61440 ? (1048576 + total) :
  let fd = bslice_get_u32_le(b, 72) in
  let r = sys_read(fd, b + 4096 + total, 61440 - total) in
  r <= 0 ? (1048576 + total) : (total + r);

effect(read, write, mem)
/// Reads changed paths from file descriptor fd and verifies moratorium rules.
fn check_fd(fd:int, b:int) -> int =
  let wf = bslice_put_u32_le(b, 72, fd) in
  let total = (iterate(w22_gs_check_phase0_moratorium_73b8b2_read_all_step, 1024, 0, b)) % 1048576 in
  let wl = bslice_put_u32_le(b, 64, total) in
  let ws = bslice_put_u32_le(b, 68, 0) in
  let bad = iterate(w22_gs_check_phase0_moratorium_73b8b2_scan_buf_step, total + 1, 0, b) in
  (bad > 0 ? report_fail_count(b, bad) : report_ok(0)) + (wf + wl + ws) * 0;

/// Writes one byte literal into the self-test staging buffer.
fn put_c(b:int, off:int, c:int) -> int = buf_set_byte(b, 1024 + off, c);

/// Stages self-test fixture for pure-GS header matching.
fn st_hdr(b:int) -> int =
  let d = put_c(b,0,105)+put_c(b,1,110)+put_c(b,2,116)+put_c(b,3,101)+put_c(b,4,103)+put_c(b,5,114)+put_c(b,6,97)+put_c(b,7,116)+put_c(b,8,105)+put_c(b,9,111)+put_c(b,10,110)+put_c(b,11,47)+put_c(b,12,102)+put_c(b,13,111)+put_c(b,14,111)+put_c(b,15,45)+put_c(b,16,104)+put_c(b,17,100)+put_c(b,18,114)+put_c(b,19,45)+put_c(b,20,112)+put_c(b,21,117)+put_c(b,22,114)+put_c(b,23,101)+put_c(b,24,45)+put_c(b,25,103)+put_c(b,26,115)+put_c(b,27,47)+put_c(b,28,98)+put_c(b,29,97)+put_c(b,30,114)+put_c(b,31,46)+put_c(b,32,103)+put_c(b,33,115) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 34) + d * 0;

/// Stages self-test fixture for eliminated legacy pattern.
fn st_elim(b:int) -> int =
  let d = put_c(b,0,115)+put_c(b,1,101)+put_c(b,2,108)+put_c(b,3,102)+put_c(b,4,104)+put_c(b,5,111)+put_c(b,6,115)+put_c(b,7,116)+put_c(b,8,45)+put_c(b,9,112)+put_c(b,10,117)+put_c(b,11,114)+put_c(b,12,101)+put_c(b,13,45)+put_c(b,14,103)+put_c(b,15,115)+put_c(b,16,47)+put_c(b,17,103)+put_c(b,18,115)+put_c(b,19,95)+put_c(b,20,99)+put_c(b,21,111)+put_c(b,22,114)+put_c(b,23,101)+put_c(b,24,117)+put_c(b,25,116)+put_c(b,26,105)+put_c(b,27,108)+put_c(b,28,115)+put_c(b,29,95)+put_c(b,30,101)+put_c(b,31,108)+put_c(b,32,105)+put_c(b,33,109)+put_c(b,34,95)+put_c(b,35,119)+put_c(b,36,57)+put_c(b,37,57)+put_c(b,38,46)+put_c(b,39,103)+put_c(b,40,115) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 41) + d * 0;

/// Stages self-test fixture for callback/foreign path check.
fn st_cb(b:int) -> int =
  let d = put_c(b,0,105)+put_c(b,1,110)+put_c(b,2,116)+put_c(b,3,101)+put_c(b,4,103)+put_c(b,5,114)+put_c(b,6,97)+put_c(b,7,116)+put_c(b,8,105)+put_c(b,9,111)+put_c(b,10,110)+put_c(b,11,47)+put_c(b,12,99)+put_c(b,13,111)+put_c(b,14,114)+put_c(b,15,101)+put_c(b,16,115)+put_c(b,17,45)+put_c(b,18,98)+put_c(b,19,117)+put_c(b,20,110)+put_c(b,21,100)+put_c(b,22,108)+put_c(b,23,101)+put_c(b,24,45)+put_c(b,25,49)+put_c(b,26,50)+put_c(b,27,51)+put_c(b,28,47)+put_c(b,29,97)+put_c(b,30,46)+put_c(b,31,103)+put_c(b,32,115) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 33) + d * 0;

/// Stages self-test fixture for script path check.
fn st_sc(b:int) -> int =
  let d = put_c(b,0,100)+put_c(b,1,111)+put_c(b,2,99)+put_c(b,3,115)+put_c(b,4,47)+put_c(b,5,83)+put_c(b,6,67)+put_c(b,7,79)+put_c(b,8,82)+put_c(b,9,69)+put_c(b,10,67)+put_c(b,11,65)+put_c(b,12,82)+put_c(b,13,68)+put_c(b,14,95)+put_c(b,15,87)+put_c(b,16,57)+put_c(b,17,57)+put_c(b,18,57)+put_c(b,19,46)+put_c(b,20,109)+put_c(b,21,100) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 22) + d * 0;

/// Stages first tracked ELF self-test path fixture.
fn st_elf1(b:int) -> int =
  let d = put_c(b,0,115)+put_c(b,1,101)+put_c(b,2,108)+put_c(b,3,102)+put_c(b,4,104)+put_c(b,5,111)+put_c(b,6,115)+put_c(b,7,116)+put_c(b,8,45)+put_c(b,9,112)+put_c(b,10,117)+put_c(b,11,114)+put_c(b,12,101)+put_c(b,13,45)+put_c(b,14,103)+put_c(b,15,115)+put_c(b,16,47)+put_c(b,17,98)+put_c(b,18,105)+put_c(b,19,110)+put_c(b,20,47)+put_c(b,21,100)+put_c(b,22,101)+put_c(b,23,114)+put_c(b,24,105)+put_c(b,25,118)+put_c(b,26,101)+put_c(b,27,100)+put_c(b,28,95)+put_c(b,29,116)+put_c(b,30,111)+put_c(b,31,111)+put_c(b,32,108)+put_c(b,33,46)+put_c(b,34,101)+put_c(b,35,108)+put_c(b,36,102) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 37) + d * 0;

/// Stages second tracked ELF self-test path fixture.
fn st_elf2(b:int) -> int =
  let d = put_c(b,0,116)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,108)+put_c(b,4,115)+put_c(b,5,47)+put_c(b,6,103)+put_c(b,7,115)+put_c(b,8,45)+put_c(b,9,115)+put_c(b,10,121)+put_c(b,11,109)+put_c(b,12,98)+put_c(b,13,111)+put_c(b,14,108)+put_c(b,15,45)+put_c(b,16,115)+put_c(b,17,116)+put_c(b,18,111)+put_c(b,19,114)+put_c(b,20,101)+put_c(b,21,47)+put_c(b,22,103)+put_c(b,23,115)+put_c(b,24,95)+put_c(b,25,115)+put_c(b,26,121)+put_c(b,27,109)+put_c(b,28,115)+put_c(b,29,116)+put_c(b,30,111)+put_c(b,31,114)+put_c(b,32,101)+put_c(b,33,95)+put_c(b,34,100)+put_c(b,35,97)+put_c(b,36,103)+put_c(b,37,46)+put_c(b,38,101)+put_c(b,39,108)+put_c(b,40,102) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 41) + d * 0;

/// Stages bootstrap gs-seed ELF self-test fixture.
fn st_seed(b:int) -> int =
  let d = put_c(b,0,98)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,116)+put_c(b,4,115)+put_c(b,5,116)+put_c(b,6,114)+put_c(b,7,97)+put_c(b,8,112)+put_c(b,9,47)+put_c(b,10,103)+put_c(b,11,115)+put_c(b,12,45)+put_c(b,13,115)+put_c(b,14,101)+put_c(b,15,101)+put_c(b,16,100)+put_c(b,17,46)+put_c(b,18,120)+put_c(b,19,56)+put_c(b,20,54)+put_c(b,21,95)+put_c(b,22,54)+put_c(b,23,52)+put_c(b,24,46)+put_c(b,25,101)+put_c(b,26,108)+put_c(b,27,102) in
  (w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 28) == 0 ? 1 : 0) + d * 0;

/// Stages bootstrap SHA256SUMS self-test fixture.
fn st_seed_sha(b:int) -> int =
  let d = put_c(b,0,98)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,116)+put_c(b,4,115)+put_c(b,5,116)+put_c(b,6,114)+put_c(b,7,97)+put_c(b,8,112)+put_c(b,9,47)+put_c(b,10,103)+put_c(b,11,115)+put_c(b,12,45)+put_c(b,13,115)+put_c(b,14,101)+put_c(b,15,101)+put_c(b,16,100)+put_c(b,17,46)+put_c(b,18,120)+put_c(b,19,56)+put_c(b,20,54)+put_c(b,21,95)+put_c(b,22,54)+put_c(b,23,52)+put_c(b,24,46)+put_c(b,25,101)+put_c(b,26,108)+put_c(b,27,102)+put_c(b,28,46)+put_c(b,29,115)+put_c(b,30,104)+put_c(b,31,97)+put_c(b,32,50)+put_c(b,33,53)+put_c(b,34,54) in
  (w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 35) == 0 ? 1 : 0) + d * 0;

/// Stages .gitignore self-test path fixture.
fn st_gitignore(b:int) -> int =
  let d = put_c(b,0,46)+put_c(b,1,103)+put_c(b,2,105)+put_c(b,3,116)+put_c(b,4,105)+put_c(b,5,103)+put_c(b,6,110)+put_c(b,7,111)+put_c(b,8,114)+put_c(b,9,101) in
  (w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 10) == 0 ? 1 : 0) + d * 0;

/// Stages self-path moratorium exemption fixture.
fn st_self(b:int) -> int =
  let d = put_c(b,0,115)+put_c(b,1,99)+put_c(b,2,114)+put_c(b,3,105)+put_c(b,4,112)+put_c(b,5,116)+put_c(b,6,115)+put_c(b,7,47)+put_c(b,8,112)+put_c(b,9,117)+put_c(b,10,114)+put_c(b,11,101)+put_c(b,12,45)+put_c(b,13,103)+put_c(b,14,115)+put_c(b,15,47)+put_c(b,16,103)+put_c(b,17,115)+put_c(b,18,95)+put_c(b,19,99)+put_c(b,20,104)+put_c(b,21,101)+put_c(b,22,99)+put_c(b,23,107)+put_c(b,24,95)+put_c(b,25,112)+put_c(b,26,104)+put_c(b,27,97)+put_c(b,28,115)+put_c(b,29,101)+put_c(b,30,48)+put_c(b,31,95)+put_c(b,32,109)+put_c(b,33,111)+put_c(b,34,114)+put_c(b,35,97)+put_c(b,36,116)+put_c(b,37,111)+put_c(b,38,114)+put_c(b,39,105)+put_c(b,40,117)+put_c(b,41,109)+put_c(b,42,46)+put_c(b,43,103)+put_c(b,44,115) in
  (w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 45) == 0 ? 1 : 0) + d * 0;

/// Stages MCP stdio path self-test fixture.
fn st_stdio(b:int) -> int =
  let d = put_c(b,0,115)+put_c(b,1,116)+put_c(b,2,100)+put_c(b,3,47)+put_c(b,4,105)+put_c(b,5,111)+put_c(b,6,46)+put_c(b,7,103)+put_c(b,8,115) in
  (w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 9) == 0 ? 1 : 0) + d * 0;

// "std/foo_gate.gs" (15) -> forbidden
/// Stages std gate path self-test fixture.
fn st_std_gate(b:int) -> int =
  let d = put_c(b,0,115)+put_c(b,1,116)+put_c(b,2,100)+put_c(b,3,47)+put_c(b,4,102)+put_c(b,5,111)+put_c(b,6,111)+put_c(b,7,95)+put_c(b,8,103)+put_c(b,9,97)+put_c(b,10,116)+put_c(b,11,101)+put_c(b,12,46)+put_c(b,13,103)+put_c(b,14,115) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 15) + d * 0;

// "tools/x-parts/a.gs" (18) -> forbidden
/// Stages parts directory path self-test fixture.
fn st_parts_dir(b:int) -> int =
  let d = put_c(b,0,116)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,108)+put_c(b,4,115)+put_c(b,5,47)+put_c(b,6,120)+put_c(b,7,45)+put_c(b,8,112)+put_c(b,9,97)+put_c(b,10,114)+put_c(b,11,116)+put_c(b,12,115)+put_c(b,13,47)+put_c(b,14,97)+put_c(b,15,46)+put_c(b,16,103)+put_c(b,17,115) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 18) + d * 0;

// "tools/a.gs.mcpbackup.1" (22) -> forbidden
/// Stages MCP backup path self-test fixture.
fn st_mcpbak(b:int) -> int =
  let d = put_c(b,0,116)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,108)+put_c(b,4,115)+put_c(b,5,47)+put_c(b,6,97)+put_c(b,7,46)+put_c(b,8,103)+put_c(b,9,115)+put_c(b,10,46)+put_c(b,11,109)+put_c(b,12,99)+put_c(b,13,112)+put_c(b,14,98)+put_c(b,15,97)+put_c(b,16,99)+put_c(b,17,107)+put_c(b,18,117)+put_c(b,19,112)+put_c(b,20,46)+put_c(b,21,49) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 22) + d * 0;

// "tools/foo.py" (12) -> forbidden
/// Stages forbidden .py path self-test fixture.
fn st_py(b:int) -> int =
  let d = put_c(b,0,116)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,108)+put_c(b,4,115)+put_c(b,5,47)+put_c(b,6,102)+put_c(b,7,111)+put_c(b,8,111)+put_c(b,9,46)+put_c(b,10,112)+put_c(b,11,121) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 12) + d * 0;

// "tools/foo.sh" (12) -> forbidden
/// Stages forbidden .sh path self-test fixture.
fn st_sh(b:int) -> int =
  let d = put_c(b,0,116)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,108)+put_c(b,4,115)+put_c(b,5,47)+put_c(b,6,102)+put_c(b,7,111)+put_c(b,8,111)+put_c(b,9,46)+put_c(b,10,115)+put_c(b,11,104) in
  w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 12) + d * 0;

// "tools/evo/a.gs" (14) -> allowed
/// Stages allowed evolution path self-test fixture.
fn st_evo_ok(b:int) -> int =
  let d = put_c(b,0,116)+put_c(b,1,111)+put_c(b,2,111)+put_c(b,3,108)+put_c(b,4,115)+put_c(b,5,47)+put_c(b,6,101)+put_c(b,7,118)+put_c(b,8,111)+put_c(b,9,47)+put_c(b,10,97)+put_c(b,11,46)+put_c(b,12,103)+put_c(b,13,115) in
  (w22_gs_check_phase0_moratorium_73b8b2_is_forbidden(b, 1024, 14) == 0 ? 1 : 0) + d * 0;

effect(write, fs_ro, mem)
/// Runs all built-in phase-0 moratorium self-test assertions.
fn run_self_test(b:int) -> int =
  let pass = st_hdr(b) + st_elim(b) + st_cb(b) + st_sc(b) + st_elf1(b) + st_elf2(b) +
             st_seed(b) + st_seed_sha(b) + st_gitignore(b) + st_self(b) + st_stdio(b) +
             st_std_gate(b) + st_parts_dir(b) + st_mcpbak(b) + st_py(b) + st_sh(b) + st_evo_ok(b) in
  let fail = 17 - pass in
  let w0 = sys_write(1, "PHASE0_MORATORIUM_SELFTEST pass=", 32) in
  let n1 = w22_gs_check_phase0_moratorium_73b8b2_fmt_u64(b, 3200, pass) in
  let w1 = sys_write(1, b + 3200, n1) in
  let w2 = sys_write(1, " fail=", 6) in
  let n2 = w22_gs_check_phase0_moratorium_73b8b2_fmt_u64(b, 3200, fail) in
  let w3 = sys_write(1, b + 3200, n2) in
  let w4 = sys_write(1, "\n", 1) in
  (fail == 0 ? 0 : 1) + (w0 + w1 + w2 + w3 + w4) * 0;

effect(mmap)
/// Returns 1 if CLI argument requests --selftest.
fn w22_gs_check_phase0_moratorium_73b8b2_is_selftest_arg(p:int) -> int =
  bslice_cstr_len(p, 1024) == 11 &&
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 &&
  buf_byte(p,4)==108 && buf_byte(p,5)==102 && buf_byte(p,6)==45 && buf_byte(p,7)==116 &&
  buf_byte(p,8)==101 && buf_byte(p,9)==115 && buf_byte(p,10)==116 ? 1 : 0;

effect(mmap)
/// Returns 1 if CLI argument requests checklist mode.
fn is_checklist_arg(p:int) -> int =
  bslice_cstr_len(p, 1024) == 12 &&
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==99 && buf_byte(p,3)==104 &&
  buf_byte(p,4)==101 && buf_byte(p,5)==99 && buf_byte(p,6)==107 && buf_byte(p,7)==45 &&
  buf_byte(p,8)==108 && buf_byte(p,9)==105 && buf_byte(p,10)==115 && buf_byte(p,11)==116 ? 1 : 0;

effect(mmap)
/// Returns 1 if CLI argument specifies a --base git reference.
fn is_base_arg(p:int) -> int =
  bslice_cstr_len(p, 1024) == 6 &&
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==98 && buf_byte(p,3)==97 &&
  buf_byte(p,4)==115 && buf_byte(p,5)==101 ? 1 : 0;

effect(proc, read, write, close, mem)
/// Runs git diff against base ref and validates every changed path.
fn run_git_diff_check(b:int, is_base:int, ref_ptr:int) -> int =
  let gp = sys_pipe2(b + 3144, 0) in
  let rfd = bslice_get_u32_le(b, 3144) in
  let wfd = bslice_get_u32_le(b, 3148) in
  let pid = sys_fork() in
  pid == 0 ? (
    let c0 = sys_close(rfd) in
    let d1 = sys_dup2(wfd, 1) in
    let c1 = sys_close(wfd) in
    let e0 = bslice_put_u64_le(b, 3136, 0) in
    let ex = is_base == 1 ? (
      let a0 = bslice_put_u64_le(b, 3072, b + 2600) in
      let a1 = bslice_put_u64_le(b, 3080, b + 2624) in
      let a2 = bslice_put_u64_le(b, 3088, b + 2656) in
      let a3 = bslice_put_u64_le(b, 3096, b + 2672) in
      let a4 = bslice_put_u64_le(b, 3104, ref_ptr) in
      let a5 = bslice_put_u64_le(b, 3112, b + 2696) in
      let a6 = bslice_put_u64_le(b, 3120, 0) in
      sys_execve(b + 2600, b + 3072, b + 3136) + (a0 + a1 + a2 + a3 + a4 + a5 + a6) * 0
    ) : (
      let a0 = bslice_put_u64_le(b, 3072, b + 2600) in
      let a1 = bslice_put_u64_le(b, 3080, b + 2624) in
      let a2 = bslice_put_u64_le(b, 3088, b + 2640) in
      let a3 = bslice_put_u64_le(b, 3096, b + 2656) in
      let a4 = bslice_put_u64_le(b, 3104, b + 2672) in
      let a5 = bslice_put_u64_le(b, 3112, 0) in
      sys_execve(b + 2600, b + 3072, b + 3136) + (a0 + a1 + a2 + a3 + a4 + a5) * 0
    ) in
    sys_exit(127 + (c0 + d1 + c1 + e0 + ex) * 0)
  ) : (
    let cw = sys_close(wfd) in
    let rc = check_fd(rfd, b) in
    let cr = sys_close(rfd) in
    let wt = sys_wait4(pid, b + 3152, 0, 0) in
    rc + (gp + cw + cr + wt) * 0
  );

effect(write, read, close, proc, mmap, exit_group)
/// Entrypoint dispatching --selftest, stdin check, or git-diff moratorium gate.
fn main(x:int) -> int =
  let b = sys_mmap_rw(69632) in
  let ip = init_patterns(b) in
  let ig = init_git_strs(b) in
  let argc = cli_argc() in
  let rc = argc <= 1 ? run_git_diff_check(b, 0, 0) : (
    let a1 = cli_argv_ptr(1) in
    w22_gs_check_phase0_moratorium_73b8b2_is_selftest_arg(a1) == 1 ? run_self_test(b) :
    is_checklist_arg(a1) == 1 ? check_fd(0, b) :
    is_base_arg(a1) == 1 ? (
      argc >= 3 ? (
        let r0 = copy_cstr_ptr(b, 2048, cli_argv_ptr(2), 512) in
        run_git_diff_check(b, 1, b + 2048) + r0 * 0
      ) : run_git_diff_check(b, 1, b + 2696)
    ) : (
      let u0 = sys_write(2, "Usage: gs_check_phase0_moratorium.elf [--self-test | --check-list | --base <ref>]\n", 82) in
      2 + u0 * 0
    )
  ) in
  sys_exit(rc + (x + ip + ig) * 0);
