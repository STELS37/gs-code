// warc_iso28500_hdr_pure_gs_gate.gs
// ISO 28500 Web ARChive (.WARC) "WARC/1.0" / "WARC/1.1" record framing,
// mandatory header fields, Content-Length bounds, and trailing CRLFCRLF
// validator in pure GS zero-libc ELF64 (S1 functional syntax, single geo=8192 region).

// Slot map:
//   0: magic 0x57415243 ("WARC")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=42)
//   5: total parsed valid records across positive vectors
// 100: pos (offset in buf)
// 101: state (0=version, 1=header, 2=payload, 3=trailer, 9=error)
// 102: rec_count
// 103: err_code
// 104: seen_mask (bit0=WARC-Type, bit1=WARC-Date, bit2=WARC-Record-ID, bit3=Content-Length)
// 105: line_start
// 106: line_pos
// 107: col_pos (-1 if not seen on current line)
// 108: hdr_kind (1=Type, 2=Date, 3=Record-ID, 4=Content-Length, 5=other)
// 109: val_start
// 110: content_len
// 111: payload_rem
// 112: trailer_idx (0..3 expecting \r\n\r\n)
// 113: prev_cr
// 114: cl_has_digit
// 115: cl_first_zero
// 118: buf_len
// 300..343: per-vector pass flag (1=PASS, 0=FAIL)
// 400..443: per-vector actual err_code
// 500..799: input byte buffer (max 300 bytes)

fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);

fn sb(s: ints, off: int, val: int) -> ints = ints_set(s, 500 + off, val);

fn set_err(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 101, 9) in
    ints_set(s1, 103, code);

fn init_parser(s: ints, blen: int) -> ints =
    let s1 = ints_set(s, 100, 0) in
    let s2 = ints_set(s1, 101, 0) in
    let s3 = ints_set(s2, 102, 0) in
    let s4 = ints_set(s3, 103, 0) in
    let s5 = ints_set(s4, 104, 0) in
    let s6 = ints_set(s5, 105, 0) in
    let s7 = ints_set(s6, 106, 0) in
    let s8 = ints_set(s7, 107, -1) in
    let s9 = ints_set(s8, 108, 0) in
    let s10 = ints_set(s9, 109, -1) in
    let s11 = ints_set(s10, 110, 0) in
    let s12 = ints_set(s11, 111, 0) in
    let s13 = ints_set(s12, 112, 0) in
    let s14 = ints_set(s13, 113, 0) in
    let s15 = ints_set(s14, 114, 0) in
    let s16 = ints_set(s15, 115, 0) in
    ints_set(s16, 118, blen);

fn is_ver_ok(s: ints, ls: int, le: int) -> int =
    (le - ls) == 8 &&
    gb(s, ls + 0) == 87 &&
    gb(s, ls + 1) == 65 &&
    gb(s, ls + 2) == 82 &&
    gb(s, ls + 3) == 67 &&
    gb(s, ls + 4) == 47 &&
    gb(s, ls + 5) == 49 &&
    gb(s, ls + 6) == 46 &&
    (gb(s, ls + 7) == 48 || gb(s, ls + 7) == 49) ? 1 : 0;

fn match_warc_prefix(s: ints, ls: int) -> int =
    gb(s, ls + 0) == 87 &&
    gb(s, ls + 1) == 65 &&
    gb(s, ls + 2) == 82 &&
    gb(s, ls + 3) == 67 &&
    gb(s, ls + 4) == 45 ? 1 : 0;

fn match_hdr_kind(s: ints, ls: int, col: int) -> int =
    let nlen = col - ls in
    nlen == 9 && match_warc_prefix(s, ls) == 1 &&
        gb(s, ls + 5) == 84 && gb(s, ls + 6) == 121 && gb(s, ls + 7) == 112 && gb(s, ls + 8) == 101 ? 1 :
    nlen == 9 && match_warc_prefix(s, ls) == 1 &&
        gb(s, ls + 5) == 68 && gb(s, ls + 6) == 97 && gb(s, ls + 7) == 116 && gb(s, ls + 8) == 101 ? 2 :
    nlen == 14 && match_warc_prefix(s, ls) == 1 &&
        gb(s, ls + 5) == 82 && gb(s, ls + 6) == 101 && gb(s, ls + 7) == 99 && gb(s, ls + 8) == 111 &&
        gb(s, ls + 9) == 114 && gb(s, ls + 10) == 100 && gb(s, ls + 11) == 45 &&
        gb(s, ls + 12) == 73 && gb(s, ls + 13) == 68 ? 3 :
    nlen == 14 &&
        gb(s, ls + 0) == 67 && gb(s, ls + 1) == 111 && gb(s, ls + 2) == 110 && gb(s, ls + 3) == 116 &&
        gb(s, ls + 4) == 101 && gb(s, ls + 5) == 110 && gb(s, ls + 6) == 116 && gb(s, ls + 7) == 45 &&
        gb(s, ls + 8) == 76 && gb(s, ls + 9) == 101 && gb(s, ls + 10) == 110 && gb(s, ls + 11) == 103 &&
        gb(s, ls + 12) == 116 && gb(s, ls + 13) == 104 ? 4 :
    5;

fn is_warc_type_ok(s: ints, vs: int, le: int) -> int =
    let vlen = le - vs in
    vs < 0 || vlen <= 0 ? 0 :
    // warcinfo (8)
    vlen == 8 && gb(s, vs) == 119 && gb(s, vs + 1) == 97 && gb(s, vs + 2) == 114 && gb(s, vs + 3) == 99 &&
        gb(s, vs + 4) == 105 && gb(s, vs + 5) == 110 && gb(s, vs + 6) == 102 && gb(s, vs + 7) == 111 ? 1 :
    // response (8)
    vlen == 8 && gb(s, vs) == 114 && gb(s, vs + 1) == 101 && gb(s, vs + 2) == 115 && gb(s, vs + 3) == 112 &&
        gb(s, vs + 4) == 111 && gb(s, vs + 5) == 110 && gb(s, vs + 6) == 115 && gb(s, vs + 7) == 101 ? 1 :
    // resource (8)
    vlen == 8 && gb(s, vs) == 114 && gb(s, vs + 1) == 101 && gb(s, vs + 2) == 115 && gb(s, vs + 3) == 111 &&
        gb(s, vs + 4) == 117 && gb(s, vs + 5) == 114 && gb(s, vs + 6) == 99 && gb(s, vs + 7) == 101 ? 1 :
    // request (7)
    vlen == 7 && gb(s, vs) == 114 && gb(s, vs + 1) == 101 && gb(s, vs + 2) == 113 && gb(s, vs + 3) == 117 &&
        gb(s, vs + 4) == 101 && gb(s, vs + 5) == 115 && gb(s, vs + 6) == 116 ? 1 :
    // metadata (8)
    vlen == 8 && gb(s, vs) == 109 && gb(s, vs + 1) == 101 && gb(s, vs + 2) == 116 && gb(s, vs + 3) == 97 &&
        gb(s, vs + 4) == 100 && gb(s, vs + 5) == 97 && gb(s, vs + 6) == 116 && gb(s, vs + 7) == 97 ? 1 :
    // revisit (7)
    vlen == 7 && gb(s, vs) == 114 && gb(s, vs + 1) == 101 && gb(s, vs + 2) == 118 && gb(s, vs + 3) == 105 &&
        gb(s, vs + 4) == 115 && gb(s, vs + 5) == 105 && gb(s, vs + 6) == 116 ? 1 :
    // conversion (10)
    vlen == 10 && gb(s, vs) == 99 && gb(s, vs + 1) == 111 && gb(s, vs + 2) == 110 && gb(s, vs + 3) == 118 &&
        gb(s, vs + 4) == 101 && gb(s, vs + 5) == 114 && gb(s, vs + 6) == 115 && gb(s, vs + 7) == 105 &&
        gb(s, vs + 8) == 111 && gb(s, vs + 9) == 110 ? 1 :
    // continuation (12)
    vlen == 12 && gb(s, vs) == 99 && gb(s, vs + 1) == 111 && gb(s, vs + 2) == 110 && gb(s, vs + 3) == 116 &&
        gb(s, vs + 4) == 105 && gb(s, vs + 5) == 110 && gb(s, vs + 6) == 117 && gb(s, vs + 7) == 97 &&
        gb(s, vs + 8) == 116 && gb(s, vs + 9) == 105 && gb(s, vs + 10) == 111 && gb(s, vs + 11) == 110 ? 1 :
    0;

fn is_rid_ok(s: ints, vs: int, le: int) -> int =
    let vlen = le - vs in
    vs < 0 || vlen < 12 ? 0 :
    gb(s, vs + 0) == 60 &&
    gb(s, vs + 1) == 117 &&
    gb(s, vs + 2) == 114 &&
    gb(s, vs + 3) == 110 &&
    gb(s, vs + 4) == 58 &&
    gb(s, vs + 5) == 117 &&
    gb(s, vs + 6) == 117 &&
    gb(s, vs + 7) == 105 &&
    gb(s, vs + 8) == 100 &&
    gb(s, vs + 9) == 58 &&
    gb(s, le - 1) == 62 ? 1 : 0;

fn has_bit(mask: int, bit: int) -> int =
    ((mask / bit) % 2) == 1 ? 1 : 0;

fn finish_hdr_line(s: ints, i: int) -> ints =
    let ls = ints_get(s, 105, 0) in
    let col = ints_get(s, 107, -1) in
    let hk = ints_get(s, 108, 0) in
    let vs = ints_get(s, 109, -1) in
    let mask = ints_get(s, 104, 0) in
    let cl_has = ints_get(s, 114, 0) in
    col <= ls ? set_err(s, 9) :
    hk == 1 ?
        (has_bit(mask, 1) == 1 ? set_err(s, 3) :
         is_warc_type_ok(s, vs, i) == 0 ? set_err(s, 5) :
         let s1 = ints_set(s, 104, mask + 1) in ints_set(s1, 113, 1)) :
    hk == 2 ?
        (has_bit(mask, 2) == 1 ? set_err(s, 3) :
         vs < 0 || vs >= i ? set_err(s, 10) :
         let s1 = ints_set(s, 104, mask + 2) in ints_set(s1, 113, 1)) :
    hk == 3 ?
        (has_bit(mask, 4) == 1 ? set_err(s, 3) :
         is_rid_ok(s, vs, i) == 0 ? set_err(s, 11) :
         let s1 = ints_set(s, 104, mask + 4) in ints_set(s1, 113, 1)) :
    hk == 4 ?
        (has_bit(mask, 8) == 1 ? set_err(s, 3) :
         cl_has == 0 ? set_err(s, 6) :
         let s1 = ints_set(s, 104, mask + 8) in ints_set(s1, 113, 1)) :
    ints_set(s, 113, 1);

fn step_version(s: ints, i: int, b: int) -> ints =
    let prev_cr = ints_get(s, 113, 0) in
    let ls = ints_get(s, 105, 0) in
    let lp = ints_get(s, 106, 0) in
    prev_cr == 1 ?
        (b == 10 ?
            let s1 = ints_set(s, 113, 0) in
            let s2 = ints_set(s1, 101, 1) in
            let s3 = ints_set(s2, 105, i + 1) in
            let s4 = ints_set(s3, 106, 0) in
            let s5 = ints_set(s4, 107, -1) in
            let s6 = ints_set(s5, 108, 0) in
            ints_set(s6, 109, -1)
         : set_err(s, 2)) :
    b == 13 ?
        (is_ver_ok(s, ls, i) == 1 ? ints_set(s, 113, 1) : set_err(s, 1)) :
    b == 10 ? set_err(s, 2) :
    b < 32 || b > 126 ? set_err(s, 2) :
    ints_set(s, 106, lp + 1);

fn step_hdr_body(s: ints, i: int, b: int) -> ints =
    let ls = ints_get(s, 105, 0) in
    let lp = ints_get(s, 106, 0) in
    let col = ints_get(s, 107, -1) in
    let hk = ints_get(s, 108, 0) in
    let vs = ints_get(s, 109, -1) in
    let cl = ints_get(s, 110, 0) in
    let cl_has = ints_get(s, 114, 0) in
    let cl_fz = ints_get(s, 115, 0) in
    b < 32 || b > 126 ? set_err(s, 2) :
    col < 0 ?
        (b == 58 ?
            (i <= ls ? set_err(s, 9) :
             let k = match_hdr_kind(s, ls, i) in
             let s1 = ints_set(s, 107, i) in
             let s2 = ints_set(s1, 108, k) in
             let s3 = ints_set(s2, 109, -1) in
             let s4 = ints_set(s3, 106, lp + 1) in
             k == 4 ?
                 let s5 = ints_set(s4, 110, 0) in
                 let s6 = ints_set(s5, 114, 0) in
                 ints_set(s6, 115, 0)
             : s4)
         : b == 32 ? set_err(s, 9)
         : ints_set(s, 106, lp + 1)) :
    hk == 4 ?
        (b == 32 && cl_has == 0 ? ints_set(s, 106, lp + 1) :
         b >= 48 && b <= 57 ?
             (cl_has == 1 && cl_fz == 1 ? set_err(s, 6) :
              cl > 10000000 ? set_err(s, 6) :
              let d = b - 48 in
              let s1 = ints_set(s, 110, cl * 10 + d) in
              let s2 = ints_set(s1, 114, 1) in
              let s3 = ints_set(s2, 115, cl_has == 0 && d == 0 ? 1 : cl_fz) in
              let s4 = ints_set(s3, 109, vs < 0 ? i : vs) in
              ints_set(s4, 106, lp + 1))
         : set_err(s, 6)) :
    vs < 0 && b == 32 ? ints_set(s, 106, lp + 1) :
    let s1 = ints_set(s, 109, vs < 0 ? i : vs) in
    ints_set(s1, 106, lp + 1);

fn step_hdr_crlf(s: ints, i: int) -> ints =
    let lp = ints_get(s, 106, 0) in
    let mask = ints_get(s, 104, 0) in
    let cl = ints_get(s, 110, 0) in
    let blen = ints_get(s, 118, 0) in
    lp == 0 ?
        (mask != 15 ? set_err(s, 4) :
         i + 1 + cl + 4 > blen ? set_err(s, 7) :
         let s1 = ints_set(s, 113, 0) in
         cl > 0 ?
             let s2 = ints_set(s1, 101, 2) in
             ints_set(s2, 111, cl)
         :
             let s2 = ints_set(s1, 101, 3) in
             ints_set(s2, 112, 0)) :
    let s1 = ints_set(s, 113, 0) in
    let s2 = ints_set(s1, 105, i + 1) in
    let s3 = ints_set(s2, 106, 0) in
    let s4 = ints_set(s3, 107, -1) in
    let s5 = ints_set(s4, 108, 0) in
    ints_set(s5, 109, -1);

fn step_header(s: ints, i: int, b: int) -> ints =
    let prev_cr = ints_get(s, 113, 0) in
    let lp = ints_get(s, 106, 0) in
    prev_cr == 1 ?
        (b == 10 ? step_hdr_crlf(s, i) : set_err(s, 2)) :
    b == 13 ?
        (lp == 0 ? ints_set(s, 113, 1) : finish_hdr_line(s, i)) :
    b == 10 ? set_err(s, 2) :
    step_hdr_body(s, i, b);

fn step_payload(s: ints, i: int, b: int) -> ints =
    let rem = ints_get(s, 111, 0) in
    rem <= 1 ?
        let s1 = ints_set(s, 111, 0) in
        let s2 = ints_set(s1, 101, 3) in
        ints_set(s2, 112, 0)
    : ints_set(s, 111, rem - 1);

fn step_trailer(s: ints, i: int, b: int) -> ints =
    let ti = ints_get(s, 112, 0) in
    let rc = ints_get(s, 102, 0) in
    ti == 0 ? (b == 13 ? ints_set(s, 112, 1) : set_err(s, 8)) :
    ti == 1 ? (b == 10 ? ints_set(s, 112, 2) : set_err(s, 8)) :
    ti == 2 ? (b == 13 ? ints_set(s, 112, 3) : set_err(s, 8)) :
    ti == 3 ?
        (b == 10 ?
            let s1 = ints_set(s, 102, rc + 1) in
            let s2 = ints_set(s1, 101, 0) in
            let s3 = ints_set(s2, 104, 0) in
            let s4 = ints_set(s3, 105, i + 1) in
            let s5 = ints_set(s4, 106, 0) in
            let s6 = ints_set(s5, 107, -1) in
            let s7 = ints_set(s6, 108, 0) in
            let s8 = ints_set(s7, 109, -1) in
            let s9 = ints_set(s8, 110, 0) in
            let s10 = ints_set(s9, 112, 0) in
            ints_set(s10, 113, 0)
         : set_err(s, 8)) :
    set_err(s, 8);

fn warc_step(s: ints, i: int, p: int) -> ints =
    let st = ints_get(s, 101, 0) in
    st == 9 ? s :
    let b = gb(s, i) in
    st == 0 ? step_version(s, i, b) :
    st == 1 ? step_header(s, i, b) :
    st == 2 ? step_payload(s, i, b) :
    st == 3 ? step_trailer(s, i, b) :
    s;

fn validate_warc(s: ints, blen: int) -> ints =
    blen <= 0 ?
        let s1 = init_parser(s, 0) in
        set_err(s1, 1) :
    let s1 = init_parser(s, blen) in
    let s2 = iterate(warc_step, blen, s1, 0) in
    let err = ints_get(s2, 103, 0) in
    let st = ints_get(s2, 101, 0) in
    let rc = ints_get(s2, 102, 0) in
    let lp = ints_get(s2, 106, 0) in
    let pc = ints_get(s2, 113, 0) in
    err != 0 ? s2 :
    rc > 0 && st == 0 && lp == 0 && pc == 0 ? s2 :
    set_err(s2, 12);

// --- Vector builders (pure byte writes into s[500..]) ---

fn put_crlf(s: ints, p: int) -> ints =
    let s1 = sb(s, p, 13) in
    sb(s1, p + 1, 10);

fn put_trailer(s: ints, p: int) -> ints =
    let s1 = put_crlf(s, p) in
    put_crlf(s1, p + 2);

// "WARC/1.<v>\r\n" (10 bytes) where v=48 ('0') or 49 ('1')
fn put_ver(s: ints, p: int, v: int) -> ints =
    let s1 = sb(s, p + 0, 87) in
    let s2 = sb(s1, p + 1, 65) in
    let s3 = sb(s2, p + 2, 82) in
    let s4 = sb(s3, p + 3, 67) in
    let s5 = sb(s4, p + 4, 47) in
    let s6 = sb(s5, p + 5, 49) in
    let s7 = sb(s6, p + 6, 46) in
    let s8 = sb(s7, p + 7, v) in
    put_crlf(s8, p + 8);

// "WARC-Type: " (11 bytes)
fn put_t_pfx(s: ints, p: int) -> ints =
    let s1 = sb(s, p + 0, 87) in
    let s2 = sb(s1, p + 1, 65) in
    let s3 = sb(s2, p + 2, 82) in
    let s4 = sb(s3, p + 3, 67) in
    let s5 = sb(s4, p + 4, 45) in
    let s6 = sb(s5, p + 5, 84) in
    let s7 = sb(s6, p + 6, 121) in
    let s8 = sb(s7, p + 7, 112) in
    let s9 = sb(s8, p + 8, 101) in
    let s10 = sb(s9, p + 9, 58) in
    sb(s10, p + 10, 32);

fn put_type_warcinfo(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 119) in let s3 = sb(s2, p + 12, 97) in
    let s4 = sb(s3, p + 13, 114) in let s5 = sb(s4, p + 14, 99) in
    let s6 = sb(s5, p + 15, 105) in let s7 = sb(s6, p + 16, 110) in
    let s8 = sb(s7, p + 17, 102) in let s9 = sb(s8, p + 18, 111) in
    put_crlf(s9, p + 19); // len 21

fn put_type_response(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 114) in let s3 = sb(s2, p + 12, 101) in
    let s4 = sb(s3, p + 13, 115) in let s5 = sb(s4, p + 14, 112) in
    let s6 = sb(s5, p + 15, 111) in let s7 = sb(s6, p + 16, 110) in
    let s8 = sb(s7, p + 17, 115) in let s9 = sb(s8, p + 18, 101) in
    put_crlf(s9, p + 19); // len 21

fn put_type_resource(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 114) in let s3 = sb(s2, p + 12, 101) in
    let s4 = sb(s3, p + 13, 115) in let s5 = sb(s4, p + 14, 111) in
    let s6 = sb(s5, p + 15, 117) in let s7 = sb(s6, p + 16, 114) in
    let s8 = sb(s7, p + 17, 99) in let s9 = sb(s8, p + 18, 101) in
    put_crlf(s9, p + 19); // len 21

fn put_type_request(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 114) in let s3 = sb(s2, p + 12, 101) in
    let s4 = sb(s3, p + 13, 113) in let s5 = sb(s4, p + 14, 117) in
    let s6 = sb(s5, p + 15, 101) in let s7 = sb(s6, p + 16, 115) in
    let s8 = sb(s7, p + 17, 116) in
    put_crlf(s8, p + 18); // len 20

fn put_type_metadata(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 109) in let s3 = sb(s2, p + 12, 101) in
    let s4 = sb(s3, p + 13, 116) in let s5 = sb(s4, p + 14, 97) in
    let s6 = sb(s5, p + 15, 100) in let s7 = sb(s6, p + 16, 97) in
    let s8 = sb(s7, p + 17, 116) in let s9 = sb(s8, p + 18, 97) in
    put_crlf(s9, p + 19); // len 21

fn put_type_revisit(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 114) in let s3 = sb(s2, p + 12, 101) in
    let s4 = sb(s3, p + 13, 118) in let s5 = sb(s4, p + 14, 105) in
    let s6 = sb(s5, p + 15, 115) in let s7 = sb(s6, p + 16, 105) in
    let s8 = sb(s7, p + 17, 116) in
    put_crlf(s8, p + 18); // len 20

fn put_type_conversion(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 99) in let s3 = sb(s2, p + 12, 111) in
    let s4 = sb(s3, p + 13, 110) in let s5 = sb(s4, p + 14, 118) in
    let s6 = sb(s5, p + 15, 101) in let s7 = sb(s6, p + 16, 114) in
    let s8 = sb(s7, p + 17, 115) in let s9 = sb(s8, p + 18, 105) in
    let s10 = sb(s9, p + 19, 111) in let s11 = sb(s10, p + 20, 110) in
    put_crlf(s11, p + 21); // len 23

fn put_type_continuation(s: ints, p: int) -> ints =
    let s1 = put_t_pfx(s, p) in
    let s2 = sb(s1, p + 11, 99) in let s3 = sb(s2, p + 12, 111) in
    let s4 = sb(s3, p + 13, 110) in let s5 = sb(s4, p + 14, 116) in
    let s6 = sb(s5, p + 15, 105) in let s7 = sb(s6, p + 16, 110) in
    let s8 = sb(s7, p + 17, 117) in let s9 = sb(s8, p + 18, 97) in
    let s10 = sb(s9, p + 19, 116) in let s11 = sb(s10, p + 20, 105) in
    let s12 = sb(s11, p + 21, 111) in let s13 = sb(s12, p + 22, 110) in
    put_crlf(s13, p + 23); // len 25

// "WARC-Date: 2026-12-25T00:00:00Z\r\n" (33 bytes)
fn put_date(s: ints, p: int) -> ints =
    let s1 = sb(s, p + 0, 87) in let s2 = sb(s1, p + 1, 65) in
    let s3 = sb(s2, p + 2, 82) in let s4 = sb(s3, p + 3, 67) in
    let s5 = sb(s4, p + 4, 45) in let s6 = sb(s5, p + 5, 68) in
    let s7 = sb(s6, p + 6, 97) in let s8 = sb(s7, p + 7, 116) in
    let s9 = sb(s8, p + 8, 101) in let s10 = sb(s9, p + 9, 58) in
    let s11 = sb(s10, p + 10, 32) in let s12 = sb(s11, p + 11, 50) in
    let s13 = sb(s12, p + 12, 48) in let s14 = sb(s13, p + 13, 50) in
    let s15 = sb(s14, p + 14, 54) in let s16 = sb(s15, p + 15, 45) in
    let s17 = sb(s16, p + 16, 49) in let s18 = sb(s17, p + 17, 50) in
    let s19 = sb(s18, p + 18, 45) in let s20 = sb(s19, p + 19, 50) in
    let s21 = sb(s20, p + 20, 53) in let s22 = sb(s21, p + 21, 84) in
    let s23 = sb(s22, p + 22, 48) in let s24 = sb(s23, p + 23, 48) in
    let s25 = sb(s24, p + 24, 58) in let s26 = sb(s25, p + 25, 48) in
    let s27 = sb(s26, p + 26, 48) in let s28 = sb(s27, p + 27, 58) in
    let s29 = sb(s28, p + 28, 48) in let s30 = sb(s29, p + 29, 48) in
    let s31 = sb(s30, p + 30, 90) in
    put_crlf(s31, p + 31);

// "WARC-Record-ID: <urn:uuid:1>\r\n" (30 bytes)
fn put_rid(s: ints, p: int) -> ints =
    let s1 = sb(s, p + 0, 87) in let s2 = sb(s1, p + 1, 65) in
    let s3 = sb(s2, p + 2, 82) in let s4 = sb(s3, p + 3, 67) in
    let s5 = sb(s4, p + 4, 45) in let s6 = sb(s5, p + 5, 82) in
    let s7 = sb(s6, p + 6, 101) in let s8 = sb(s7, p + 7, 99) in
    let s9 = sb(s8, p + 8, 111) in let s10 = sb(s9, p + 9, 114) in
    let s11 = sb(s10, p + 10, 100) in let s12 = sb(s11, p + 11, 45) in
    let s13 = sb(s12, p + 12, 73) in let s14 = sb(s13, p + 13, 68) in
    let s15 = sb(s14, p + 14, 58) in let s16 = sb(s15, p + 15, 32) in
    let s17 = sb(s16, p + 16, 60) in let s18 = sb(s17, p + 17, 117) in
    let s19 = sb(s18, p + 18, 114) in let s20 = sb(s19, p + 19, 110) in
    let s21 = sb(s20, p + 20, 58) in let s22 = sb(s21, p + 21, 117) in
    let s23 = sb(s22, p + 22, 117) in let s24 = sb(s23, p + 23, 105) in
    let s25 = sb(s24, p + 24, 100) in let s26 = sb(s25, p + 25, 58) in
    let s27 = sb(s26, p + 26, 49) in let s28 = sb(s27, p + 27, 62) in
    put_crlf(s28, p + 28);

// "Content-Length: " (16 bytes)
fn put_cl_pfx(s: ints, p: int) -> ints =
    let s1 = sb(s, p + 0, 67) in let s2 = sb(s1, p + 1, 111) in
    let s3 = sb(s2, p + 2, 110) in let s4 = sb(s3, p + 3, 116) in
    let s5 = sb(s4, p + 4, 101) in let s6 = sb(s5, p + 5, 110) in
    let s7 = sb(s6, p + 6, 116) in let s8 = sb(s7, p + 7, 45) in
    let s9 = sb(s8, p + 8, 76) in let s10 = sb(s9, p + 9, 101) in
    let s11 = sb(s10, p + 10, 110) in let s12 = sb(s11, p + 11, 103) in
    let s13 = sb(s12, p + 12, 116) in let s14 = sb(s13, p + 13, 104) in
    let s15 = sb(s14, p + 14, 58) in sb(s15, p + 15, 32);

// "Content-Length: <c>\r\n" (19 bytes)
fn put_cl1(s: ints, p: int, c: int) -> ints =
    let s1 = put_cl_pfx(s, p) in
    let s2 = sb(s1, p + 16, c) in
    put_crlf(s2, p + 17);

// "Content-Length: <c0><c1>\r\n" (20 bytes)
fn put_cl2(s: ints, p: int, c0: int, c1: int) -> ints =
    let s1 = put_cl_pfx(s, p) in
    let s2 = sb(s1, p + 16, c0) in
    let s3 = sb(s2, p + 17, c1) in
    put_crlf(s3, p + 18);

// Standard valid header block ending at p+103 for 8-char type, CL=0:
// ver(10) + type(21) + date(33) + rid(30) + cl1(19) + crlf(2) + trailer(4) = 119 bytes
fn put_std_rest(s: ints, p: int, cl_ch: int) -> ints =
    let s1 = put_date(s, p) in         // +33
    let s2 = put_rid(s1, p + 33) in    // +30 -> +63
    let s3 = put_cl1(s2, p + 63, cl_ch) in // +19 -> +82
    put_crlf(s3, p + 82);              // +2  -> +84

fn put_basic_rec(s: ints, p: int, ver_b: int) -> ints =
    let s1 = put_ver(s, p, ver_b) in          // 10
    let s2 = put_type_warcinfo(s1, p + 10) in // 21 -> 31
    let s3 = put_std_rest(s2, p + 31, 48) in  // 84 -> 115
    put_trailer(s3, p + 115);                 // 4  -> 119

// Build and record result for one vector
fn rec_vec(s: ints, idx: int, blen: int, exp_err: int) -> ints =
    let p = ints_get(s, 1, 0) in
    let f = ints_get(s, 2, 0) in
    let t = ints_get(s, 3, 0) in
    let s_run = validate_warc(s, blen) in
    let err = ints_get(s_run, 103, 0) in
    let ok = err == exp_err ? 1 : 0 in
    let np = ok == 1 ? p + 1 : p in
    let nf = ok == 1 ? f : f + 1 in
    let s1 = ints_set(s_run, 1, np) in
    let s2 = ints_set(s1, 2, nf) in
    let s3 = ints_set(s2, 3, t + 1) in
    let s4 = ints_set(s3, 300 + idx, ok) in
    ints_set(s4, 400 + idx, err);

fn run_tests_a(s: ints) -> ints =
    // 0: WARC/1.0 warcinfo CL=0
    let s0 = rec_vec(put_basic_rec(s, 0, 48), 0, 119, 0) in
    // 1: WARC/1.0 response CL=0
    let r1 = put_trailer(put_std_rest(put_type_response(put_ver(s0, 0, 48), 10), 31, 48), 115) in
    let s1 = rec_vec(r1, 1, 119, 0) in
    // 2: WARC/1.0 resource CL=0
    let r2 = put_trailer(put_std_rest(put_type_resource(put_ver(s1, 0, 48), 10), 31, 48), 115) in
    let s2 = rec_vec(r2, 2, 119, 0) in
    // 3: WARC/1.0 request CL=0 (type len 20 -> rest at 30, trailer at 114, total 118)
    let r3 = put_trailer(put_std_rest(put_type_request(put_ver(s2, 0, 48), 10), 30, 48), 114) in
    let s3 = rec_vec(r3, 3, 118, 0) in
    // 4: WARC/1.0 metadata CL=0
    let r4 = put_trailer(put_std_rest(put_type_metadata(put_ver(s3, 0, 48), 10), 31, 48), 115) in
    let s4 = rec_vec(r4, 4, 119, 0) in
    // 5: WARC/1.0 revisit CL=0 (total 118)
    let r5 = put_trailer(put_std_rest(put_type_revisit(put_ver(s4, 0, 48), 10), 30, 48), 114) in
    let s5 = rec_vec(r5, 5, 118, 0) in
    // 6: WARC/1.0 conversion CL=0 (type len 23 -> rest at 33, trailer at 117, total 121)
    let r6 = put_trailer(put_std_rest(put_type_conversion(put_ver(s5, 0, 48), 10), 33, 48), 117) in
    let s6 = rec_vec(r6, 6, 121, 0) in
    // 7: WARC/1.0 continuation CL=0 (type len 25 -> rest at 35, trailer at 119, total 123)
    let r7 = put_trailer(put_std_rest(put_type_continuation(put_ver(s6, 0, 48), 10), 35, 48), 119) in
    let s7 = rec_vec(r7, 7, 123, 0) in
    // 8: WARC/1.1 warcinfo CL=0
    let s8 = rec_vec(put_basic_rec(s7, 0, 49), 8, 119, 0) in
    // 9: WARC/1.0 payload CL=3 ("abc")
    let r9a = put_std_rest(put_type_warcinfo(put_ver(s8, 0, 48), 10), 31, 51) in
    let r9b = sb(sb(sb(r9a, 115, 97), 116, 98), 117, 99) in
    let s9 = rec_vec(put_trailer(r9b, 118), 9, 122, 0) in
    // 10: WARC/1.1 payload CL=5 ("hello")
    let r10a = put_std_rest(put_type_response(put_ver(s9, 0, 49), 10), 31, 53) in
    let r10b = sb(sb(sb(sb(sb(r10a, 115, 104), 116, 101), 117, 108), 118, 108), 119, 111) in
    let s10 = rec_vec(put_trailer(r10b, 120), 10, 124, 0) in
    // 11: Two sequential records (WARC/1.0 + WARC/1.1 = 238 bytes)
    let r11 = put_basic_rec(put_basic_rec(s10, 0, 48), 119, 49) in
    let s11 = rec_vec(r11, 11, 238, 0) in
    s11;

fn run_tests_b(s: ints) -> ints =
    // 12: Extra custom header "X: ok\r\n" (7 bytes) before final CRLF
    let r12a = put_cl1(put_rid(put_date(put_type_warcinfo(put_ver(s, 0, 48), 10), 31), 64), 94, 48) in // 113
    let r12b = put_crlf(sb(sb(sb(sb(sb(r12a, 113, 88), 114, 58), 115, 32), 116, 111), 117, 107), 118) in // 120
    let s12 = rec_vec(put_trailer(put_crlf(r12b, 120), 122), 12, 126, 0) in
    // 13: No space after colon on Content-Length ("Content-Length:0\r\n", 18 bytes)
    let r13a = put_rid(put_date(put_type_warcinfo(put_ver(s12, 0, 48), 10), 31), 64) in // 94
    let r13b = put_crlf(sb(put_cl_pfx(r13a, 94), 109, 48), 110) in // overwrite space at 94+15=109 with '0', CRLF at 110..111
    let s13 = rec_vec(put_trailer(put_crlf(r13b, 112), 114), 13, 118, 0) in
    // 14: Multiple leading spaces after colon on Content-Length ("Content-Length:   0\r\n", 21 bytes)
    let r14a = put_rid(put_date(put_type_warcinfo(put_ver(s13, 0, 48), 10), 31), 64) in // 94
    let r14b = put_crlf(sb(sb(sb(put_cl_pfx(r14a, 94), 110, 32), 111, 32), 112, 48), 113) in // 115
    let s14 = rec_vec(put_trailer(put_crlf(r14b, 115), 117), 14, 121, 0) in
    // 15: Reordered mandatory headers (CL, RID, Date, Type)
    let r15a = put_ver(s14, 0, 48) in // 10
    let r15b = put_type_warcinfo(put_date(put_rid(put_cl1(r15a, 10, 48), 29), 59), 92) in // 113
    let s15 = rec_vec(put_trailer(put_crlf(r15b, 113), 115), 15, 119, 0) in
    // 16: Empty buffer -> err=1
    let s16 = rec_vec(s15, 16, 0, 1) in
    // 17: Bad version WARC/1.2 -> err=1
    let s17 = rec_vec(put_basic_rec(s16, 0, 50), 17, 119, 1) in
    // 18: Bad version WARC/0.9 -> err=1
    let r18 = sb(sb(put_basic_rec(s17, 0, 57), 5, 48), 7, 57) in
    let s18 = rec_vec(r18, 18, 119, 1) in
    // 19: Bad version "WARC/1.00\r\n" -> err=1
    let r19 = sb(sb(sb(put_ver(s18, 0, 48), 8, 48), 9, 13), 10, 10) in
    let s19 = rec_vec(r19, 19, 11, 1) in
    // 20: Bad version "HTTP/1.1\r\n" -> err=1
    let r20 = sb(sb(sb(sb(put_ver(s19, 0, 49), 0, 72), 1, 84), 2, 84), 3, 80) in
    let s20 = rec_vec(r20, 20, 10, 1) in
    // 21: LF-only version line "WARC/1.0\n" -> err=2
    let r21 = sb(put_ver(s20, 0, 48), 8, 10) in
    let s21 = rec_vec(r21, 21, 9, 2) in
    // 22: CR-only version line "WARC/1.0\rX" -> err=2
    let r22 = sb(put_ver(s21, 0, 48), 9, 88) in
    let s22 = rec_vec(r22, 22, 10, 2) in
    s22;

fn run_tests_c(s: ints) -> ints =
    // 23: Missing WARC-Type -> err=4
    let r23 = put_trailer(put_std_rest(put_ver(s, 0, 48), 10, 48), 94) in
    let s23 = rec_vec(r23, 23, 98, 4) in
    // 24: Missing WARC-Date -> err=4
    let r24 = put_trailer(put_crlf(put_cl1(put_rid(put_type_warcinfo(put_ver(s23, 0, 48), 10), 31), 61, 48), 80), 82) in
    let s24 = rec_vec(r24, 24, 86, 4) in
    // 25: Missing WARC-Record-ID -> err=4
    let r25 = put_trailer(put_crlf(put_cl1(put_date(put_type_warcinfo(put_ver(s24, 0, 48), 10), 31), 64, 48), 83), 85) in
    let s25 = rec_vec(r25, 25, 89, 4) in
    // 26: Missing Content-Length -> err=4
    let r26 = put_trailer(put_crlf(put_rid(put_date(put_type_warcinfo(put_ver(s25, 0, 48), 10), 31), 64), 94), 96) in
    let s26 = rec_vec(r26, 26, 100, 4) in
    // 27: Duplicate WARC-Type -> err=3
    let r27 = put_type_warcinfo(put_type_warcinfo(put_ver(s26, 0, 48), 10), 31) in
    let s27 = rec_vec(r27, 27, 52, 3) in
    // 28: Duplicate WARC-Date -> err=3
    let r28 = put_date(put_date(put_type_warcinfo(put_ver(s27, 0, 48), 10), 31), 64) in
    let s28 = rec_vec(r28, 28, 97, 3) in
    // 29: Duplicate WARC-Record-ID -> err=3
    let r29 = put_rid(put_rid(put_date(put_type_warcinfo(put_ver(s28, 0, 48), 10), 31), 64), 94) in
    let s29 = rec_vec(r29, 29, 124, 3) in
    // 30: Duplicate Content-Length -> err=3
    let r30 = put_cl1(put_cl1(put_rid(put_date(put_type_warcinfo(put_ver(s29, 0, 48), 10), 31), 64), 94, 48), 113, 48) in
    let s30 = rec_vec(r30, 30, 132, 3) in
    // 31: Unknown WARC-Type ("bogus") -> err=5
    let r31a = put_t_pfx(put_ver(s30, 0, 48), 10) in // 21
    let r31b = put_crlf(sb(sb(sb(sb(sb(r31a, 21, 98), 22, 111), 23, 103), 24, 117), 25, 115), 26) in // 28
    let s31 = rec_vec(r31b, 31, 28, 5) in
    // 32: Empty WARC-Type -> err=5
    let r32 = put_crlf(put_t_pfx(put_ver(s31, 0, 48), 10), 21) in // 23
    let s32 = rec_vec(r32, 32, 23, 5) in
    // 33: Empty WARC-Date -> err=10
    let r33 = put_crlf(put_date(put_type_warcinfo(put_ver(s32, 0, 48), 10), 31), 42) in // truncate after "WARC-Date: " (31+11=42)
    let s33 = rec_vec(r33, 33, 44, 10) in
    s33;

fn run_tests_d(s: ints) -> ints =
    // 34: Bad WARC-Record-ID (not <urn:uuid:...>) -> err=11
    let r34 = sb(put_rid(put_date(put_type_warcinfo(put_ver(s, 0, 48), 10), 31), 64), 81, 88) in // overwrite 'u' at 64+17=81 with 'X'
    let s34 = rec_vec(r34, 34, 94, 11) in
    // 35: Bad WARC-Record-ID (missing trailing '>') -> err=11
    let r35 = sb(put_rid(put_date(put_type_warcinfo(put_ver(s34, 0, 48), 10), 31), 64), 91, 88) in // overwrite '>' at 64+27=91 with 'X'
    let s35 = rec_vec(r35, 35, 94, 11) in
    // 36: Empty Content-Length -> err=6
    let r36 = put_crlf(put_cl_pfx(put_rid(put_date(put_type_warcinfo(put_ver(s35, 0, 48), 10), 31), 64), 94), 110) in
    let s36 = rec_vec(r36, 36, 112, 6) in
    // 37: Content-Length leading zero "01" -> err=6
    let r37 = put_cl2(put_rid(put_date(put_type_warcinfo(put_ver(s36, 0, 48), 10), 31), 64), 94, 48, 49) in
    let s37 = rec_vec(r37, 37, 114, 6) in
    // 38: Content-Length negative "-1" -> err=6
    let r38 = put_cl2(put_rid(put_date(put_type_warcinfo(put_ver(s37, 0, 48), 10), 31), 64), 94, 45, 49) in
    let s38 = rec_vec(r38, 38, 114, 6) in
    // 39: Content-Length non-digit "1a" -> err=6
    let r39 = put_cl2(put_rid(put_date(put_type_warcinfo(put_ver(s38, 0, 48), 10), 31), 64), 94, 49, 97) in
    let s39 = rec_vec(r39, 39, 114, 6) in
    // 40: Content-Length trailing space "1 " -> err=6
    let r40 = put_cl2(put_rid(put_date(put_type_warcinfo(put_ver(s39, 0, 48), 10), 31), 64), 94, 49, 32) in
    let s40 = rec_vec(r40, 40, 114, 6) in
    // 41: Control byte (0x07 BEL) in header value -> err=2
    let r41 = sb(put_basic_rec(s40, 0, 48), 45, 7) in
    let s41 = rec_vec(r41, 41, 119, 2) in
    // 42: OOB payload (Content-Length: 9 with only 3 bytes left) -> err=7
    let r42 = put_trailer(put_std_rest(put_type_warcinfo(put_ver(s41, 0, 48), 10), 31, 57), 115) in
    let s42 = rec_vec(r42, 42, 119, 7) in
    // 43: Bad trailing separator (\r\n\rX) -> err=8
    let r43 = sb(put_basic_rec(s42, 0, 48), 118, 88) in
    let s43 = rec_vec(r43, 43, 119, 8) in
    s43;

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1463898691) in // 0x57415243 ("WARC")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let s8 = run_tests_d(s7) in
    let pass = ints_get(s8, 1, 0) in
    let fail = ints_get(s8, 2, 0) in
    let tot = ints_get(s8, 3, 0) in
    let ok = fail == 0 && pass == tot && tot >= 42 ? 1 : 0 in
    ints_set(s8, 4, ok);
