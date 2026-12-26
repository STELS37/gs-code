// cso_psp_iso_pure_gs_gate.gs
// Pure-GS zero-libc PSP CISO (.cso) 24-byte header & sector index validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 signed i32 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x4349534F ("CISO")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: input buf_len
//   502: input n_idx (number of sector index entries to verify, 0..8)
//   503: byte-range scan err
//   504: idx scan err
//   505: idx prev offset
//   2000..2023: 24-byte CISO header
//   2024..2055: up to 8 x 4-byte LE32 sector index entries

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Error codes:
//   0 = ERR_OK
//   1 = ERR_LEN_SHORT
//   2 = ERR_LEN_OVER
//   3 = ERR_BYTE_RANGE
//   4 = ERR_MAGIC
//   5 = ERR_HEADER_SIZE
//   6 = ERR_BLOCK_SIZE
//   7 = ERR_TOTAL_HI
//   8 = ERR_TOTAL_LO
//   9 = ERR_VERSION
//  10 = ERR_ALIGN
//  11 = ERR_RESERVED
//  12 = ERR_INDEX_ORDER

fn le32_safe(s: ints, off: int) -> int =
    let b0 = r(s, 2000 + off) in
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3 = r(s, 2000 + off + 3) in
    (b3 >= 128) ? -1 : (b0 + b1 * 256 + b2 * 65536 + b3 * 16777216);

fn le32_idx_off(s: ints, off: int) -> int =
    let b0 = r(s, 2000 + off) in
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3_raw = r(s, 2000 + off + 3) in
    let b3 = (b3_raw >= 128) ? (b3_raw - 128) : b3_raw in
    b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

fn is_valid_block_size(bs: int) -> int =
    (bs == 2048 || bs == 4096 || bs == 8192 || bs == 16384) ? 1 : 0;

fn check_byte_range_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 503) in
    let b = r(s, 2000 + i) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    w(s, 503, (err != 0) ? err : ((bad != 0) ? 3 : 0));

fn check_idx_step(s: ints, i: int, n_idx: int) -> ints =
    let err = r(s, 504) in
    let prev = r(s, 505) in
    let cur = le32_idx_off(s, 24 + i * 4) in
    let bad = (i < n_idx && cur < prev) ? 1 : 0 in
    let next_err = (err != 0) ? err : ((bad != 0) ? 12 : 0) in
    let next_prev = (i < n_idx) ? cur : prev in
    let s1 = w(s, 504, next_err) in
    w(s1, 505, next_prev);

fn validate_cso(s: ints) -> ints =
    let buf_len = r(s, 501) in
    let n_idx = r(s, 502) in
    let s1 = w(s, 503, 0) in
    let s2 = iterate(check_byte_range_step, 24, s1, 0) in
    let range_err = r(s2, 503) in

    let m0 = r(s2, 2000) in
    let m1 = r(s2, 2001) in
    let m2 = r(s2, 2002) in
    let m3 = r(s2, 2003) in
    let magic_ok = (m0 == 67 && m1 == 73 && m2 == 83 && m3 == 79) ? 1 : 0 in // "CISO"

    let hdr_sz = le32_safe(s2, 4) in
    let tot_lo = le32_safe(s2, 8) in
    let hi0 = r(s2, 2012) in
    let hi1 = r(s2, 2013) in
    let hi2 = r(s2, 2014) in
    let hi3 = r(s2, 2015) in
    let tot_hi_zero = (hi0 == 0 && hi1 == 0 && hi2 == 0 && hi3 == 0) ? 1 : 0 in
    let blk_sz = le32_safe(s2, 16) in
    let ver = r(s2, 2020) in
    let aln = r(s2, 2021) in
    let rv0 = r(s2, 2022) in
    let rv1 = r(s2, 2023) in

    let bs_ok = is_valid_block_size(blk_sz) in
    let tot_align_ok = (tot_lo >= 2048 && bs_ok == 1 && (tot_lo % blk_sz == 0)) ? 1 : 0 in

    let s3 = w(s2, 504, 0) in
    let s4 = w(s3, 505, 0) in
    let s5 = iterate(check_idx_step, 8, s4, n_idx) in
    let idx_err = r(s5, 504) in
    let idx_len_bad = (n_idx > 0 && (24 + n_idx * 4 > buf_len)) ? 1 : 0 in

    let err =
        (buf_len < 24) ? 1 :
        ((buf_len > 134217728) ? 2 :
         ((range_err != 0) ? range_err :
          ((magic_ok == 0) ? 4 :
           ((hdr_sz != 0 && hdr_sz != 24) ? 5 :
            ((bs_ok == 0) ? 6 :
             ((tot_hi_zero == 0) ? 7 :
              ((tot_lo < 0 || tot_align_ok == 0) ? 8 :
               ((ver > 1) ? 9 :
                ((aln > 8) ? 10 :
                 ((rv0 != 0 || rv1 != 0) ? 11 :
                  ((idx_len_bad == 1) ? 1 :
                   ((idx_err != 0) ? idx_err : 0)))))))))))) in
    w(s5, 500, err);

fn zero_hdr_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2000 + i, 0);

fn wle32(s: ints, off: int, b0: int, b1: int, b2: int, b3: int) -> ints =
    let s1 = w(s, 2000 + off, b0) in
    let s2 = w(s1, 2000 + off + 1, b1) in
    let s3 = w(s2, 2000 + off + 2, b2) in
    w(s3, 2000 + off + 3, b3);

// Seed valid 24-byte CISO header:
//   magic="CISO", hdr_size=24, total_bytes=20480 (0x5000), block_size=2048 (0x800)
//   version=1, align=0, reserved=0,0, buf_len=4096, n_idx=0
fn seed_valid_cso(s: ints, buf_len: int) -> ints =
    let s0 = iterate(zero_hdr_step, 56, s, 0) in
    let s1 = w(s0, 501, buf_len) in
    let s2 = w(s1, 502, 0) in
    let s3 = wle32(s2, 0, 67, 73, 83, 79) in    // "CISO"
    let s4 = wle32(s3, 4, 24, 0, 0, 0) in       // header_size = 24
    let s5 = wle32(s4, 8, 0, 80, 0, 0) in       // total_bytes_lo = 0x5000 (20480)
    let s6 = wle32(s5, 16, 0, 8, 0, 0) in       // block_size = 2048 (0x800)
    let s7 = w(s6, 2020, 1) in                  // version = 1
    w(s7, 2021, 0);                             // align = 0

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_cso(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn run_valid_tests(s: ints) -> ints =
    let s0 = record_case(seed_valid_cso(s, 4096), 0, 0) in
    let s1 = record_case(wle32(seed_valid_cso(s0, 4096), 4, 0, 0, 0, 0), 1, 0) in // header_size=0
    let s2 = record_case(w(seed_valid_cso(s1, 4096), 2020, 0), 2, 0) in          // version=0
    let s3 = record_case(w(seed_valid_cso(s2, 4096), 2021, 8), 3, 0) in          // align=8
    let s4a = wle32(seed_valid_cso(s3, 4096), 16, 0, 16, 0, 0) in                // block_size=4096
    let s4 = record_case(wle32(s4a, 8, 0, 64, 0, 0), 4, 0) in                    // total=16384
    let s5a = wle32(seed_valid_cso(s4, 4096), 16, 0, 32, 0, 0) in                // block_size=8192
    let s5 = record_case(wle32(s5a, 8, 0, 64, 0, 0), 5, 0) in                    // total=16384
    let s6a = wle32(seed_valid_cso(s5, 4096), 16, 0, 64, 0, 0) in                // block_size=16384
    let s6 = record_case(wle32(s6a, 8, 0, 128, 0, 0), 6, 0) in                   // total=32768
    let s7 = record_case(seed_valid_cso(s6, 24), 7, 0) in                        // min buf_len=24
    record_case(seed_valid_cso(s7, 134217728), 8, 0);                            // max 128 MiB

fn run_len_and_magic(s: ints) -> ints =
    let s9 = record_case(seed_valid_cso(s, 23), 9, 1) in
    let s10 = record_case(seed_valid_cso(s9, 0), 10, 1) in
    let s11 = record_case(seed_valid_cso(s10, 134217729), 11, 2) in
    let s12 = record_case(w(seed_valid_cso(s11, 4096), 2000, 256), 12, 3) in
    let s13 = record_case(w(seed_valid_cso(s12, 4096), 2023, -1), 13, 3) in
    let s14 = record_case(w(seed_valid_cso(s13, 4096), 2000, 68), 14, 4) in      // 'D'
    let s15 = record_case(w(seed_valid_cso(s14, 4096), 2001, 105), 15, 4) in     // 'i'
    let s16 = record_case(w(seed_valid_cso(s15, 4096), 2002, 84), 16, 4) in      // 'T'
    let s17 = record_case(w(seed_valid_cso(s16, 4096), 2003, 0), 17, 4) in       // '\0'
    let s18 = record_case(wle32(seed_valid_cso(s17, 4096), 4, 25, 0, 0, 0), 18, 5) in
    let s19 = record_case(wle32(seed_valid_cso(s18, 4096), 4, 16, 0, 0, 0), 19, 5) in
    record_case(wle32(seed_valid_cso(s19, 4096), 4, 24, 0, 0, 128), 20, 5);      // bit-31 ovf

fn run_block_and_total(s: ints) -> ints =
    let s21 = record_case(wle32(seed_valid_cso(s, 4096), 16, 0, 4, 0, 0), 21, 6) in   // 1024
    let s22 = record_case(wle32(seed_valid_cso(s21, 4096), 16, 0, 12, 0, 0), 22, 6) in // 3072
    let s23 = record_case(wle32(seed_valid_cso(s22, 4096), 16, 0, 128, 0, 0), 23, 6) in // 32768
    let s24 = record_case(wle32(seed_valid_cso(s23, 4096), 16, 0, 0, 0, 0), 24, 6) in  // 0
    let s25 = record_case(wle32(seed_valid_cso(s24, 4096), 16, 0, 8, 0, 128), 25, 6) in // bit-31 ovf
    let s26 = record_case(wle32(seed_valid_cso(s25, 4096), 12, 1, 0, 0, 0), 26, 7) in  // tot_hi != 0
    let s27 = record_case(wle32(seed_valid_cso(s26, 4096), 12, 0, 0, 0, 1), 27, 7) in  // tot_hi != 0
    let s28 = record_case(wle32(seed_valid_cso(s27, 4096), 8, 0, 4, 0, 0), 28, 8) in   // tot < 2048
    let s29 = record_case(wle32(seed_valid_cso(s28, 4096), 8, 1, 80, 0, 0), 29, 8) in  // unaligned
    let s30 = record_case(wle32(seed_valid_cso(s29, 4096), 8, 0, 0, 0, 0), 30, 8) in   // 0
    record_case(wle32(seed_valid_cso(s30, 4096), 8, 0, 80, 0, 128), 31, 8);            // bit-31 ovf

fn run_ver_align_resv_idx(s: ints) -> ints =
    let s32 = record_case(w(seed_valid_cso(s, 4096), 2020, 2), 32, 9) in
    let s33 = record_case(w(seed_valid_cso(s32, 4096), 2020, 255), 33, 9) in
    let s34 = record_case(w(seed_valid_cso(s33, 4096), 2021, 9), 34, 10) in
    let s35 = record_case(w(seed_valid_cso(s34, 4096), 2021, 255), 35, 10) in
    let s36 = record_case(w(seed_valid_cso(s35, 4096), 2022, 1), 36, 11) in
    let s37 = record_case(w(seed_valid_cso(s36, 4096), 2023, 1), 37, 11) in
    let s38 = record_case(w(seed_valid_cso(s37, 4096), 2023, 255), 38, 11) in
    // 39: valid monotonic index table with uncompressed flag (bit 31 set)
    let s39a = w(seed_valid_cso(s38, 4096), 502, 3) in
    let s39b = wle32(s39a, 24, 64, 0, 0, 0) in
    let s39c = wle32(s39b, 28, 0, 2, 0, 128) in  // uncompressed flag + 512
    let s39 = record_case(wle32(s39c, 32, 0, 10, 0, 0), 39, 0) in
    // 40: non-monotonic index table -> ERR_INDEX_ORDER(12)
    let s40a = w(seed_valid_cso(s39, 4096), 502, 3) in
    let s40b = wle32(s40a, 24, 0, 4, 0, 0) in
    let s40c = wle32(s40b, 28, 0, 2, 0, 0) in
    let s40 = record_case(wle32(s40c, 32, 0, 10, 0, 0), 40, 12) in
    // 41: index table truncated vs buf_len -> ERR_LEN_SHORT(1)
    let s41 = record_case(w(seed_valid_cso(s40, 31), 502, 2), 41, 1) in
    // 42: valid exact 2048 total_bytes == block_size
    let s42 = record_case(wle32(seed_valid_cso(s41, 4096), 8, 0, 8, 0, 0), 42, 0) in
    // 43: valid index table with equal consecutive entries (monotonic non-decreasing)
    let s43a = w(seed_valid_cso(s42, 4096), 502, 2) in
    let s43b = wle32(s43a, 24, 32, 0, 0, 0) in
    record_case(wle32(s43b, 28, 32, 0, 0, 0), 43, 0);

fn tally_step(s: ints, i: int, _p: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let pass = r(s, 1) in
    let fail = r(s, 2) in
    let s1 = w(s, 1, pass + ((ok == 1) ? 1 : 0)) in
    w(s1, 2, fail + ((ok == 1) ? 0 : 1));

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(s, 0, 1128878927) in // 0x4349534F ("CISO")
    let s1 = w(s0, 1, 0) in
    let s2 = w(s1, 2, 0) in
    let s3 = w(s2, 3, total) in
    let s4 = iterate(tally_step, total, s3, 0) in
    let pass = r(s4, 1) in
    let fail = r(s4, 2) in
    w(s4, 4, (pass == total && fail == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = run_valid_tests(s) in
    let s2 = run_len_and_magic(s1) in
    let s3 = run_block_and_total(s2) in
    let s4 = run_ver_align_resv_idx(s3) in
    finalize_summary(s4, 44);
