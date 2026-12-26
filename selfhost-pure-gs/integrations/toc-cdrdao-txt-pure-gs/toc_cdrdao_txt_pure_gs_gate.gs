// toc_cdrdao_txt_pure_gs_gate.gs
// Pure-GS zero-libc CDRDAO (.toc) text disc descriptor & track/ISRC/FILE validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x544F4344 ("TOCD")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: input n_lines (1..16)
//   502: byte scan err
//   503: line scan err
//   504: disc_type_cnt
//   505: track_cnt
//   506: file_cnt
//   2000..2511: 16 fixed-width 32-byte ASCII line slots

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Error codes:
//   0 = ERR_OK
//   1 = ERR_EMPTY
//   2 = ERR_BINARY
//   3 = ERR_UNKNOWN_DIR
//   4 = ERR_BAD_DISC_TYPE
//   5 = ERR_BAD_TRACK_MODE
//   6 = ERR_BAD_ISRC
//   7 = ERR_BAD_FILE_SYNTAX
//   8 = ERR_PATH_TRAV
//   9 = ERR_BAD_MSF
//  10 = ERR_FILE_BEFORE_TRACK
//  11 = ERR_NO_DISC_TYPE
//  12 = ERR_NO_TRACK
//  13 = ERR_NO_FILE

fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_digit(c) == 1 || is_alpha(c) == 1) ? 1 : 0;

fn check_ascii_step(s: ints, i: int, n_lines: int) -> ints =
    let err = r(s, 502) in
    let line_idx = i / 32 in
    let c = r(s, 2000 + i) in
    let bad = (line_idx < n_lines && c != 0 && (c < 32 || c > 126)) ? 1 : 0 in
    w(s, 502, (err != 0) ? err : ((bad != 0) ? 2 : 0));

// Exact string match helpers at base offset b in s
fn m_cdda(s: ints, b: int) -> int =
    (r(s, b)==67 && r(s, b+1)==68 && r(s, b+2)==95 && r(s, b+3)==68 && r(s, b+4)==65 && r(s, b+5)==0) ? 1 : 0;
fn m_cdrom(s: ints, b: int) -> int =
    (r(s, b)==67 && r(s, b+1)==68 && r(s, b+2)==95 && r(s, b+3)==82 && r(s, b+4)==79 && r(s, b+5)==77 && r(s, b+6)==0) ? 1 : 0;
fn m_cdrom_xa(s: ints, b: int) -> int =
    (r(s, b)==67 && r(s, b+1)==68 && r(s, b+2)==95 && r(s, b+3)==82 && r(s, b+4)==79 && r(s, b+5)==77 && r(s, b+6)==95 && r(s, b+7)==88 && r(s, b+8)==65 && r(s, b+9)==0) ? 1 : 0;
fn m_cdi(s: ints, b: int) -> int =
    (r(s, b)==67 && r(s, b+1)==68 && r(s, b+2)==95 && r(s, b+3)==73 && r(s, b+4)==0) ? 1 : 0;

fn is_disc_type(s: ints, b: int) -> int =
    (m_cdda(s, b) == 1 || m_cdrom(s, b) == 1 || m_cdrom_xa(s, b) == 1 || m_cdi(s, b) == 1) ? 1 : 0;

fn m_track_pfx(s: ints, b: int) -> int =
    (r(s, b)==84 && r(s, b+1)==82 && r(s, b+2)==65 && r(s, b+3)==67 && r(s, b+4)==75 && r(s, b+5)==32) ? 1 : 0;

fn is_valid_track_mode(s: ints, b: int) -> int =
    // AUDIO
    let audio = (r(s, b)==65 && r(s, b+1)==85 && r(s, b+2)==68 && r(s, b+3)==73 && r(s, b+4)==79 && r(s, b+5)==0) ? 1 : 0 in
    // MODE1
    let m1 = (r(s, b)==77 && r(s, b+1)==79 && r(s, b+2)==68 && r(s, b+3)==69 && r(s, b+4)==49 && r(s, b+5)==0) ? 1 : 0 in
    // MODE1_RAW
    let m1r = (r(s, b)==77 && r(s, b+1)==79 && r(s, b+2)==68 && r(s, b+3)==69 && r(s, b+4)==49 && r(s, b+5)==95 && r(s, b+6)==82 && r(s, b+7)==65 && r(s, b+8)==87 && r(s, b+9)==0) ? 1 : 0 in
    // MODE2
    let m2 = (r(s, b)==77 && r(s, b+1)==79 && r(s, b+2)==68 && r(s, b+3)==69 && r(s, b+4)==50 && r(s, b+5)==0) ? 1 : 0 in
    // MODE2_RAW
    let m2r = (r(s, b)==77 && r(s, b+1)==79 && r(s, b+2)==68 && r(s, b+3)==69 && r(s, b+4)==50 && r(s, b+5)==95 && r(s, b+6)==82 && r(s, b+7)==65 && r(s, b+8)==87 && r(s, b+9)==0) ? 1 : 0 in
    // MODE2_FORM1
    let m2f1 = (r(s, b)==77 && r(s, b+1)==79 && r(s, b+2)==68 && r(s, b+3)==69 && r(s, b+4)==50 && r(s, b+5)==95 && r(s, b+6)==70 && r(s, b+7)==79 && r(s, b+8)==82 && r(s, b+9)==77 && r(s, b+10)==49 && r(s, b+11)==0) ? 1 : 0 in
    // MODE2_FORM2
    let m2f2 = (r(s, b)==77 && r(s, b+1)==79 && r(s, b+2)==68 && r(s, b+3)==69 && r(s, b+4)==50 && r(s, b+5)==95 && r(s, b+6)==70 && r(s, b+7)==79 && r(s, b+8)==82 && r(s, b+9)==77 && r(s, b+10)==50 && r(s, b+11)==0) ? 1 : 0 in
    (audio == 1 || m1 == 1 || m1r == 1 || m2 == 1 || m2r == 1 || m2f1 == 1 || m2f2 == 1) ? 1 : 0;

fn m_isrc_pfx(s: ints, b: int) -> int =
    (r(s, b)==73 && r(s, b+1)==83 && r(s, b+2)==82 && r(s, b+3)==67 && r(s, b+4)==32) ? 1 : 0;

fn check_isrc_12(s: ints, b: int) -> int =
    // Allow optional surrounding quotes: ISRC "XXXXXXXXXXXX" or ISRC XXXXXXXXXXXX
    let q = (r(s, b) == 34) ? 1 : 0 in
    let p = b + q in
    let end_ok = (q == 1) ? ((r(s, p + 12) == 34 && r(s, p + 13) == 0) ? 1 : 0) : ((r(s, p + 12) == 0) ? 1 : 0) in
    let c0 = is_alnum(r(s, p)) + is_alnum(r(s, p+1)) + is_alnum(r(s, p+2)) + is_alnum(r(s, p+3)) in
    let c1 = is_alnum(r(s, p+4)) + is_alnum(r(s, p+5)) + is_alnum(r(s, p+6)) + is_alnum(r(s, p+7)) in
    let c2 = is_alnum(r(s, p+8)) + is_alnum(r(s, p+9)) + is_alnum(r(s, p+10)) + is_alnum(r(s, p+11)) in
    (end_ok == 1 && (c0 + c1 + c2 == 12)) ? 0 : 6;

fn check_msf_at(s: ints, b: int) -> int =
    let d0 = r(s, b) in let d1 = r(s, b+1) in let c0 = r(s, b+2) in
    let d2 = r(s, b+3) in let d3 = r(s, b+4) in let c1 = r(s, b+5) in
    let d4 = r(s, b+6) in let d5 = r(s, b+7) in let tr = r(s, b+8) in
    let digs = is_digit(d0) + is_digit(d1) + is_digit(d2) + is_digit(d3) + is_digit(d4) + is_digit(d5) in
    let ss = (d2 - 48) * 10 + (d3 - 48) in
    let ff = (d4 - 48) * 10 + (d5 - 48) in
    (digs == 6 && c0 == 58 && c1 == 58 && tr == 0 && ss < 60 && ff < 75) ? 0 : 9;

fn m_start_pfx(s: ints, b: int) -> int =
    (r(s, b)==83 && r(s, b+1)==84 && r(s, b+2)==65 && r(s, b+3)==82 && r(s, b+4)==84 && r(s, b+5)==32) ? 1 : 0;

fn m_pregap_pfx(s: ints, b: int) -> int =
    (r(s, b)==80 && r(s, b+1)==82 && r(s, b+2)==69 && r(s, b+3)==71 && r(s, b+4)==65 && r(s, b+5)==80 && r(s, b+6)==32) ? 1 : 0;

fn m_datafile_pfx(s: ints, b: int) -> int =
    (r(s, b)==68 && r(s, b+1)==65 && r(s, b+2)==84 && r(s, b+3)==65 && r(s, b+4)==70 && r(s, b+5)==73 && r(s, b+6)==76 && r(s, b+7)==69 && r(s, b+8)==32) ? 1 : 0;

fn m_audiofile_pfx(s: ints, b: int) -> int =
    (r(s, b)==65 && r(s, b+1)==85 && r(s, b+2)==68 && r(s, b+3)==73 && r(s, b+4)==79 && r(s, b+5)==70 && r(s, b+6)==73 && r(s, b+7)==76 && r(s, b+8)==69 && r(s, b+9)==32) ? 1 : 0;

// Check quoted filename starting at b (s[b] == '"'), up to 12 chars before closing '"'
fn fname_bad_pair(c0: int, c1: int) -> int =
    (c0 == 46 && c1 == 46) ? 1 : 0; // ".."

fn fname_bad_char(c: int) -> int =
    (c == 47 || c == 92) ? 1 : 0; // '/' or '\'

// Find closing quote at offset p+1..p+13 (unrolled for zero nested iterate)
fn find_q(s: ints, p: int) -> int =
    (r(s, p+1)==34) ? 1 :
    ((r(s, p+2)==34) ? 2 :
     ((r(s, p+3)==34) ? 3 :
      ((r(s, p+4)==34) ? 4 :
       ((r(s, p+5)==34) ? 5 :
        ((r(s, p+6)==34) ? 6 :
         ((r(s, p+7)==34) ? 7 :
          ((r(s, p+8)==34) ? 8 :
           ((r(s, p+9)==34) ? 9 :
            ((r(s, p+10)==34) ? 10 :
             ((r(s, p+11)==34) ? 11 :
              ((r(s, p+12)==34) ? 12 : -1)))))))))));

fn check_fname_chars(s: ints, p: int, len: int) -> int =
    let s0 = (len > 0 && fname_bad_char(r(s, p+1)) == 1) ? 1 : 0 in
    let s1 = (len > 1 && fname_bad_char(r(s, p+2)) == 1) ? 1 : 0 in
    let s2 = (len > 2 && fname_bad_char(r(s, p+3)) == 1) ? 1 : 0 in
    let s3 = (len > 3 && fname_bad_char(r(s, p+4)) == 1) ? 1 : 0 in
    let s4 = (len > 4 && fname_bad_char(r(s, p+5)) == 1) ? 1 : 0 in
    let s5 = (len > 5 && fname_bad_char(r(s, p+6)) == 1) ? 1 : 0 in
    let s6 = (len > 6 && fname_bad_char(r(s, p+7)) == 1) ? 1 : 0 in
    let s7 = (len > 7 && fname_bad_char(r(s, p+8)) == 1) ? 1 : 0 in
    let s8 = (len > 8 && fname_bad_char(r(s, p+9)) == 1) ? 1 : 0 in
    let s9 = (len > 9 && fname_bad_char(r(s, p+10)) == 1) ? 1 : 0 in
    let s10 = (len > 10 && fname_bad_char(r(s, p+11)) == 1) ? 1 : 0 in
    let s11 = (len > 11 && fname_bad_char(r(s, p+12)) == 1) ? 1 : 0 in
    let d0 = (len > 1 && fname_bad_pair(r(s, p+1), r(s, p+2)) == 1) ? 1 : 0 in
    let d1 = (len > 2 && fname_bad_pair(r(s, p+2), r(s, p+3)) == 1) ? 1 : 0 in
    let d2 = (len > 3 && fname_bad_pair(r(s, p+3), r(s, p+4)) == 1) ? 1 : 0 in
    let d3 = (len > 4 && fname_bad_pair(r(s, p+4), r(s, p+5)) == 1) ? 1 : 0 in
    let d4 = (len > 5 && fname_bad_pair(r(s, p+5), r(s, p+6)) == 1) ? 1 : 0 in
    let d5 = (len > 6 && fname_bad_pair(r(s, p+6), r(s, p+7)) == 1) ? 1 : 0 in
    let d6 = (len > 7 && fname_bad_pair(r(s, p+7), r(s, p+8)) == 1) ? 1 : 0 in
    let d7 = (len > 8 && fname_bad_pair(r(s, p+8), r(s, p+9)) == 1) ? 1 : 0 in
    let d8 = (len > 9 && fname_bad_pair(r(s, p+9), r(s, p+10)) == 1) ? 1 : 0 in
    let d9 = (len > 10 && fname_bad_pair(r(s, p+10), r(s, p+11)) == 1) ? 1 : 0 in
    let d10 = (len > 11 && fname_bad_pair(r(s, p+11), r(s, p+12)) == 1) ? 1 : 0 in
    ((s0+s1+s2+s3+s4+s5+s6+s7+s8+s9+s10+s11+d0+d1+d2+d3+d4+d5+d6+d7+d8+d9+d10) > 0) ? 8 : 0;

fn check_file_arg(s: ints, p: int, track_cnt: int) -> int =
    let qlen_raw = find_q(s, p) in
    let len = qlen_raw - 1 in
    let after = p + qlen_raw + 1 in
    let trav_err = (qlen_raw >= 2) ? check_fname_chars(s, p, len) : 0 in
    let tail_err =
        (r(s, after) == 0) ? 0 :
        ((r(s, after) == 32) ? check_msf_at(s, after + 1) : 7) in
    (track_cnt < 1) ? 10 :
    ((r(s, p) != 34 || qlen_raw < 2) ? 7 :
     ((trav_err != 0) ? trav_err : tail_err));

fn check_line_step(s: ints, i: int, n_lines: int) -> ints =
    let err = r(s, 503) in
    let dcnt = r(s, 504) in
    let tcnt = r(s, 505) in
    let fcnt = r(s, 506) in
    let b = 2000 + i * 32 in
    let c0 = r(s, b) in
    let active = (i < n_lines && err == 0) ? 1 : 0 in
    let is_blank_or_cmt = (c0 == 0 || (c0 == 47 && r(s, b+1) == 47)) ? 1 : 0 in
    let is_dt = is_disc_type(s, b) in
    let is_tr = m_track_pfx(s, b) in
    let is_isrc = m_isrc_pfx(s, b) in
    let is_st = m_start_pfx(s, b) in
    let is_pg = m_pregap_pfx(s, b) in
    let is_df = m_datafile_pfx(s, b) in
    let is_af = m_audiofile_pfx(s, b) in

    let step_err =
        (active == 0 || is_blank_or_cmt == 1) ? 0 :
        ((is_dt == 1) ? ((dcnt > 0) ? 4 : 0) :
         ((is_tr == 1) ? ((is_valid_track_mode(s, b + 6) == 1) ? 0 : 5) :
          ((is_isrc == 1) ? check_isrc_12(s, b + 5) :
           ((is_st == 1) ? check_msf_at(s, b + 6) :
            ((is_pg == 1) ? check_msf_at(s, b + 7) :
             ((is_df == 1) ? check_file_arg(s, b + 9, tcnt) :
              ((is_af == 1) ? check_file_arg(s, b + 10, tcnt) : 3))))))) in

    let ok_step = (active == 1 && step_err == 0) ? 1 : 0 in
    let s1 = w(s, 503, (err != 0) ? err : step_err) in
    let s2 = w(s1, 504, dcnt + ((ok_step == 1 && is_dt == 1) ? 1 : 0)) in
    let s3 = w(s2, 505, tcnt + ((ok_step == 1 && is_tr == 1) ? 1 : 0)) in
    w(s3, 506, fcnt + ((ok_step == 1 && (is_df == 1 || is_af == 1)) ? 1 : 0));

fn validate_toc(s: ints) -> ints =
    let n_lines = r(s, 501) in
    let s1 = w(s, 502, 0) in
    let s2 = iterate(check_ascii_step, 512, s1, n_lines) in
    let ascii_err = r(s2, 502) in
    let s3 = w(s2, 503, 0) in
    let s4 = w(s3, 504, 0) in
    let s5 = w(s4, 505, 0) in
    let s6 = w(s5, 506, 0) in
    let s7 = iterate(check_line_step, 16, s6, n_lines) in
    let line_err = r(s7, 503) in
    let dcnt = r(s7, 504) in
    let tcnt = r(s7, 505) in
    let fcnt = r(s7, 506) in
    let err =
        (n_lines < 1 || n_lines > 16) ? 1 :
        ((ascii_err != 0) ? ascii_err :
         ((line_err != 0) ? line_err :
          ((dcnt != 1) ? 11 :
           ((tcnt < 1) ? 12 :
            ((fcnt < 1) ? 13 : 0))))) in
    w(s7, 500, err);

fn zero_buf_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2000 + i, 0);

// Compact line writers
fn w_cdda(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    w(w(w(w(w(w(s, b, 67), b+1, 68), b+2, 95), b+3, 68), b+4, 65), b+5, 0);
fn w_cdrom(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    w(w(w(w(w(w(s, b, 67), b+1, 68), b+2, 95), b+3, 82), b+4, 79), b+5, 77);
fn w_cdrom_xa(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w(w(w(w(w(s, b, 67), b+1, 68), b+2, 95), b+3, 82), b+4, 79) in
    w(w(w(w(s1, b+5, 77), b+6, 95), b+7, 88), b+8, 65);
fn w_cdi(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    w(w(w(w(w(w(s, b, 67), b+1, 68), b+2, 95), b+3, 73), b+4, 0), b+5, 0);

fn w_track_audio(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w(w(w(w(w(w(s, b, 84), b+1, 82), b+2, 65), b+3, 67), b+4, 75), b+5, 32) in
    w(w(w(w(w(s1, b+6, 65), b+7, 85), b+8, 68), b+9, 73), b+10, 79);

fn w_track_mode1(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w(w(w(w(w(w(s, b, 84), b+1, 82), b+2, 65), b+3, 67), b+4, 75), b+5, 32) in
    w(w(w(w(w(s1, b+6, 77), b+7, 79), b+8, 68), b+9, 69), b+10, 49);

fn w_track_m1raw(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w_track_mode1(s, ln) in
    w(w(w(w(s1, b+11, 95), b+12, 82), b+13, 65), b+14, 87);

fn w_track_mode2(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w_track_mode1(s, ln) in
    w(s1, b+10, 50);

fn w_track_m2raw(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w_track_mode2(s, ln) in
    w(w(w(w(s1, b+11, 95), b+12, 82), b+13, 65), b+14, 87);

fn w_track_m2f1(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w_track_mode2(s, ln) in
    w(w(w(w(w(w(s1, b+11, 95), b+12, 70), b+13, 79), b+14, 82), b+15, 77), b+16, 49);

fn w_track_m2f2(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w_track_m2f1(s, ln) in
    w(s1, b+16, 50);

// "DATAFILE \"a.bin\""
fn w_datafile_abin(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w(w(w(w(w(s, b, 68), b+1, 65), b+2, 84), b+3, 65), b+4, 70) in
    let s2 = w(w(w(w(s1, b+5, 73), b+6, 76), b+7, 69), b+8, 32) in
    w(w(w(w(w(w(w(s2, b+9, 34), b+10, 97), b+11, 46), b+12, 98), b+13, 105), b+14, 110), b+15, 34);

// "AUDIOFILE \"t.wav\""
fn w_audiofile_twav(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w(w(w(w(w(s, b, 65), b+1, 85), b+2, 68), b+3, 73), b+4, 79) in
    let s2 = w(w(w(w(w(s1, b+5, 70), b+6, 73), b+7, 76), b+8, 69), b+9, 32) in
    w(w(w(w(w(w(w(s2, b+10, 34), b+11, 116), b+12, 46), b+13, 119), b+14, 97), b+15, 118), b+16, 34);

// "ISRC USRC17607839"
fn w_isrc_valid(s: ints, ln: int) -> ints =
    let b = 2000 + ln * 32 in
    let s1 = w(w(w(w(w(s, b, 73), b+1, 83), b+2, 82), b+3, 67), b+4, 32) in
    let s2 = w(w(w(w(s1, b+5, 85), b+6, 83), b+7, 82), b+8, 67) in
    let s3 = w(w(w(w(s2, b+9, 49), b+10, 55), b+11, 54), b+12, 48) in
    w(w(w(w(s3, b+13, 55), b+14, 56), b+15, 51), b+16, 57);

// "START 00:02:00"
fn w_start_msf(s: ints, ln: int, m0: int, m1: int, s0: int, s1: int, f0: int, f1: int) -> ints =
    let b = 2000 + ln * 32 in
    let st = w(w(w(w(w(w(s, b, 83), b+1, 84), b+2, 65), b+3, 82), b+4, 84), b+5, 32) in
    let a = w(w(w(st, b+6, m0), b+7, m1), b+8, 58) in
    let c = w(w(w(a, b+9, s0), b+10, s1), b+11, 58) in
    w(w(c, b+12, f0), b+13, f1);

fn w_pregap_msf(s: ints, ln: int, m0: int, m1: int, s0: int, s1: int, f0: int, f1: int) -> ints =
    let b = 2000 + ln * 32 in
    let st = w(w(w(w(w(w(w(s, b, 80), b+1, 82), b+2, 69), b+3, 71), b+4, 65), b+5, 80), b+6, 32) in
    let a = w(w(w(st, b+7, m0), b+8, m1), b+9, 58) in
    let c = w(w(w(a, b+10, s0), b+11, s1), b+12, 58) in
    w(w(c, b+13, f0), b+14, f1);

fn seed_valid_toc(s: ints) -> ints =
    let s0 = iterate(zero_buf_step, 512, s, 0) in
    let s1 = w(s0, 501, 3) in
    let s2 = w_cdrom(s1, 0) in
    let s3 = w_track_mode1(s2, 1) in
    w_datafile_abin(s3, 2);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_toc(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn run_valid_tests(s: ints) -> ints =
    let s0 = record_case(seed_valid_toc(s), 0, 0) in
    let s1 = record_case(w_cdda(w_audiofile_twav(w_track_audio(seed_valid_toc(s0), 1), 2), 0), 1, 0) in
    let s2 = record_case(w_cdrom_xa(seed_valid_toc(s1), 0), 2, 0) in
    let s3 = record_case(w_cdi(seed_valid_toc(s2), 0), 3, 0) in
    let s4 = record_case(w_track_m1raw(seed_valid_toc(s3), 1), 4, 0) in
    let s5 = record_case(w_track_mode2(seed_valid_toc(s4), 1), 5, 0) in
    let s6 = record_case(w_track_m2raw(seed_valid_toc(s5), 1), 6, 0) in
    let s7 = record_case(w_track_m2f1(seed_valid_toc(s6), 1), 7, 0) in
    let s8 = record_case(w_track_m2f2(seed_valid_toc(s7), 1), 8, 0) in
    // 9: with ISRC
    let s9 = record_case(w_isrc_valid(w(seed_valid_toc(s8), 501, 4), 3), 9, 0) in
    // 10: with START 00:02:00
    let s10 = record_case(w_start_msf(w(seed_valid_toc(s9), 501, 4), 3, 48, 48, 48, 50, 48, 48), 10, 0) in
    // 11: with PREGAP 00:02:00
    record_case(w_pregap_msf(w(seed_valid_toc(s10), 501, 4), 3, 48, 48, 48, 50, 48, 48), 11, 0);

fn run_msf_and_comment(s: ints) -> ints =
    // 12: valid DATAFILE with trailing MSF 01:59:74
    let s12a = w(seed_valid_toc(s), 2080, 32) in // space after closing '"'
    let s12b = w(w(w(w(s12a, 2081, 48), 2082, 49), 2083, 58), 2084, 53) in
    let s12 = record_case(w(w(w(w(s12b, 2085, 57), 2086, 58), 2087, 55), 2088, 52), 12, 0) in
    // 13: comment line "//"
    let s13a = w(seed_valid_toc(s12), 501, 4) in
    let s13 = record_case(w(w(s13a, 2096, 47), 2097, 47), 13, 0) in
    // 14: blank line
    let s14 = record_case(w(seed_valid_toc(s13), 501, 4), 14, 0) in
    // 15: valid quoted ISRC "USRC17607839"
    let s15a = w(seed_valid_toc(s14), 501, 4) in
    let s15b = w(w(w(w(w(s15a, 2096, 73), 2097, 83), 2098, 82), 2099, 67), 2100, 32) in
    let s15c = w(w(w(w(w(s15b, 2101, 34), 2102, 85), 2103, 83), 2104, 82), 2105, 67) in
    let s15d = w(w(w(w(s15c, 2106, 49), 2107, 55), 2108, 54), 2109, 48) in
    let s15 = record_case(w(w(w(w(w(s15d, 2110, 55), 2111, 56), 2112, 51), 2113, 57), 2114, 34), 15, 0) in
    // 16..18: bad MSF ss=60, ff=75, missing colon
    let s16 = record_case(w_start_msf(w(seed_valid_toc(s15), 501, 4), 3, 48, 48, 54, 48, 48, 48), 16, 9) in
    let s17 = record_case(w_start_msf(w(seed_valid_toc(s16), 501, 4), 3, 48, 48, 48, 48, 55, 53), 17, 9) in
    record_case(w(w_start_msf(w(seed_valid_toc(s17), 501, 4), 3, 48, 48, 48, 48, 48, 48), 2104, 45), 18, 9);

fn run_neg_guards(s: ints) -> ints =
    // 19..20: empty / n_lines > 16
    let s19 = record_case(w(seed_valid_toc(s), 501, 0), 19, 1) in
    let s20 = record_case(w(seed_valid_toc(s19), 501, 17), 20, 1) in
    // 21..23: binary bytes
    let s21 = record_case(w(seed_valid_toc(s20), 2010, 1), 21, 2) in
    let s22 = record_case(w(seed_valid_toc(s21), 2010, 127), 22, 2) in
    let s23 = record_case(w(seed_valid_toc(s22), 2010, 200), 23, 2) in
    // 24..25: unknown directives
    let s24 = record_case(w(w(seed_valid_toc(s23), 501, 4), 2096, 88), 24, 3) in
    let s25 = record_case(w(w(w(seed_valid_toc(s24), 501, 4), 2096, 70), 2097, 79), 25, 3) in
    // 26: duplicate disc type
    let s26 = record_case(w_cdda(w(seed_valid_toc(s25), 501, 4), 3), 26, 4) in
    // 27..28: bad track mode
    let s27 = record_case(w(seed_valid_toc(s26), 2042, 51), 27, 5) in // MODE3
    let s28 = record_case(w(seed_valid_toc(s27), 2038, 88), 28, 5) in // XODE1
    // 29..31: bad ISRC (short, bad char, trailing junk)
    let s29 = record_case(w(w_isrc_valid(w(seed_valid_toc(s28), 501, 4), 3), 2112, 0), 29, 6) in
    let s30 = record_case(w(w_isrc_valid(w(seed_valid_toc(s29), 501, 4), 3), 2105, 45), 30, 6) in
    record_case(w(w_isrc_valid(w(seed_valid_toc(s30), 501, 4), 3), 2113, 65), 31, 6);

fn run_file_and_global_guards(s: ints) -> ints =
    // 32..33: bad file syntax (no opening quote, empty "")
    let s32 = record_case(w(seed_valid_toc(s), 2073, 97), 32, 7) in
    let s33 = record_case(w(seed_valid_toc(s32), 2074, 34), 33, 7) in
    // 34..36: path traversal ('/', '\', '..')
    let s34 = record_case(w(seed_valid_toc(s33), 2075, 47), 34, 8) in
    let s35 = record_case(w(seed_valid_toc(s34), 2075, 92), 35, 8) in
    let s36 = record_case(w(w(seed_valid_toc(s35), 2074, 46), 2075, 46), 36, 8) in
    // 37: DATAFILE before TRACK
    let s37a = w(iterate(zero_buf_step, 512, s36, 0), 501, 3) in
    let s37 = record_case(w_track_mode1(w_datafile_abin(w_cdrom(s37a, 0), 1), 2), 37, 10) in
    // 38: missing disc type
    let s38a = w(iterate(zero_buf_step, 512, s37, 0), 501, 2) in
    let s38 = record_case(w_datafile_abin(w_track_mode1(s38a, 0), 1), 38, 11) in
    // 39: missing TRACK
    let s39a = w(iterate(zero_buf_step, 512, s38, 0), 501, 1) in
    let s39 = record_case(w_cdrom(s39a, 0), 39, 12) in
    // 40: missing FILE
    let s40a = w(iterate(zero_buf_step, 512, s39, 0), 501, 2) in
    let s40 = record_case(w_track_mode1(w_cdrom(s40a, 0), 1), 40, 13) in
    // 41..42: bad MSF on DATAFILE trailing, bad PREGAP ss=60
    let s41a = w(seed_valid_toc(s40), 2080, 32) in
    let s41b = w(w(w(w(s41a, 2081, 48), 2082, 49), 2083, 58), 2084, 54) in
    let s41 = record_case(w(w(w(w(s41b, 2085, 48), 2086, 58), 2087, 48), 2088, 48), 41, 9) in
    let s42 = record_case(w_pregap_msf(w(seed_valid_toc(s41), 501, 4), 3, 48, 48, 54, 48, 48, 48), 42, 9) in
    // 43: valid multi-track (CD_DA, 2 tracks)
    let s43a = w(iterate(zero_buf_step, 512, s42, 0), 501, 5) in
    let s43b = w_audiofile_twav(w_track_audio(w_cdda(s43a, 0), 1), 2) in
    record_case(w_audiofile_twav(w_track_audio(s43b, 3), 4), 43, 0);

fn tally_step(s: ints, i: int, _p: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let pass = r(s, 1) in
    let fail = r(s, 2) in
    let s1 = w(s, 1, pass + ((ok == 1) ? 1 : 0)) in
    w(s1, 2, fail + ((ok == 1) ? 0 : 1));

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(s, 0, 1414480708) in // 0x544F4344 ("TOCD")
    let s1 = w(s0, 1, 0) in
    let s2 = w(s1, 2, 0) in
    let s3 = w(s2, 3, total) in
    let s4 = iterate(tally_step, total, s3, 0) in
    let pass = r(s4, 1) in
    let fail = r(s4, 2) in
    w(s4, 4, (pass == total && fail == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = run_valid_tests(s) in
    let s2 = run_msf_and_comment(s1) in
    let s3 = run_neg_guards(s2) in
    let s4 = run_file_and_global_guards(s3) in
    finalize_summary(s4, 44);
