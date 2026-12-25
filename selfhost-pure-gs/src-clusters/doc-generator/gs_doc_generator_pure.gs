// Pure-GS Zero-Libc Core: gs_doc_generator_pure
// Full differential-parity Markdown/HTML escaping, generated-banner verification,
// table/section/TOC/slug/trim renderers, and TSV provider/index/graph renderers
// matching selfhost-pure-gs/src-clusters/doc-generator/gs_doc_generator.c.
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..1023]    : Input A bytes (text / title / TSV input)
//   s[1024..1535] : Input B bytes (section body for op 3 / op 5; prefix for op 13)
//   s[1536..1547] : internal TSV field start offsets (up to 12)
//   s[1552..1563] : internal TSV field lengths (up to 12)
//   s[2048]       : magic 1145521969 ("DOC1")
//   s[2049]       : op (1..14, 99=selftest)
//     1  = escape (A -> escaped out)
//     2  = is-generated (A -> aux0=0/1)
//     3  = emit-md-section (A=title, B=body -> out)
//     4  = emit-toc (A=newline-separated titles -> out)
//     5  = emit-html-section (A=title, B=body -> out)
//     6  = trim-end-add-nl (A -> trimmed+NL out)
//     7  = render-provider-tsv (A=TSV -> out; err=3 E_BAD_TSV, err=4 E_OVERFLOW)
//     8  = render-index-tsv (A=TSV -> out; err=3 E_BAD_TSV, err=4 E_OVERFLOW)
//     9  = render-graph-tsv (A=TSV -> out; err=3 E_BAD_TSV, err=4 E_OVERFLOW)
//     10 = tbl-hdr (A=TSV header cols -> out)
//     11 = tbl-row (A=TSV row cols -> out)
//     12 = split-tsv-count (A=line -> aux0=field count; err=3 if >12 fields)
//     13 = starts-with (A=text, B=prefix -> aux0=0/1)
//     14 = slugify (A=text -> out)
//     99 = selftest (returns ok=1, aux0=passed, aux1=total)
//   s[2050]       : lenA (0..1024)
//   s[2051]       : lenB (0..512)
//   s[2052]       : flags (must be 0)
//   s[2560..3967] : Output bytes (max 1408 bytes)
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code (0=OK, 1=BAD_REQ, 2=BAD_LEN, 3=BAD_TSV, 4=OVERFLOW)
//   s[3970]       : out_len
//   s[3971]       : aux0
//   s[3972]       : aux1

fn doc_magic() -> int = 1145521969;
fn doc_out() -> int = 2560;
fn doc_cap() -> int = 1408;

fn doc_b(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn doc_set_hdr(s:ints, ok:int, err:int, olen:int, a0:int, a1:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  ints_set(s3, 3972, a1);

fn doc_fail(s:ints, err:int) -> ints =
  doc_set_hdr(s, 0, err, 0, 0, 0);

// Output writer using s[3980] as cursor, s[3982] as overflow flag
fn doc_ob_reset(s:ints) -> ints =
  ints_set(ints_set(s, 3980, 0), 3982, 0);

fn doc_ch(s:ints, c:int) -> ints =
  let ol = ints_get(s, 3980, 0) in
  ol >= doc_cap() ? ints_set(s, 3982, 1) :
  ints_set(ints_set(s, doc_out() + ol, c), 3980, ol + 1);

fn doc_c2(s:ints, a:int, b:int) -> ints =
  doc_ch(doc_ch(s, a), b);

fn doc_c3(s:ints, a:int, b:int, c:int) -> ints =
  doc_ch(doc_c2(s, a, b), c);

fn doc_c4(s:ints, a:int, b:int, c:int, d:int) -> ints =
  doc_c2(doc_c2(s, a, b), c, d);

fn doc_c5(s:ints, a:int, b:int, c:int, d:int, e:int) -> ints =
  doc_ch(doc_c4(s, a, b, c, d), e);

fn doc_c6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  doc_c3(doc_c3(s, a, b, c), d, e, f);

fn doc_raw_step(s:ints, i:int, base:int) -> ints =
  doc_ch(s, doc_b(s, base + i));

fn doc_put_raw(s:ints, base:int, ln:int) -> ints =
  ln <= 0 ? s : iterate(doc_raw_step, ln, s, base);

// Exact ob_esc_mem escape table from gs_doc_generator.c
fn doc_esc_char(s:ints, c:int) -> ints =
  c == 38  ? doc_c5(s, 38, 97, 109, 112, 59) :           // & -> &amp;
  c == 60  ? doc_c4(s, 38, 108, 116, 59) :               // < -> &lt;
  c == 62  ? doc_c4(s, 38, 103, 116, 59) :               // > -> &gt;
  c == 124 ? doc_c6(s, 38, 35, 49, 50, 52, 59) :         // | -> &#124;
  c == 13  ? doc_ch(s, 32) :                             // \r -> ' '
  c == 10  ? doc_ch(s, 32) :                             // \n -> ' '
  c == 91  ? doc_c5(s, 38, 35, 57, 49, 59) :             // [ -> &#91;
  c == 93  ? doc_c5(s, 38, 35, 57, 51, 59) :             // ] -> &#93;
  c == 126 ? doc_c6(s, 38, 35, 49, 50, 54, 59) :         // ~ -> &#126;
  c == 42  ? doc_c5(s, 38, 35, 52, 50, 59) :             // * -> &#42;
  c == 95  ? doc_c5(s, 38, 35, 57, 53, 59) :             // _ -> &#95;
  c == 96  ? doc_c5(s, 38, 35, 57, 54, 59) :             // ` -> &#96;
  doc_ch(s, c);

fn doc_esc_step(s:ints, i:int, base:int) -> ints =
  doc_esc_char(s, doc_b(s, base + i));

fn doc_put_esc(s:ints, base:int, ln:int) -> ints =
  ln <= 0 ? s : iterate(doc_esc_step, ln, s, base);

fn doc_escape_op(s:ints, la:int) -> ints =
  let s0 = doc_ob_reset(s) in
  let s1 = doc_put_esc(s0, 0, la) in
  let ol = ints_get(s1, 3980, 0) in
  let ovf = ints_get(s1, 3982, 0) in
  ovf != 0 ? doc_fail(s1, 4) : doc_set_hdr(s1, 1, 0, ol, ol, 0);

// Exact GENERATED_BANNER (106 chars) + '\n' (char 106)
fn doc_banner_char(i:int) -> int =
  i == 0 ? 60 : i == 1 ? 33 : i == 2 ? 45 : i == 3 ? 45 : i == 4 ? 32 :
  i == 5 ? 71 : i == 6 ? 101 : i == 7 ? 110 : i == 8 ? 101 : i == 9 ? 114 :
  i == 10 ? 97 : i == 11 ? 116 : i == 12 ? 101 : i == 13 ? 100 : i == 14 ? 32 :
  i == 15 ? 98 : i == 16 ? 121 : i == 17 ? 32 : i == 18 ? 71 : i == 19 ? 83 :
  i == 20 ? 32 : i == 21 ? 67 : i == 22 ? 111 : i == 23 ? 100 : i == 24 ? 101 :
  i == 25 ? 46 : i == 26 ? 32 : i == 27 ? 83 : i == 28 ? 111 : i == 29 ? 117 :
  i == 30 ? 114 : i == 31 ? 99 : i == 32 ? 101 : i == 33 ? 32 : i == 34 ? 111 :
  i == 35 ? 102 : i == 36 ? 32 : i == 37 ? 116 : i == 38 ? 114 : i == 39 ? 117 :
  i == 40 ? 116 : i == 41 ? 104 : i == 42 ? 58 : i == 43 ? 32 : i == 44 ? 112 :
  i == 45 ? 114 : i == 46 ? 111 : i == 47 ? 118 : i == 48 ? 105 : i == 49 ? 100 :
  i == 50 ? 101 : i == 51 ? 114 : i == 52 ? 32 : i == 53 ? 100 : i == 54 ? 101 :
  i == 55 ? 115 : i == 56 ? 99 : i == 57 ? 114 : i == 58 ? 105 : i == 59 ? 112 :
  i == 60 ? 116 : i == 61 ? 111 : i == 62 ? 114 : i == 63 ? 115 : i == 64 ? 44 :
  i == 65 ? 32 : i == 66 ? 112 : i == 67 ? 114 : i == 68 ? 111 : i == 69 ? 106 :
  i == 70 ? 101 : i == 71 ? 99 : i == 72 ? 116 : i == 73 ? 32 : i == 74 ? 109 :
  i == 75 ? 97 : i == 76 ? 110 : i == 77 ? 105 : i == 78 ? 102 : i == 79 ? 101 :
  i == 80 ? 115 : i == 81 ? 116 : i == 82 ? 115 : i == 83 ? 32 : i == 84 ? 97 :
  i == 85 ? 110 : i == 86 ? 100 : i == 87 ? 32 : i == 88 ? 111 : i == 89 ? 98 :
  i == 90 ? 115 : i == 91 ? 101 : i == 92 ? 114 : i == 93 ? 118 : i == 94 ? 101 :
  i == 95 ? 100 : i == 96 ? 32 : i == 97 ? 99 : i == 98 ? 111 : i == 99 ? 100 :
  i == 100 ? 101 : i == 101 ? 46 : i == 102 ? 32 : i == 103 ? 45 : i == 104 ? 45 :
  i == 105 ? 62 : 10;

fn doc_put_banner_step(s:ints, i:int) -> ints =
  doc_ch(s, doc_banner_char(i));

fn doc_put_banner(s:ints) -> ints =
  iterate(doc_put_banner_step, 106, s);

fn doc_banner_step(acc:int, i:int, s:ints) -> int =
  acc == 0 ? 0 : (doc_b(s, i) == doc_banner_char(i) ? 1 : 0);

fn doc_is_generated(s:ints, la:int) -> int =
  la < 107 ? 0 : iterate(doc_banner_step, 107, 1, s);

// starts_with(A[0..la], B[0..lb])
fn doc_sw_step(acc:int, i:int, s:ints) -> int =
  acc == 0 ? 0 : (doc_b(s, i) == doc_b(s, 1024 + i) ? 1 : 0);

fn doc_starts_with_ab(s:ints, la:int, lb:int) -> int =
  la < lb ? 0 : (lb == 0 ? 1 : iterate(doc_sw_step, lb, 1, s));

// Trim trailing ' ', '\t', '\r', '\n' from output buffer and add single '\n'
fn doc_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn doc_trim_step(ol:int, i:int, s:ints) -> int =
  ol <= 0 ? 0 : (doc_is_ws(doc_b(s, doc_out() + ol - 1)) == 1 ? ol - 1 : ol);

fn doc_trim_end_add_nl(s:ints) -> ints =
  let ol0 = ints_get(s, 3980, 0) in
  let ol1 = ol0 > 0 ? iterate(doc_trim_step, ol0, ol0, s) : 0 in
  let s1 = ints_set(s, 3980, ol1) in
  doc_ch(s1, 10);

fn doc_trim_op(s:ints, la:int) -> ints =
  let s0 = doc_ob_reset(s) in
  let s1 = doc_put_raw(s0, 0, la) in
  let s2 = doc_trim_end_add_nl(s1) in
  let ol = ints_get(s2, 3980, 0) in
  let ovf = ints_get(s2, 3982, 0) in
  ovf != 0 ? doc_fail(s2, 4) : doc_set_hdr(s2, 1, 0, ol, ol, 0);

// Slugify ASCII slice [base, base+len)
fn doc_slug_step(s:ints, i:int, base:int) -> ints =
  let c = doc_b(s, base + i) in
  (c >= 65 && c <= 90) ? doc_ch(s, c + 32) :
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45) ? doc_ch(s, c) :
  c == 32 ? doc_ch(s, 45) : s;

fn doc_slug_op(s:ints, la:int) -> ints =
  let s0 = doc_ob_reset(s) in
  let s1 = la > 0 ? iterate(doc_slug_step, la, s0, 0) : s0 in
  let ol = ints_get(s1, 3980, 0) in
  let ovf = ints_get(s1, 3982, 0) in
  ovf != 0 ? doc_fail(s1, 4) : doc_set_hdr(s1, 1, 0, ol, ol, 0);

// op 3: "## <esc(A)>\n\n<esc(B)>\n"
fn doc_emit_md_section(s:ints, la:int, lb:int) -> ints =
  let s0 = doc_c3(doc_ob_reset(s), 35, 35, 32) in
  let s1 = doc_put_esc(s0, 0, la) in
  let s2 = doc_c2(s1, 10, 10) in
  let s3 = doc_put_esc(s2, 1024, lb) in
  let s4 = doc_ch(s3, 10) in
  let ol = ints_get(s4, 3980, 0) in
  let ovf = ints_get(s4, 3982, 0) in
  ovf != 0 ? doc_fail(s4, 4) : doc_set_hdr(s4, 1, 0, ol, ol, 0);

// op 4: TOC from newline-separated titles in A: "- [<esc(line)>](#<slug(line)>)\n"
fn doc_toc_line(s:ints, st:int, ln:int) -> ints =
  ln <= 0 ? s :
  let s0 = doc_c3(s, 45, 32, 91) in
  let s1 = doc_put_esc(s0, st, ln) in
  let s2 = doc_c3(s1, 93, 40, 35) in
  let s3 = iterate(doc_slug_step, ln, s2, st) in
  doc_c2(s3, 41, 10);

fn doc_toc_step(s:ints, i:int, la:int) -> ints =
  let c = i < la ? doc_b(s, i) : 10 in
  c != 10 ? s :
  let st = ints_get(s, 3981, 0) in
  let s1 = doc_toc_line(s, st, i - st) in
  ints_set(s1, 3981, i + 1);

fn doc_emit_toc(s:ints, la:int) -> ints =
  let s0 = ints_set(doc_ob_reset(s), 3981, 0) in
  let s1 = iterate(doc_toc_step, la + 1, s0, la) in
  let ol = ints_get(s1, 3980, 0) in
  let ovf = ints_get(s1, 3982, 0) in
  ovf != 0 ? doc_fail(s1, 4) : doc_set_hdr(s1, 1, 0, ol, ol, 0);

// op 5: "<section id=\"<slug(A)>\"><h2><esc(A)></h2><p><esc(B)></p></section>\n"
fn doc_emit_html_section(s:ints, la:int, lb:int) -> ints =
  let s0 = doc_c6(doc_ob_reset(s), 60, 115, 101, 99, 116, 105) in
  let s1 = doc_c6(s0, 111, 110, 32, 105, 100, 61) in
  let s2 = doc_ch(s1, 34) in
  let s3 = la > 0 ? iterate(doc_slug_step, la, s2, 0) : s2 in
  let s4 = doc_c6(s3, 34, 62, 60, 104, 50, 62) in
  let s5 = doc_put_esc(s4, 0, la) in
  let s6 = doc_c4(doc_c4(s5, 60, 47, 104, 50), 62, 60, 112, 62) in
  let s7 = doc_put_esc(s6, 1024, lb) in
  let s8 = doc_c6(doc_c4(s7, 60, 47, 112, 62), 60, 47, 115, 101, 99, 116) in
  let s9 = doc_c5(s8, 105, 111, 110, 62, 10) in
  let ol = ints_get(s9, 3980, 0) in
  let ovf = ints_get(s9, 3982, 0) in
  ovf != 0 ? doc_fail(s9, 4) : doc_set_hdr(s9, 1, 0, ol, ol, 0);

// === TSV splitter matching split_tsv(line, len, parts, plens, max_parts=12) ===
// Stores starts at s[1536..1547], lengths at s[1552..1563], count at s[3983] (-1 on overflow)
fn doc_tsv_split_step(s:ints, i:int, base:int, ln:int) -> ints =
  let np = ints_get(s, 3983, 0) in
  np < 0 ? s :
  let c = i < ln ? doc_b(s, base + i) : 9 in
  c != 9 ? s :
  np >= 12 ? ints_set(s, 3983, -1) :
  let fst = ints_get(s, 3990, 0) in
  let s1 = ints_set(s, 1536 + np, base + fst) in
  let s2 = ints_set(s1, 1552 + np, i - fst) in
  let s3 = ints_set(s2, 3983, np + 1) in
  ints_set(s3, 3990, i + 1);

fn doc_split_tsv(s:ints, base:int, ln:int) -> ints =
  let s0 = ints_set(ints_set(s, 3983, 0), 3990, 0) in
  iterate(doc_tsv_split_step, ln + 1, s0, base, ln);

fn doc_p_start(s:ints, idx:int) -> int = ints_get(s, 1536 + idx, 0);
fn doc_p_len(s:ints, idx:int) -> int = ints_get(s, 1552 + idx, 0);

// Put escaped TSV field idx
fn doc_put_field_esc(s:ints, idx:int) -> ints =
  doc_put_esc(s, doc_p_start(s, idx), doc_p_len(s, idx));

// Put raw TSV field idx
fn doc_put_field_raw(s:ints, idx:int) -> ints =
  doc_put_raw(s, doc_p_start(s, idx), doc_p_len(s, idx));

// Markdown table helpers
fn doc_tbl_cell_step(s:ints, i:int) -> ints =
  let s0 = i > 0 ? doc_c3(s, 32, 124, 32) : s in
  doc_put_field_esc(s0, i);

fn doc_tbl_sep_step(s:ints, i:int) -> ints =
  let s0 = i > 0 ? doc_c3(s, 32, 124, 32) : s in
  doc_c3(s0, 45, 45, 45);

fn doc_tbl_hdr_fields(s:ints, ncols:int) -> ints =
  let s0 = doc_c2(s, 124, 32) in
  let s1 = iterate(doc_tbl_cell_step, ncols, s0) in
  let s2 = doc_c5(s1, 32, 124, 10, 124, 32) in
  let s3 = iterate(doc_tbl_sep_step, ncols, s2) in
  doc_c3(s3, 32, 124, 10);

fn doc_tbl_row_fields(s:ints, ncols:int) -> ints =
  let s0 = doc_c2(s, 124, 32) in
  let s1 = iterate(doc_tbl_cell_step, ncols, s0) in
  doc_c3(s1, 32, 124, 10);

fn doc_tbl_row_from(s:ints, start_idx:int, ncols:int) -> ints =
  let s0 = doc_c2(s, 124, 32) in
  let s1 = doc_put_field_esc(s0, start_idx) in
  let s2 = ncols > 1 ? doc_put_field_esc(doc_c3(s1, 32, 124, 32), start_idx + 1) : s1 in
  let s3 = ncols > 2 ? doc_put_field_esc(doc_c3(s2, 32, 124, 32), start_idx + 2) : s2 in
  let s4 = ncols > 3 ? doc_put_field_esc(doc_c3(s3, 32, 124, 32), start_idx + 3) : s3 in
  let s5 = ncols > 4 ? doc_put_field_esc(doc_c3(s4, 32, 124, 32), start_idx + 4) : s4 in
  doc_c3(s5, 32, 124, 10);

// op 10: tbl-hdr from TSV line in A
fn doc_tbl_hdr_op(s:ints, la:int) -> ints =
  let s0 = doc_split_tsv(doc_ob_reset(s), 0, la) in
  let np = ints_get(s0, 3983, 0) in
  np <= 0 ? doc_fail(s0, 3) :
  let s1 = doc_tbl_hdr_fields(s0, np) in
  let ol = ints_get(s1, 3980, 0) in
  let ovf = ints_get(s1, 3982, 0) in
  ovf != 0 ? doc_fail(s1, 4) : doc_set_hdr(s1, 1, 0, ol, np, 0);

// op 11: tbl-row from TSV line in A
fn doc_tbl_row_op(s:ints, la:int) -> ints =
  let s0 = doc_split_tsv(doc_ob_reset(s), 0, la) in
  let np = ints_get(s0, 3983, 0) in
  np <= 0 ? doc_fail(s0, 3) :
  let s1 = doc_tbl_row_fields(s0, np) in
  let ol = ints_get(s1, 3980, 0) in
  let ovf = ints_get(s1, 3982, 0) in
  ovf != 0 ? doc_fail(s1, 4) : doc_set_hdr(s1, 1, 0, ol, np, 0);

// op 12: split-tsv-count on A
fn doc_split_count_op(s:ints, la:int) -> ints =
  let s0 = doc_split_tsv(s, 0, la) in
  let np = ints_get(s0, 3983, 0) in
  np < 0 ? doc_fail(s0, 3) : doc_set_hdr(s0, 1, 0, 0, np, 0);

// === Common short literal emitters ===
fn doc_put_bar(s:ints) -> ints = doc_c3(s, 32, 124, 32);
fn doc_put_sep3(s:ints) -> ints =
  let s0 = doc_c6(s, 124, 32, 45, 45, 45, 32) in
  let s1 = doc_c6(s0, 124, 32, 45, 45, 45, 32) in
  doc_c6(s1, 124, 32, 45, 45, 45, 32);

fn doc_put_sep2_line(s:ints) -> ints =
  let s0 = doc_c6(s, 124, 32, 45, 45, 45, 32) in
  let s1 = doc_c6(s0, 124, 32, 45, 45, 45, 32) in
  doc_c2(s1, 124, 10);

fn doc_put_sep3_line(s:ints) -> ints =
  doc_c2(doc_put_sep3(s), 124, 10);

fn doc_put_sep4_line(s:ints) -> ints =
  doc_c6(doc_put_sep3(s), 124, 32, 45, 45, 45, 32);

fn doc_put_sep4_nl(s:ints) -> ints =
  doc_c2(doc_put_sep4_line(s), 124, 10);

fn doc_put_sep5_nl(s:ints) -> ints =
  doc_c6(doc_c2(doc_put_sep4_line(s), 124, 32), 45, 45, 45, 32, 124, 10);

fn doc_put_prov_hdr(s:ints) -> ints =
  // "| Capability | Status | Meaning |\n| --- | --- | --- |\n"
  let s0 = doc_c6(doc_c6(s, 124, 32, 67, 97, 112, 97), 98, 105, 108, 105, 116, 121) in
  let s1 = doc_c6(doc_c3(s0, 32, 124, 32), 83, 116, 97, 116, 117, 115) in
  let s2 = doc_c6(doc_c3(s1, 32, 124, 32), 77, 101, 97, 110, 105, 110) in
  doc_put_sep3_line(doc_c4(s2, 103, 32, 124, 10));

fn doc_put_prop_val_hdr(s:ints) -> ints =
  // "| Property | Value |\n| --- | --- |\n"
  let s0 = doc_c6(doc_c4(s, 124, 32, 80, 114), 111, 112, 101, 114, 116, 121) in
  let s1 = doc_c6(doc_c3(s0, 32, 124, 32), 86, 97, 108, 117, 101, 32) in
  doc_put_sep2_line(doc_c2(s1, 124, 10));

fn doc_put_mid_dot_adapter(s:ints) -> ints =
  // " \xc2\xb7 Adapter contract version: "
  let s0 = doc_c6(s, 32, 194, 183, 32, 65, 100) in
  let s1 = doc_c6(s0, 97, 112, 116, 101, 114, 32) in
  let s2 = doc_c6(s1, 99, 111, 110, 116, 114, 97) in
  let s3 = doc_c6(s2, 99, 116, 32, 118, 101, 114) in
  doc_c6(s3, 115, 105, 111, 110, 58, 32);

fn doc_put_mid_dot_tool(s:ints) -> ints =
  // " \xc2\xb7 Tool: "
  let s0 = doc_c6(s, 32, 194, 183, 32, 84, 111) in
  doc_c4(s0, 111, 108, 58, 32);

// === op 7: render-provider-tsv ===
// "# Analysis providers\n\nThis reference is generated from registered provider descriptors. A capability describes the implemented analysis, not a proof of completeness.\n"
fn doc_prov_intro_char(i:int) -> int =
  i == 0 ? 10 : i == 1 ? 35 : i == 2 ? 32 : i == 3 ? 65 : i == 4 ? 110 :
  i == 5 ? 97 : i == 6 ? 108 : i == 7 ? 121 : i == 8 ? 115 : i == 9 ? 105 :
  i == 10 ? 115 : i == 11 ? 32 : i == 12 ? 112 : i == 13 ? 114 : i == 14 ? 111 :
  i == 15 ? 118 : i == 16 ? 105 : i == 17 ? 100 : i == 18 ? 101 : i == 19 ? 114 :
  i == 20 ? 115 : i == 21 ? 10 : i == 22 ? 10 : i == 23 ? 84 : i == 24 ? 104 :
  i == 25 ? 105 : i == 26 ? 115 : i == 27 ? 32 : i == 28 ? 114 : i == 29 ? 101 :
  i == 30 ? 102 : i == 31 ? 101 : i == 32 ? 114 : i == 33 ? 101 : i == 34 ? 110 :
  i == 35 ? 99 : i == 36 ? 101 : i == 37 ? 32 : i == 38 ? 105 : i == 39 ? 115 :
  i == 40 ? 32 : i == 41 ? 103 : i == 42 ? 101 : i == 43 ? 110 : i == 44 ? 101 :
  i == 45 ? 114 : i == 46 ? 97 : i == 47 ? 116 : i == 48 ? 101 : i == 49 ? 100 :
  i == 50 ? 32 : i == 51 ? 102 : i == 52 ? 114 : i == 53 ? 111 : i == 54 ? 109 :
  i == 55 ? 32 : i == 56 ? 114 : i == 57 ? 101 : i == 58 ? 103 : i == 59 ? 105 :
  i == 60 ? 115 : i == 61 ? 116 : i == 62 ? 101 : i == 63 ? 114 : i == 64 ? 101 :
  i == 65 ? 100 : i == 66 ? 32 : i == 67 ? 112 : i == 68 ? 114 : i == 69 ? 111 :
  i == 70 ? 118 : i == 71 ? 105 : i == 72 ? 100 : i == 73 ? 101 : i == 74 ? 114 :
  i == 75 ? 32 : i == 76 ? 100 : i == 77 ? 101 : i == 78 ? 115 : i == 79 ? 99 :
  i == 80 ? 114 : i == 81 ? 105 : i == 82 ? 112 : i == 83 ? 116 : i == 84 ? 111 :
  i == 85 ? 114 : i == 86 ? 115 : i == 87 ? 46 : i == 88 ? 32 : i == 89 ? 65 :
  i == 90 ? 32 : i == 91 ? 99 : i == 92 ? 97 : i == 93 ? 112 : i == 94 ? 97 :
  i == 95 ? 98 : i == 96 ? 105 : i == 97 ? 108 : i == 98 ? 105 : i == 99 ? 116 :
  i == 100 ? 121 : i == 101 ? 32 : i == 102 ? 100 : i == 103 ? 101 : i == 104 ? 115 :
  i == 105 ? 99 : i == 106 ? 114 : i == 107 ? 105 : i == 108 ? 98 : i == 109 ? 101 :
  i == 110 ? 115 : i == 111 ? 32 : i == 112 ? 116 : i == 113 ? 104 : i == 114 ? 101 :
  i == 115 ? 32 : i == 116 ? 105 : i == 117 ? 109 : i == 118 ? 112 : i == 119 ? 108 :
  i == 120 ? 101 : i == 121 ? 109 : i == 122 ? 101 : i == 123 ? 110 : i == 124 ? 116 :
  i == 125 ? 101 : i == 126 ? 100 : i == 127 ? 32 : i == 128 ? 97 : i == 129 ? 110 :
  i == 130 ? 97 : i == 131 ? 108 : i == 132 ? 121 : i == 133 ? 115 : i == 134 ? 105 :
  i == 135 ? 115 : i == 136 ? 44 : i == 137 ? 32 : i == 138 ? 110 : i == 139 ? 111 :
  i == 140 ? 116 : i == 141 ? 32 : i == 142 ? 97 : i == 143 ? 32 : i == 144 ? 112 :
  i == 145 ? 114 : i == 146 ? 111 : i == 147 ? 111 : i == 148 ? 102 : i == 149 ? 32 :
  i == 150 ? 111 : i == 151 ? 102 : i == 152 ? 32 : i == 153 ? 99 : i == 154 ? 111 :
  i == 155 ? 109 : i == 156 ? 112 : i == 157 ? 108 : i == 158 ? 101 : i == 159 ? 116 :
  i == 160 ? 101 : i == 161 ? 110 : i == 162 ? 101 : i == 163 ? 115 : i == 164 ? 115 :
  i == 165 ? 46 : 10;

fn doc_prov_intro_step(s:ints, i:int) -> ints =
  doc_ch(s, doc_prov_intro_char(i));

fn doc_prov_emit_p(s:ints) -> ints =
  let in_prov = ints_get(s, 3985, 0) in
  let s0 = in_prov != 0 ? doc_ch(s, 10) : s in
  let s1 = doc_c4(s0, 10, 35, 35, 32) in
  let s2 = doc_put_field_esc(s1, 2) in
  let s3 = doc_c2(s2, 10, 10) in
  let s4 = doc_c6(doc_c4(s3, 80, 114, 111, 118), 105, 100, 101, 114, 58, 32) in
  let s5 = doc_put_field_esc(s4, 1) in
  let s6 = doc_put_mid_dot_adapter(s5) in
  let s7 = doc_put_field_esc(s6, 3) in
  let s8 = doc_put_mid_dot_tool(s7) in
  let s9 = doc_put_field_esc(s8, 4) in
  let s10 = doc_put_prov_hdr(doc_c2(s9, 10, 10)) in
  ints_set(ints_set(s10, 3985, 1), 3986, 1);

fn doc_prov_emit_c(s:ints) -> ints =
  doc_tbl_row_from(s, 1, 3);

fn doc_prov_emit_l(s:ints) -> ints =
  let in_caps = ints_get(s, 3986, 0) in
  let s0 = in_caps != 0 ? ints_set(doc_ch(s, 10), 3986, 0) : s in
  let s1 = doc_put_field_esc(doc_c2(s0, 45, 32), 1) in
  doc_ch(s1, 10);

fn doc_prov_line(s:ints, st:int, llen0:int) -> ints =
  let llen = (llen0 > 0 && doc_b(s, st + llen0 - 1) == 13) ? llen0 - 1 : llen0 in
  llen == 0 ? s :
  let sp = doc_split_tsv(s, st, llen) in
  let np = ints_get(sp, 3983, 0) in
  (np < 2 || doc_p_len(sp, 0) != 1) ? ints_set(sp, 3984, 1) :
  let kind = doc_b(sp, doc_p_start(sp, 0)) in
  let in_prov = ints_get(sp, 3985, 0) in
  kind == 80 ? (np != 5 ? ints_set(sp, 3984, 1) : doc_prov_emit_p(sp)) :
  kind == 67 ? ((in_prov == 0 || np != 4) ? ints_set(sp, 3984, 1) : doc_prov_emit_c(sp)) :
  kind == 76 ? ((in_prov == 0 || np != 2) ? ints_set(sp, 3984, 1) : doc_prov_emit_l(sp)) :
  ints_set(sp, 3984, 1);

fn doc_prov_step(s:ints, i:int, la:int) -> ints =
  ints_get(s, 3984, 0) != 0 ? s :
  let c = i < la ? doc_b(s, i) : 10 in
  c != 10 ? s :
  let st = ints_get(s, 3981, 0) in
  let s1 = i > st ? doc_prov_line(s, st, i - st) : s in
  ints_set(s1, 3981, i + 1);

fn doc_render_provider_tsv(s:ints, la:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(doc_ob_reset(s), 3981, 0), 3984, 0), 3985, 0), 3986, 0) in
  let s1 = doc_put_banner(s0) in
  let s2 = iterate(doc_prov_intro_step, 167, s1) in
  let s3 = iterate(doc_prov_step, la + 1, s2, la) in
  ints_get(s3, 3984, 0) != 0 ? doc_fail(s3, 3) :
  let s4 = doc_trim_end_add_nl(s3) in
  let ol = ints_get(s4, 3980, 0) in
  let ovf = ints_get(s4, 3982, 0) in
  ovf != 0 ? doc_fail(s4, 4) : doc_set_hdr(s4, 1, 0, ol, ol, 0);

// === op 8: render-index-tsv ===
// "\n# Generated technical reference\n\nThis section is generated from implementation and manifests. Regenerate with npm run docs.\n\n## Registered providers\n\nSee [provider capabilities](providers.md) for current support and known analysis gaps.\n\n"
fn doc_idx_intro_char(i:int) -> int =
  i == 0 ? 10 : i == 1 ? 35 : i == 2 ? 32 : i == 3 ? 71 : i == 4 ? 101 :
  i == 5 ? 110 : i == 6 ? 101 : i == 7 ? 114 : i == 8 ? 97 : i == 9 ? 116 :
  i == 10 ? 101 : i == 11 ? 100 : i == 12 ? 32 : i == 13 ? 116 : i == 14 ? 101 :
  i == 15 ? 99 : i == 16 ? 104 : i == 17 ? 110 : i == 18 ? 105 : i == 19 ? 99 :
  i == 20 ? 97 : i == 21 ? 108 : i == 22 ? 32 : i == 23 ? 114 : i == 24 ? 101 :
  i == 25 ? 102 : i == 26 ? 101 : i == 27 ? 114 : i == 28 ? 101 : i == 29 ? 110 :
  i == 30 ? 99 : i == 31 ? 101 : i == 32 ? 10 : i == 33 ? 10 : i == 34 ? 84 :
  i == 35 ? 104 : i == 36 ? 105 : i == 37 ? 115 : i == 38 ? 32 : i == 39 ? 115 :
  i == 40 ? 101 : i == 41 ? 99 : i == 42 ? 116 : i == 43 ? 105 : i == 44 ? 111 :
  i == 45 ? 110 : i == 46 ? 32 : i == 47 ? 105 : i == 48 ? 115 : i == 49 ? 32 :
  i == 50 ? 103 : i == 51 ? 101 : i == 52 ? 110 : i == 53 ? 101 : i == 54 ? 114 :
  i == 55 ? 97 : i == 56 ? 116 : i == 57 ? 101 : i == 58 ? 100 : i == 59 ? 32 :
  i == 60 ? 102 : i == 61 ? 114 : i == 62 ? 111 : i == 63 ? 109 : i == 64 ? 32 :
  i == 65 ? 105 : i == 66 ? 109 : i == 67 ? 112 : i == 68 ? 108 : i == 69 ? 101 :
  i == 70 ? 109 : i == 71 ? 101 : i == 72 ? 110 : i == 73 ? 116 : i == 74 ? 97 :
  i == 75 ? 116 : i == 76 ? 105 : i == 77 ? 111 : i == 78 ? 110 : i == 79 ? 32 :
  i == 80 ? 97 : i == 81 ? 110 : i == 82 ? 100 : i == 83 ? 32 : i == 84 ? 109 :
  i == 85 ? 97 : i == 86 ? 110 : i == 87 ? 105 : i == 88 ? 102 : i == 89 ? 101 :
  i == 90 ? 115 : i == 91 ? 116 : i == 92 ? 115 : i == 93 ? 46 : i == 94 ? 32 :
  i == 95 ? 82 : i == 96 ? 101 : i == 97 ? 103 : i == 98 ? 101 : i == 99 ? 110 :
  i == 100 ? 101 : i == 101 ? 114 : i == 102 ? 97 : i == 103 ? 116 : i == 104 ? 101 :
  i == 105 ? 32 : i == 106 ? 119 : i == 107 ? 105 : i == 108 ? 116 : i == 109 ? 104 :
  i == 110 ? 32 : i == 111 ? 110 : i == 112 ? 112 : i == 113 ? 109 : i == 114 ? 32 :
  i == 115 ? 114 : i == 116 ? 117 : i == 117 ? 110 : i == 118 ? 32 : i == 119 ? 100 :
  i == 120 ? 111 : i == 121 ? 99 : i == 122 ? 115 : i == 123 ? 46 : i == 124 ? 10 :
  i == 125 ? 10 : i == 126 ? 35 : i == 127 ? 35 : i == 128 ? 32 : i == 129 ? 82 :
  i == 130 ? 101 : i == 131 ? 103 : i == 132 ? 105 : i == 133 ? 115 : i == 134 ? 116 :
  i == 135 ? 101 : i == 136 ? 114 : i == 137 ? 101 : i == 138 ? 100 : i == 139 ? 32 :
  i == 140 ? 112 : i == 141 ? 114 : i == 142 ? 111 : i == 143 ? 118 : i == 144 ? 105 :
  i == 145 ? 100 : i == 146 ? 101 : i == 147 ? 114 : i == 148 ? 115 : i == 149 ? 10 :
  i == 150 ? 10 : i == 151 ? 83 : i == 152 ? 101 : i == 153 ? 101 : i == 154 ? 32 :
  i == 155 ? 91 : i == 156 ? 112 : i == 157 ? 114 : i == 158 ? 111 : i == 159 ? 118 :
  i == 160 ? 105 : i == 161 ? 100 : i == 162 ? 101 : i == 163 ? 114 : i == 164 ? 32 :
  i == 165 ? 99 : i == 166 ? 97 : i == 167 ? 112 : i == 168 ? 97 : i == 169 ? 98 :
  i == 170 ? 105 : i == 171 ? 108 : i == 172 ? 105 : i == 173 ? 116 : i == 174 ? 105 :
  i == 175 ? 101 : i == 176 ? 115 : i == 177 ? 93 : i == 178 ? 40 : i == 179 ? 112 :
  i == 180 ? 114 : i == 181 ? 111 : i == 182 ? 118 : i == 183 ? 105 : i == 184 ? 100 :
  i == 185 ? 101 : i == 186 ? 114 : i == 187 ? 115 : i == 188 ? 46 : i == 189 ? 109 :
  i == 190 ? 100 : i == 191 ? 41 : i == 192 ? 32 : i == 193 ? 102 : i == 194 ? 111 :
  i == 195 ? 114 : i == 196 ? 32 : i == 197 ? 99 : i == 198 ? 117 : i == 199 ? 114 :
  i == 200 ? 114 : i == 201 ? 101 : i == 202 ? 110 : i == 203 ? 116 : i == 204 ? 32 :
  i == 205 ? 115 : i == 206 ? 117 : i == 207 ? 112 : i == 208 ? 112 : i == 209 ? 111 :
  i == 210 ? 114 : i == 211 ? 116 : i == 212 ? 32 : i == 213 ? 97 : i == 214 ? 110 :
  i == 215 ? 100 : i == 216 ? 32 : i == 217 ? 107 : i == 218 ? 110 : i == 219 ? 111 :
  i == 220 ? 119 : i == 221 ? 110 : i == 222 ? 32 : i == 223 ? 97 : i == 224 ? 110 :
  i == 225 ? 97 : i == 226 ? 108 : i == 227 ? 121 : i == 228 ? 115 : i == 229 ? 105 :
  i == 230 ? 115 : i == 231 ? 32 : i == 232 ? 103 : i == 233 ? 97 : i == 234 ? 112 :
  i == 235 ? 115 : i == 236 ? 46 : i == 237 ? 10 : 10;

fn doc_idx_intro_step(s:ints, i:int) -> ints =
  doc_ch(s, doc_idx_intro_char(i));

fn doc_put_examples_hdr_fixed(s:ints) -> ints =
  let s0 = doc_c6(s, 10, 35, 35, 32, 83, 111) in
  let s1 = doc_c6(s0, 117, 114, 99, 101, 45, 100) in
  let s2 = doc_c6(s1, 101, 114, 105, 118, 101, 100) in
  let s3 = doc_c6(s2, 32, 101, 120, 97, 109, 112) in
  doc_c4(s3, 108, 101, 115, 10);

fn doc_idx_emit_p(s:ints) -> ints =
  let s0 = doc_put_field_esc(doc_c2(s, 45, 32), 2) in
  let s1 = doc_put_field_esc(doc_c2(s0, 32, 40), 1) in
  doc_c2(s1, 41, 10);

fn doc_idx_emit_e(s:ints) -> ints =
  let saw_e = ints_get(s, 3985, 0) in
  let s0 = saw_e == 0 ? ints_set(doc_ch(doc_put_examples_hdr_fixed(s), 10), 3985, 1) : s in
  let s1 = doc_put_field_esc(doc_c3(s0, 45, 32, 91), 1) in
  let s2 = doc_put_field_raw(doc_c2(s1, 93, 40), 2) in
  doc_c2(s2, 41, 10);

fn doc_idx_line(s:ints, st:int, llen0:int) -> ints =
  let llen = (llen0 > 0 && doc_b(s, st + llen0 - 1) == 13) ? llen0 - 1 : llen0 in
  llen == 0 ? s :
  let sp = doc_split_tsv(s, st, llen) in
  let np = ints_get(sp, 3983, 0) in
  (np != 3 || doc_p_len(sp, 0) != 1) ? ints_set(sp, 3984, 1) :
  let kind = doc_b(sp, doc_p_start(sp, 0)) in
  kind == 80 ? doc_idx_emit_p(sp) :
  kind == 69 ? doc_idx_emit_e(sp) :
  ints_set(sp, 3984, 1);

fn doc_idx_step(s:ints, i:int, la:int) -> ints =
  ints_get(s, 3984, 0) != 0 ? s :
  let c = i < la ? doc_b(s, i) : 10 in
  c != 10 ? s :
  let st = ints_get(s, 3981, 0) in
  let s1 = i > st ? doc_idx_line(s, st, i - st) : s in
  ints_set(s1, 3981, i + 1);

fn doc_render_index_tsv(s:ints, la:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(doc_ob_reset(s), 3981, 0), 3984, 0), 3985, 0) in
  let s1 = doc_put_banner(s0) in
  let s2 = iterate(doc_idx_intro_step, 239, s1) in
  let s3 = iterate(doc_idx_step, la + 1, s2, la) in
  ints_get(s3, 3984, 0) != 0 ? doc_fail(s3, 3) :
  let s4 = ints_get(s3, 3985, 0) == 0 ? doc_put_examples_hdr_fixed(s3) : s3 in
  let s5 = doc_trim_end_add_nl(s4) in
  let ol = ints_get(s5, 3980, 0) in
  let ovf = ints_get(s5, 3982, 0) in
  ovf != 0 ? doc_fail(s5, 4) : doc_set_hdr(s5, 1, 0, ol, ol, 0);

// === op 9: render-graph-tsv ===
fn doc_g_put_intro(s:ints) -> ints =
  // "Generated from actual source via "
  let s0 = doc_c6(s, 71, 101, 110, 101, 114, 97) in
  let s1 = doc_c6(s0, 116, 101, 100, 32, 102, 114) in
  let s2 = doc_c6(s1, 111, 109, 32, 97, 99, 116) in
  let s3 = doc_c6(s2, 117, 97, 108, 32, 115, 111) in
  let s4 = doc_c6(s3, 117, 114, 99, 101, 32, 118) in
  doc_c3(s4, 105, 97, 32);

fn doc_g_put_intro_end(s:ints) -> ints =
  // ". This is an observation, not a correctness proof.\n\n"
  let s0 = doc_c6(s, 46, 32, 84, 104, 105, 115) in
  let s1 = doc_c6(s0, 32, 105, 115, 32, 97, 110) in
  let s2 = doc_c6(s1, 32, 111, 98, 115, 101, 114) in
  let s3 = doc_c6(s2, 118, 97, 116, 105, 111, 110) in
  let s4 = doc_c6(s3, 44, 32, 110, 111, 116, 32) in
  let s5 = doc_c6(s4, 97, 32, 99, 111, 114, 114) in
  let s6 = doc_c6(s5, 101, 99, 116, 110, 101, 115) in
  let s7 = doc_c6(s6, 115, 32, 112, 114, 111, 111) in
  doc_c4(s7, 102, 46, 10, 10);

fn doc_g_kv_start(s:ints) -> ints = doc_c2(s, 124, 32);
fn doc_g_kv_end(s:ints, idx:int) -> ints =
  doc_c3(doc_put_field_esc(doc_put_bar(s), idx), 32, 124, 10);

fn doc_g_put_no_rec(s:ints) -> ints =
  // "no recorded boundary"
  let s0 = doc_c6(s, 110, 111, 32, 114, 101, 99) in
  let s1 = doc_c6(s0, 111, 114, 100, 101, 100, 32) in
  let s2 = doc_c6(s1, 98, 111, 117, 110, 100, 97) in
  doc_c2(s2, 114, 121);

fn doc_g_sec_nodes(s:ints) -> ints =
  // "\n## Nodes\n\n| Category | Native kind | Name | Source | Type |\n| --- | --- | --- | --- | --- |\n"
  let s0 = doc_c6(doc_c6(s, 10, 35, 35, 32, 78, 111), 100, 101, 115, 10, 10, 124) in
  let s1 = doc_c6(doc_c4(s0, 32, 67, 97, 116), 101, 103, 111, 114, 121, 32) in
  let s2 = doc_c6(doc_c6(s1, 124, 32, 78, 97, 116, 105), 118, 101, 32, 107, 105, 110) in
  let s3 = doc_c6(doc_c6(s2, 100, 32, 124, 32, 78, 97), 109, 101, 32, 124, 32, 83) in
  let s4 = doc_c6(doc_c6(s3, 111, 117, 114, 99, 101, 32), 124, 32, 84, 121, 112, 101) in
  doc_put_sep5_nl(doc_c3(s4, 32, 124, 10));

fn doc_g_sec_edges(s:ints) -> ints =
  // "\n## Dependency evidence\n\n| Dependent | Relationship | Dependency | Evidence kind | Source |\n| --- | --- | --- | --- | --- |\n"
  let s0 = doc_c6(doc_c6(s, 10, 35, 35, 32, 68, 101), 112, 101, 110, 100, 101, 110) in
  let s1 = doc_c6(doc_c6(s0, 99, 121, 32, 101, 118, 105), 100, 101, 110, 99, 101, 10) in
  let s2 = doc_c6(doc_c6(s1, 10, 124, 32, 68, 101, 112), 101, 110, 100, 101, 110, 116) in
  let s3 = doc_c6(doc_c6(s2, 32, 124, 32, 82, 101, 108), 97, 116, 105, 111, 110, 115) in
  let s4 = doc_c6(doc_c6(s3, 104, 105, 112, 32, 124, 32), 68, 101, 112, 101, 110, 100) in
  let s5 = doc_c6(doc_c6(s4, 101, 110, 99, 121, 32, 124), 32, 69, 118, 105, 100, 101) in
  let s6 = doc_c6(doc_c6(s5, 110, 99, 101, 32, 107, 105), 110, 100, 32, 124, 32, 83) in
  let s7 = doc_c6(s6, 111, 117, 114, 99, 101, 32) in
  doc_put_sep5_nl(doc_c2(s7, 124, 10));

fn doc_g_sec_owner4_tail(s:ints) -> ints =
  // "| Owner | Kind | Detail | Source |\n| --- | --- | --- | --- |\n"
  let s0 = doc_c6(doc_c6(s, 124, 32, 79, 119, 110, 101), 114, 32, 124, 32, 75, 105) in
  let s1 = doc_c6(doc_c6(s0, 110, 100, 32, 124, 32, 68), 101, 116, 97, 105, 108, 32) in
  let s2 = doc_c6(doc_c4(s1, 124, 32, 83, 111), 117, 114, 99, 101, 32, 124) in
  doc_put_sep4_nl(doc_ch(s2, 10));

fn doc_g_sec_effects(s:ints) -> ints =
  // "\n## Effects\n\n" + owner4
  let s0 = doc_c6(doc_c6(s, 10, 35, 35, 32, 69, 102), 102, 101, 99, 116, 115, 10) in
  doc_g_sec_owner4_tail(doc_ch(s0, 10));

fn doc_g_sec_uncertainty(s:ints) -> ints =
  // "\n## Uncertainty\n\n" + owner4
  let s0 = doc_c6(doc_c6(s, 10, 35, 35, 32, 85, 110), 99, 101, 114, 116, 97, 105) in
  let s1 = doc_c5(s0, 110, 116, 121, 10, 10) in
  doc_g_sec_owner4_tail(s1);

fn doc_g_sec_diags(s:ints) -> ints =
  // "\n## Diagnostics\n\n| Category | Code | Message |\n| --- | --- | --- |\n"
  let s0 = doc_c6(doc_c6(s, 10, 35, 35, 32, 68, 105), 97, 103, 110, 111, 115, 116) in
  let s1 = doc_c6(doc_c6(s0, 105, 99, 115, 10, 10, 124), 32, 67, 97, 116, 101, 103) in
  let s2 = doc_c6(doc_c6(s1, 111, 114, 121, 32, 124, 32), 67, 111, 100, 101, 32, 124) in
  let s3 = doc_c6(doc_c4(s2, 32, 77, 101, 115), 115, 97, 103, 101, 32, 124) in
  doc_put_sep3_line(doc_ch(s3, 10));

fn doc_g_emit_h(s:ints) -> ints =
  let s0 = doc_c3(s, 10, 35, 32) in
  let s1 = doc_put_field_esc(s0, 1) in
  let s2 = doc_g_put_intro(doc_c2(s1, 10, 10)) in
  let s3 = doc_g_put_intro_end(doc_put_field_esc(s2, 4)) in
  let s4 = doc_put_prop_val_hdr(s3) in
  // "Graph schema" (idx 2)
  let r0 = doc_g_kv_end(doc_c6(doc_c6(doc_g_kv_start(s4), 71, 114, 97, 112, 104, 32), 115, 99, 104, 101, 109, 97), 2) in
  // "Provider" (idx 3)
  let r1 = doc_g_kv_end(doc_c6(doc_c2(doc_g_kv_start(r0), 80, 114), 111, 118, 105, 100, 101, 114), 3) in
  // "Source files" (idx 5)
  let r2 = doc_g_kv_end(doc_c6(doc_c6(doc_g_kv_start(r1), 83, 111, 117, 114, 99, 101), 32, 102, 105, 108, 101, 115), 5) in
  // "Nodes" (idx 6)
  let r3 = doc_g_kv_end(doc_c5(doc_g_kv_start(r2), 78, 111, 100, 101, 115), 6) in
  // "Edges" (idx 7)
  let r4 = doc_g_kv_end(doc_c5(doc_g_kv_start(r3), 69, 100, 103, 101, 115), 7) in
  // "Effects" (idx 8)
  let r5 = doc_g_kv_end(doc_c6(doc_ch(doc_g_kv_start(r4), 69), 102, 102, 101, 99, 116, 115), 8) in
  // "Uncertainty observations" (idx 9)
  let r6a = doc_c6(doc_c6(doc_g_kv_start(r5), 85, 110, 99, 101, 114, 116), 97, 105, 110, 116, 121, 32) in
  let r6 = doc_g_kv_end(doc_c6(doc_c6(r6a, 111, 98, 115, 101, 114, 118), 97, 116, 105, 111, 110, 115), 9) in
  // "Compiler errors" (idx 10)
  let r7a = doc_c6(doc_c6(doc_g_kv_start(r6), 67, 111, 109, 112, 105, 108), 101, 114, 32, 101, 114, 114) in
  let r7 = doc_g_kv_end(doc_c3(r7a, 111, 114, 115), 10) in
  ints_set(ints_set(r7, 3985, 1), 3986, 1);

fn doc_g_put_reasons(s:ints) -> ints =
  doc_p_len(s, 5) == 0 ? doc_g_put_no_rec(s) : doc_put_field_esc(s, 5);

fn doc_g_save_comp(s:ints) -> ints =
  ints_set(ints_set(s, 3987, doc_p_start(s, 6)), 3988, doc_p_len(s, 6));

fn doc_g_emit_x(s:ints) -> ints =
  // "\n## Example impact\n\n" + Property/Value table
  let s0 = doc_c6(doc_c6(s, 10, 35, 35, 32, 69, 120), 97, 109, 112, 108, 101, 32) in
  let s1 = doc_c6(doc_c2(s0, 105, 109), 112, 97, 99, 116, 10, 10) in
  let s2 = doc_put_prop_val_hdr(s1) in
  // "Changed files" (idx 1)
  let r0a = doc_c6(doc_c6(doc_g_kv_start(s2), 67, 104, 97, 110, 103, 101), 100, 32, 102, 105, 108, 101) in
  let r0 = doc_g_kv_end(doc_ch(r0a, 115), 1) in
  // "Graph candidates" (idx 2)
  let r1a = doc_c6(doc_c6(doc_g_kv_start(r0), 71, 114, 97, 112, 104, 32), 99, 97, 110, 100, 105, 100) in
  let r1 = doc_g_kv_end(doc_c4(r1a, 97, 116, 101, 115), 2) in
  // "Verification scope" (idx 3)
  let r2a = doc_c6(doc_c6(doc_g_kv_start(r1), 86, 101, 114, 105, 102, 105), 99, 97, 116, 105, 111, 110) in
  let r2 = doc_g_kv_end(doc_c6(r2a, 32, 115, 99, 111, 112, 101), 3) in
  // "Verification files" (idx 4)
  let r3a = doc_c6(doc_c6(doc_g_kv_start(r2), 86, 101, 114, 105, 102, 105), 99, 97, 116, 105, 111, 110) in
  let r3 = doc_g_kv_end(doc_c6(r3a, 32, 102, 105, 108, 101, 115), 4) in
  // "Reasons" (idx 5 or "no recorded boundary")
  let r4a = doc_put_bar(doc_c6(doc_ch(doc_g_kv_start(r3), 82), 101, 97, 115, 111, 110, 115)) in
  let r4 = doc_c3(doc_g_put_reasons(r4a), 32, 124, 10) in
  let r5 = doc_g_save_comp(r4) in
  ints_set(ints_set(r5, 3989, 1), 3986, 7);

fn doc_g_emit_n(s:ints) -> ints =
  let sec = ints_get(s, 3986, 0) in
  let s0 = sec < 2 ? ints_set(doc_g_sec_nodes(s), 3986, 2) : s in
  doc_tbl_row_from(s0, 1, 5);

fn doc_g_emit_e(s:ints) -> ints =
  let sec = ints_get(s, 3986, 0) in
  let s0 = sec < 3 ? ints_set(doc_g_sec_edges(s), 3986, 3) : s in
  doc_tbl_row_from(s0, 1, 5);

fn doc_g_emit_f(s:ints) -> ints =
  let sec = ints_get(s, 3986, 0) in
  let s0 = sec < 4 ? ints_set(doc_g_sec_effects(s), 3986, 4) : s in
  doc_tbl_row_from(s0, 1, 4);

fn doc_g_emit_b(s:ints) -> ints =
  let sec = ints_get(s, 3986, 0) in
  let s0 = sec < 5 ? ints_set(doc_g_sec_uncertainty(s), 3986, 5) : s in
  doc_tbl_row_from(s0, 1, 4);

fn doc_g_emit_d(s:ints) -> ints =
  let sec = ints_get(s, 3986, 0) in
  let s0 = sec < 6 ? ints_set(doc_g_sec_diags(s), 3986, 6) : s in
  doc_tbl_row_from(s0, 1, 3);

fn doc_g_line(s:ints, st:int, llen0:int) -> ints =
  let llen = (llen0 > 0 && doc_b(s, st + llen0 - 1) == 13) ? llen0 - 1 : llen0 in
  llen == 0 ? s :
  let sp = doc_split_tsv(s, st, llen) in
  let np = ints_get(sp, 3983, 0) in
  (np < 2 || doc_p_len(sp, 0) != 1) ? ints_set(sp, 3984, 1) :
  let kind = doc_b(sp, doc_p_start(sp, 0)) in
  let saw_h = ints_get(sp, 3985, 0) in
  kind == 72 ? (np != 11 ? ints_set(sp, 3984, 1) : doc_g_emit_h(sp)) :
  saw_h == 0 ? ints_set(sp, 3984, 1) :
  kind == 78 ? (np != 6 ? ints_set(sp, 3984, 1) : doc_g_emit_n(sp)) :
  kind == 69 ? (np != 6 ? ints_set(sp, 3984, 1) : doc_g_emit_e(sp)) :
  kind == 70 ? (np != 5 ? ints_set(sp, 3984, 1) : doc_g_emit_f(sp)) :
  kind == 66 ? (np != 5 ? ints_set(sp, 3984, 1) : doc_g_emit_b(sp)) :
  kind == 68 ? (np != 4 ? ints_set(sp, 3984, 1) : doc_g_emit_d(sp)) :
  kind == 88 ? (np != 7 ? ints_set(sp, 3984, 1) : doc_g_emit_x(sp)) :
  ints_set(sp, 3984, 1);

fn doc_g_step(s:ints, i:int, la:int) -> ints =
  ints_get(s, 3984, 0) != 0 ? s :
  let c = i < la ? doc_b(s, i) : 10 in
  c != 10 ? s :
  let st = ints_get(s, 3981, 0) in
  let s1 = i > st ? doc_g_line(s, st, i - st) : s in
  ints_set(s1, 3981, i + 1);

fn doc_g_opt_nodes(s:ints, sec:int) -> ints = sec < 2 ? doc_g_sec_nodes(s) : s;
fn doc_g_opt_edges(s:ints, sec:int) -> ints = sec < 3 ? doc_g_sec_edges(s) : s;
fn doc_g_opt_effects(s:ints, sec:int) -> ints = sec < 4 ? doc_g_sec_effects(s) : s;
fn doc_g_opt_uncertainty(s:ints, sec:int) -> ints = sec < 5 ? doc_g_sec_uncertainty(s) : s;
fn doc_g_opt_diags(s:ints, sec:int) -> ints = sec < 6 ? doc_g_sec_diags(s) : s;

fn doc_g_emit_comp(s:ints) -> ints =
  ints_get(s, 3989, 0) == 0 ? s :
  let c0 = doc_ch(s, 10) in
  let c1 = doc_put_raw(c0, ints_get(s, 3987, 0), ints_get(s, 3988, 0)) in
  doc_ch(c1, 10);

fn doc_finish_hdr(s:ints) -> ints =
  ints_get(s, 3982, 0) != 0 ? doc_fail(s, 4) :
  doc_set_hdr(s, 1, 0, ints_get(s, 3980, 0), ints_get(s, 3980, 0), 0);

fn doc_render_graph_finish(s:ints) -> ints =
  let sec = ints_get(s, 3986, 0) in
  let s3 = doc_g_opt_nodes(s, sec) in
  let s4 = doc_g_opt_edges(s3, sec) in
  let s5 = doc_g_opt_effects(s4, sec) in
  let s6 = doc_g_opt_uncertainty(s5, sec) in
  let s7 = doc_g_opt_diags(s6, sec) in
  let s8 = doc_g_emit_comp(s7) in
  doc_finish_hdr(doc_trim_end_add_nl(s8));

fn doc_render_graph_tsv(s:ints, la:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(doc_ob_reset(s), 3981, 0), 3984, 0), 3985, 0), 3986, 0), 3989, 0) in
  let s1 = doc_put_banner(s0) in
  let s2 = iterate(doc_g_step, la + 1, s1, la) in
  (ints_get(s2, 3984, 0) != 0 || ints_get(s2, 3985, 0) == 0) ? doc_fail(s2, 3) :
  doc_render_graph_finish(s2);

// === Selftest helpers ===
fn doc_fill_banner(s:ints, i:int) -> ints =
  ints_set(s, i, doc_banner_char(i));

fn doc_selftest(s:ints) -> ints =
  // 1. Escape "a&<>" -> "a&amp;&lt;&gt;" (14 bytes)
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 0, 97), 1, 38), 2, 60), 3, 62) in
  let r1 = doc_escape_op(s1, 4) in
  let p1 = ints_get(r1, 3970, 0) == 14 ? 1 : 0 in
  // 2. Escape "|*~_`[]" -> "&#124;&#42;&#126;&#95;&#96;&#91;&#93;" (37 bytes)
  let s2 = ints_set(ints_set(ints_set(ints_set(r1, 0, 124), 1, 42), 2, 126), 3, 95) in
  let s2b = ints_set(ints_set(ints_set(s2, 4, 96), 5, 91), 6, 93) in
  let r2 = doc_escape_op(s2b, 7) in
  let p2 = ints_get(r2, 3970, 0) == 37 ? 1 : 0 in
  // 3. is-generated positive
  let s3 = iterate(doc_fill_banner, 107, r2) in
  let p3 = doc_is_generated(s3, 107) == 1 ? 1 : 0 in
  // 4. is-generated negative
  let p4 = doc_is_generated(ints_set(s3, 0, 65), 107) == 0 ? 1 : 0 in
  // 5. emit-md-section("Hi", "Ok") -> "## Hi\n\nOk\n" (10 bytes)
  let s5 = ints_set(ints_set(ints_set(ints_set(s3, 0, 72), 1, 105), 1024, 79), 1025, 107) in
  let r5 = doc_emit_md_section(s5, 2, 2) in
  let p5 = ints_get(r5, 3970, 0) == 10 ? 1 : 0 in
  // 6. emit-toc("A B") -> "- [A B](#a-b)\n" (14 bytes)
  let s6 = ints_set(ints_set(ints_set(r5, 0, 65), 1, 32), 2, 66) in
  let r6 = doc_emit_toc(s6, 3) in
  let p6 = ints_get(r6, 3970, 0) == 14 ? 1 : 0 in
  // 7. emit-html-section("Hi", "Ok") -> 48 bytes
  let s7 = ints_set(ints_set(ints_set(ints_set(r6, 0, 72), 1, 105), 1024, 79), 1025, 107) in
  let r7 = doc_emit_html_section(s7, 2, 2) in
  let p7 = ints_get(r7, 3970, 0) == 48 ? 1 : 0 in
  // 8. trim-end-add-nl("ab \t\r\n") -> "ab\n" (3 bytes)
  let s8 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(r7, 0, 97), 1, 98), 2, 32), 3, 9), 4, 13), 5, 10) in
  let r8 = doc_trim_op(s8, 6) in
  let p8 = (ints_get(r8, 3970, 0) == 3 && doc_b(r8, doc_out() + 2) == 10) ? 1 : 0 in
  // 9. render-provider-tsv empty -> banner + intro trimmed + '\n' (106 + 167 = 273)
  let r9 = doc_render_provider_tsv(r8, 0) in
  let p9 = (ints_get(r9, 3968, 0) == 1 && ints_get(r9, 3970, 0) == 273) ? 1 : 0 in
  // 10. render-provider-tsv invalid kind "Z\tx" -> ok=0, err=3
  let s10 = ints_set(ints_set(ints_set(r9, 0, 90), 1, 9), 2, 120) in
  let r10 = doc_render_provider_tsv(s10, 3) in
  let p10 = (ints_get(r10, 3968, 0) == 0 && ints_get(r10, 3969, 0) == 3) ? 1 : 0 in
  // 11. render-index-tsv empty -> banner + intro + "\n## Source-derived examples\n" (373)
  let r11 = doc_render_index_tsv(r10, 0) in
  let p11 = (ints_get(r11, 3968, 0) == 1 && ints_get(r11, 3970, 0) == 373) ? 1 : 0 in
  // 12. render-index-tsv bad arity "P\ta" -> ok=0, err=3
  let s12 = ints_set(ints_set(ints_set(r11, 0, 80), 1, 9), 2, 97) in
  let r12 = doc_render_index_tsv(s12, 3) in
  let p12 = (ints_get(r12, 3968, 0) == 0 && ints_get(r12, 3969, 0) == 3) ? 1 : 0 in
  // 13. render-graph-tsv missing H -> ok=0, err=3
  let r13 = doc_render_graph_tsv(r12, 0) in
  let p13 = (ints_get(r13, 3968, 0) == 0 && ints_get(r13, 3969, 0) == 3) ? 1 : 0 in
  // 14. tbl-hdr("A\tB") -> "| A | B |\n| --- | --- |\n" (24 bytes)
  let s14 = ints_set(ints_set(ints_set(r13, 0, 65), 1, 9), 2, 66) in
  let r14 = doc_tbl_hdr_op(s14, 3) in
  let p14 = (ints_get(r14, 3968, 0) == 1 && ints_get(r14, 3970, 0) == 24) ? 1 : 0 in
  // 15. tbl-row("A\tB") -> "| A | B |\n" (10 bytes)
  let r15 = doc_tbl_row_op(r14, 3) in
  let p15 = (ints_get(r15, 3968, 0) == 1 && ints_get(r15, 3970, 0) == 10) ? 1 : 0 in
  // 16. split-tsv-count("A\tB") -> aux0=2
  let r16 = doc_split_count_op(r15, 3) in
  let p16 = (ints_get(r16, 3968, 0) == 1 && ints_get(r16, 3971, 0) == 2) ? 1 : 0 in
  // 17. starts-with("AB", "A") == 1 & starts-with("AB", "B") == 0
  let s17 = ints_set(ints_set(ints_set(r16, 0, 65), 1, 66), 1024, 65) in
  let p17 = (doc_starts_with_ab(s17, 2, 1) == 1 && doc_starts_with_ab(ints_set(s17, 1024, 66), 2, 1) == 0) ? 1 : 0 in
  // 18. slugify("Hi There") -> "hi-there" (8 bytes)
  let s18 = ints_set(ints_set(ints_set(s17, 0, 72), 1, 105), 2, 32) in
  let r18 = doc_slug_op(s18, 3) in
  let p18 = (ints_get(r18, 3968, 0) == 1 && ints_get(r18, 3970, 0) == 3 && doc_b(r18, doc_out() + 2) == 45) ? 1 : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 in
  doc_set_hdr(r18, passed == 18 ? 1 : 0, passed == 18 ? 0 : 1, 0, passed, 18);

fn doc_dispatch(s:ints) -> ints =
  ints_len(s) < 4096 ? doc_fail(s, 1) :
  ints_get(s, 2048, 0) != doc_magic() ? doc_fail(s, 1) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  ints_get(s, 2052, 0) != 0 ? doc_fail(s, 1) :
  (la < 0 || la > 1024 || lb < 0 || lb > 512) ? doc_fail(s, 2) :
  op == 1  ? doc_escape_op(s, la) :
  op == 2  ? doc_set_hdr(s, 1, 0, 0, doc_is_generated(s, la), 0) :
  op == 3  ? doc_emit_md_section(s, la, lb) :
  op == 4  ? doc_emit_toc(s, la) :
  op == 5  ? doc_emit_html_section(s, la, lb) :
  op == 6  ? doc_trim_op(s, la) :
  op == 7  ? doc_render_provider_tsv(s, la) :
  op == 8  ? doc_render_index_tsv(s, la) :
  op == 9  ? doc_render_graph_tsv(s, la) :
  op == 10 ? doc_tbl_hdr_op(s, la) :
  op == 11 ? doc_tbl_row_op(s, la) :
  op == 12 ? doc_split_count_op(s, la) :
  op == 13 ? doc_set_hdr(s, 1, 0, 0, doc_starts_with_ab(s, la, lb), 0) :
  op == 14 ? doc_slug_op(s, la) :
  op == 99 ? doc_selftest(s) :
  doc_fail(s, 1);

fn main(s:ints) -> ints = doc_dispatch(s);
