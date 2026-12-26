// CycloneDX 1.4/1.5/1.6 JSON SBOM Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..319]     : input JSON SBOM ASCII/UTF-8 bytes
//   s[1024..1055] : parser state & outputs
//   s[1100..1163] : current string scratch buffer
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x43445831)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

// ---------------------------------------------------------------------------
// Exact ASCII matchers against s[1100..]
// ---------------------------------------------------------------------------
fn eq_bom_key(s:ints, n:int) -> int =
  (n == 9 && r(s,1100)==98 && r(s,1101)==111 && r(s,1102)==109 &&
   r(s,1103)==70 && r(s,1104)==111 && r(s,1105)==114 &&
   r(s,1106)==109 && r(s,1107)==97 && r(s,1108)==116) ? 1 : 0;

fn eq_spec_key(s:ints, n:int) -> int =
  (n == 11 && r(s,1100)==115 && r(s,1101)==112 && r(s,1102)==101 &&
   r(s,1103)==99 && r(s,1104)==86 && r(s,1105)==101 &&
   r(s,1106)==114 && r(s,1107)==115 && r(s,1108)==105 &&
   r(s,1109)==111 && r(s,1110)==110) ? 1 : 0;

fn eq_ver_key(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==118 && r(s,1101)==101 && r(s,1102)==114 &&
   r(s,1103)==115 && r(s,1104)==105 && r(s,1105)==111 && r(s,1106)==110) ? 1 : 0;

fn eq_serial_key(s:ints, n:int) -> int =
  (n == 12 && r(s,1100)==115 && r(s,1101)==101 && r(s,1102)==114 &&
   r(s,1103)==105 && r(s,1104)==97 && r(s,1105)==108 &&
   r(s,1106)==78 && r(s,1107)==117 && r(s,1108)==109 &&
   r(s,1109)==98 && r(s,1110)==101 && r(s,1111)==114) ? 1 : 0;

fn eq_comps_key(s:ints, n:int) -> int =
  (n == 10 && r(s,1100)==99 && r(s,1101)==111 && r(s,1102)==109 &&
   r(s,1103)==112 && r(s,1104)==111 && r(s,1105)==110 &&
   r(s,1106)==101 && r(s,1107)==110 && r(s,1108)==116 && r(s,1109)==115) ? 1 : 0;

fn eq_cyclonedx(s:ints, n:int) -> int =
  (n == 9 && r(s,1100)==67 && r(s,1101)==121 && r(s,1102)==99 &&
   r(s,1103)==108 && r(s,1104)==111 && r(s,1105)==110 &&
   r(s,1106)==101 && r(s,1107)==68 && r(s,1108)==88) ? 1 : 0;

fn eq_type_key(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==116 && r(s,1101)==121 && r(s,1102)==112 && r(s,1103)==101) ? 1 : 0;

fn eq_name_key(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==110 && r(s,1101)==97 && r(s,1102)==109 && r(s,1103)==101) ? 1 : 0;

// Component type allowlist: application, framework, library, container, device, firmware, file
fn comp_type_id(s:ints, n:int) -> int =
  (n == 11 && r(s,1100)==97 && r(s,1101)==112 && r(s,1102)==112 &&
   r(s,1103)==108 && r(s,1104)==105 && r(s,1105)==99 &&
   r(s,1106)==97 && r(s,1107)==116 && r(s,1108)==105 &&
   r(s,1109)==111 && r(s,1110)==110) ? 1 :
  (n == 9 && r(s,1100)==102 && r(s,1101)==114 && r(s,1102)==97 &&
   r(s,1103)==109 && r(s,1104)==101 && r(s,1105)==119 &&
   r(s,1106)==111 && r(s,1107)==114 && r(s,1108)==107) ? 2 :
  (n == 7 && r(s,1100)==108 && r(s,1101)==105 && r(s,1102)==98 &&
   r(s,1103)==114 && r(s,1104)==97 && r(s,1105)==114 && r(s,1106)==121) ? 3 :
  (n == 9 && r(s,1100)==99 && r(s,1101)==111 && r(s,1102)==110 &&
   r(s,1103)==116 && r(s,1104)==97 && r(s,1105)==105 &&
   r(s,1106)==110 && r(s,1107)==101 && r(s,1108)==114) ? 4 :
  (n == 6 && r(s,1100)==100 && r(s,1101)==101 && r(s,1102)==118 &&
   r(s,1103)==105 && r(s,1104)==99 && r(s,1105)==101) ? 5 :
  (n == 8 && r(s,1100)==102 && r(s,1101)==105 && r(s,1102)==114 &&
   r(s,1103)==109 && r(s,1104)==119 && r(s,1105)==97 &&
   r(s,1106)==114 && r(s,1107)==101) ? 6 :
  (n == 4 && r(s,1100)==102 && r(s,1101)==105 && r(s,1102)==108 && r(s,1103)==101) ? 7 :
  0;

// "urn:uuid:<8-4-4-4-12 hex>" (length 45) character check at index pos
fn uuid_char_ok(pos:int, c:int) -> int =
  pos == 0 ? (c == 117 ? 1 : 0) :
  pos == 1 ? (c == 114 ? 1 : 0) :
  pos == 2 ? (c == 110 ? 1 : 0) :
  pos == 3 ? (c == 58 ? 1 : 0) :
  pos == 4 ? (c == 117 ? 1 : 0) :
  pos == 5 ? (c == 117 ? 1 : 0) :
  pos == 6 ? (c == 105 ? 1 : 0) :
  pos == 7 ? (c == 100 ? 1 : 0) :
  pos == 8 ? (c == 58 ? 1 : 0) :
  (pos == 17 || pos == 22 || pos == 27 || pos == 32) ? (c == 45 ? 1 : 0) :
  pos < 45 ? is_hex(c) : 0;

// ---------------------------------------------------------------------------
// Error codes:
//   0 = OK
//   1 = malformed JSON (empty, unbalanced, bad escape, non-object root, depth>16)
//   2 = missing required top-level key (bomFormat, specVersion, or version)
//   3 = invalid bomFormat (must be "CycloneDX")
//   4 = invalid specVersion (must be "1.4", "1.5", or "1.6")
//   5 = invalid version (must be integer >= 1)
//   6 = malformed serialNumber ("urn:uuid:<8-4-4-4-12 hex>")
//   7 = invalid component (unknown type or missing/empty name)
//   8 = duplicate top-level key
// ---------------------------------------------------------------------------
fn set_top_key(s:ints, kid:int) -> ints =
  let s0 = w(w(s, 1032, kid), 1030, 1) in
  kid == 1 ? (r(s0, 1033) != 0 ? fail(s0, 8) : w(s0, 1033, 1)) :
  kid == 2 ? (r(s0, 1034) != 0 ? fail(s0, 8) : w(s0, 1034, 1)) :
  kid == 3 ? (r(s0, 1035) != 0 ? fail(s0, 8) : w(s0, 1035, 1)) :
  kid == 4 ? (r(s0, 1036) != 0 ? fail(s0, 8) : w(s0, 1036, 1)) :
  kid == 5 ? (r(s0, 1037) != 0 ? fail(s0, 8) : w(s0, 1037, 1)) :
  s0;

fn finish_top_val_str(s:ints, n:int) -> ints =
  let kid = r(s, 1032) in
  let s0 = w(w(s, 1031, 0), 1052, 0) in
  kid == 1 ? (eq_cyclonedx(s0, n) == 1 ? s0 : fail(s0, 3)) :
  kid == 2 ? (
    (n == 3 && r(s0,1100)==49 && r(s0,1101)==46 &&
     (r(s0,1102)==52 || r(s0,1102)==53 || r(s0,1102)==54))
    ? w(s0, 1038, r(s0,1102) - 48)
    : fail(s0, 4)
  ) :
  kid == 3 ? fail(s0, 5) :
  kid == 4 ? (n == 45 ? s0 : fail(s0, 6)) :
  s0;

fn finish_comp_val_str(s:ints, n:int) -> ints =
  let kid = r(s, 1043) in
  let s0 = w(w(s, 1031, 0), 1052, 0) in
  kid == 1 ? (
    let tid = comp_type_id(s0, n) in
    tid == 0 ? fail(s0, 7) : w(w(s0, 1044, 1), 1046, tid)
  ) :
  kid == 2 ? (n == 0 ? fail(s0, 7) : w(s0, 1045, 1)) :
  s0;

fn finish_string(s:ints) -> ints =
  let role = r(s, 1031) in
  let n = r(s, 1027) in
  let s0 = w(s, 1025, 0) in
  role == 1 ? (
    let kid =
      eq_bom_key(s0, n) == 1 ? 1 :
      eq_spec_key(s0, n) == 1 ? 2 :
      eq_ver_key(s0, n) == 1 ? 3 :
      eq_serial_key(s0, n) == 1 ? 4 :
      eq_comps_key(s0, n) == 1 ? 5 : 0 in
    set_top_key(w(s0, 1031, 0), kid)
  ) :
  role == 2 ? finish_top_val_str(s0, n) :
  role == 3 ? (
    let ckid = eq_type_key(s0, n) == 1 ? 1 : eq_name_key(s0, n) == 1 ? 2 : 0 in
    w(w(w(s0, 1043, ckid), 1030, 1), 1031, 0)
  ) :
  role == 4 ? finish_comp_val_str(s0, n) :
  s0;

fn finish_num(s:ints) -> ints =
  let role = r(s, 1049) in
  let nv = r(s, 1048) in
  let nb = r(s, 1050) in
  let s0 = w(w(w(s, 1025, 0), 1049, 0), 1052, 0) in
  role == 3 ? (
    (nb != 0 || nv < 1) ? fail(s0, 5) : w(s0, 1039, nv)
  ) : s0;

fn on_str_byte(s:ints, c:int) -> ints =
  c == 34 ? finish_string(s) :
  c == 92 ? w(s, 1025, 2) :
  c < 32 ? fail(s, 1) :
  let n = r(s, 1027) in
  let role = r(s, 1031) in
  let kid = r(s, 1032) in
  (role == 2 && kid == 4 && uuid_char_ok(n, c) == 0) ? fail(s, 6) :
  let s1 = n < 64 ? w(s, 1100 + n, c) : s in
  w(s1, 1027, n + 1);

fn on_esc_byte(s:ints, c:int) -> ints =
  (c==34 || c==92 || c==47 || c==98 || c==102 || c==110 || c==114 || c==116 || c==117)
  ? w(s, 1025, 1) : fail(s, 1);

fn on_lbrace(s:ints) -> ints =
  let d = r(s, 1026) in
  let nd = d + 1 in
  nd > 16 ? fail(s, 1) :
  d == 0 ? (
    r(s, 1029) != 0 ? fail(s, 1) :
    w(w(w(s, 1026, 1), 1029, 1), 1051, 1)
  ) :
  (r(s, 1042) == 1 && d == 2) ? (
    let cc = r(s, 1040) + 1 in
    let s1 = w(w(w(s, 1026, 3), 1040, cc), 1051, 1) in
    w(w(w(s1, 1044, 0), 1045, 0), 1046, 0)
  ) :
  w(w(s, 1026, nd), 1052, 0);

fn on_rbrace(s:ints) -> ints =
  let d = r(s, 1026) in
  d <= 0 ? fail(s, 1) :
  d == 1 ? w(w(s, 1026, 0), 1047, 1) :
  (r(s, 1042) == 1 && d == 3) ? (
    (r(s, 1044) == 0 || r(s, 1045) == 0) ? fail(s, 7) :
    w(w(s, 1026, 2), 1052, 0)
  ) :
  w(w(s, 1026, d - 1), 1052, 0);

fn on_lbrack(s:ints) -> ints =
  let d = r(s, 1026) in
  let nd = d + 1 in
  nd > 16 ? fail(s, 1) :
  (d == 1 && r(s, 1032) == 5 && r(s, 1052) == 1)
  ? w(w(w(s, 1026, 2), 1042, 1), 1052, 0)
  : w(w(s, 1026, nd), 1052, 0);

fn on_rbrack(s:ints) -> ints =
  let d = r(s, 1026) in
  d <= 0 ? fail(s, 1) :
  (d == 2 && r(s, 1042) == 1)
  ? w(w(s, 1026, 1), 1042, 0)
  : w(s, 1026, d - 1);

fn on_quote(s:ints) -> ints =
  let d = r(s, 1026) in
  let role =
    (d == 1 && r(s, 1051) == 1) ? 1 :
    (d == 1 && r(s, 1052) == 1) ? 2 :
    (r(s, 1042) == 1 && d == 3 && r(s, 1051) == 1) ? 3 :
    (r(s, 1042) == 1 && d == 3 && r(s, 1052) == 1) ? 4 : 0 in
  w(w(w(w(s, 1025, 1), 1027, 0), 1031, role), 1051, 0);

fn on_digit_start(s:ints, c:int) -> ints =
  let d = r(s, 1026) in
  let role = (d == 1 && r(s, 1052) == 1 && r(s, 1032) == 3) ? 3 : 0 in
  let v = c == 45 ? 0 : (c - 48) in
  let nb = c == 45 ? 1 : 0 in
  w(w(w(w(s, 1025, 3), 1048, v), 1049, role), 1050, nb);

fn on_normal_byte(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 123 ? on_lbrace(s) :
  c == 125 ? on_rbrace(s) :
  c == 91 ? on_lbrack(s) :
  c == 93 ? on_rbrack(s) :
  c == 34 ? on_quote(s) :
  c == 58 ? w(w(s, 1030, 0), 1052, 1) :
  c == 44 ? w(w(s, 1051, 1), 1052, 0) :
  ((c >= 48 && c <= 57) || c == 45) ? on_digit_start(s, c) :
  (c == 116 || c == 102 || c == 110) ? w(w(s, 1025, 4), 1052, 0) :
  fail(s, 1);

fn on_num_byte(s:ints, c:int) -> ints =
  (c >= 48 && c <= 57) ? (
    let nv = r(s, 1048) in
    let n2 = nv < 100000 ? nv * 10 + (c - 48) : 999999 in
    w(s, 1048, n2)
  ) :
  (c == 46 || c == 101 || c == 69 || c == 43 || c == 45) ? w(s, 1050, 1) :
  on_normal_byte(finish_num(s), c);

fn on_word_byte(s:ints, c:int) -> ints =
  (c >= 97 && c <= 122) ? s : on_normal_byte(w(s, 1025, 0), c);

fn cdx_step(s:ints, i:int, _d:int) -> ints =
  r(s, 1024) != 0 ? s :
  let in_len = r(s, 1028) in
  i >= in_len ? s :
  let c = u8(s, i) in
  let m = r(s, 1025) in
  m == 1 ? on_str_byte(s, c) :
  m == 2 ? on_esc_byte(s, c) :
  m == 3 ? on_num_byte(s, c) :
  m == 4 ? on_word_byte(s, c) :
  on_normal_byte(s, c);

fn post_cdx(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1025) != 0 || r(s, 1026) != 0 || r(s, 1029) == 0 || r(s, 1047) == 0) ? fail(s, 1) :
  (r(s, 1033) == 0 || r(s, 1034) == 0 || r(s, 1035) == 0) ? fail(s, 2) :
  r(s, 1039) < 1 ? fail(s, 5) :
  s;

fn parse_cdx(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 32), 1028, in_len) in
  in_len == 0 ? fail(s0, 1) :
  post_cdx(iterate(cdx_step, 320, s0, 0));

// ---------------------------------------------------------------------------
// Compact JSON builder helpers
// ---------------------------------------------------------------------------
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w(w(w(w(w(w(w(w(s, i, a), i+1, b), i+2, c), i+3, d), i+4, e), i+5, f), i+6, g), i+7, h);

// Base valid CycloneDX 1.5 header prefix (53 B):
//   {"bomFormat":"CycloneDX","specVersion":"1.5","version
// Full minimal valid SBOM (57 B):
//   {"bomFormat":"CycloneDX","specVersion":"1.5","version":1}
fn put_base53(s:ints) -> ints =
  let s0 = zero_range(s, 0, 320) in
  let s1 = p8(s0, 0,  123,34,98,111,109,70,111,114) in   // {"bomFor
  let s2 = p8(s1, 8,  109,97,116,34,58,34,67,121) in    // mat":"Cy
  let s3 = p8(s2, 16, 99,108,111,110,101,68,88,34) in   // cloneDX"
  let s4 = p8(s3, 24, 44,34,115,112,101,99,86,101) in   // ,"specVe
  let s5 = p8(s4, 32, 114,115,105,111,110,34,58,34) in  // rsion":"
  let s6 = p8(s5, 40, 49,46,53,34,44,34,118,101) in     // 1.5","ve
  w(w(w(w(w(s6, 48, 114), 49, 115), 50, 105), 51, 111), 52, 110); // rsion

fn put_min_ok(s:ints) -> ints =
  let s0 = put_base53(s) in
  w(w(w(w(s0, 53, 34), 54, 58), 55, 49), 56, 125); // ":1} -> 57 B

// Append ,"serialNumber":"urn:uuid:12345678-1234-4123-8123-123456789abc"} (64 B at offset 56, total 120 B)
fn put_with_serial(s:ints) -> ints =
  let s0 = w(w(w(put_base53(s), 53, 34), 54, 58), 55, 49) in
  let s1 = p8(s0, 56,  44,34,115,101,114,105,97,108) in // ,"serial
  let s2 = p8(s1, 64,  78,117,109,98,101,114,34,58) in  // Number":
  let s3 = p8(s2, 72,  34,117,114,110,58,117,117,105) in // "urn:uui
  let s4 = p8(s3, 80,  100,58,49,50,51,52,53,54) in     // d:123456
  let s5 = p8(s4, 88,  55,56,45,49,50,51,52,45) in      // 78-1234-
  let s6 = p8(s5, 96,  52,49,50,51,45,56,49,50) in      // 4123-812
  let s7 = p8(s6, 104, 51,45,49,50,51,52,53,54) in      // 3-123456
  p8(s7, 112, 55,56,57,97,98,99,34,125);                // 789abc"}

// Append ,"components":[{"type":"library","name":"gs"}]} (47 B at offset 56, total 103 B)
fn put_with_comp(s:ints) -> ints =
  let s0 = w(w(w(put_base53(s), 53, 34), 54, 58), 55, 49) in
  let s1 = p8(s0, 56,  44,34,99,111,109,112,111,110) in // ,"compon
  let s2 = p8(s1, 64,  101,110,116,115,34,58,91,123) in // ents":[{
  let s3 = p8(s2, 72,  34,116,121,112,101,34,58,34) in  // "type":"
  let s4 = p8(s3, 80,  108,105,98,114,97,114,121,34) in // library"
  let s5 = p8(s4, 88,  44,34,110,97,109,101,34,58) in   // ,"name":
  w(w(w(w(w(w(w(s5, 96, 34), 97, 103), 98, 115), 99, 34), 100, 125), 101, 93), 102, 125); // "gs"}]}

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive minimal & specVersion 1.4/1.5/1.6
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_cdx(put_min_ok(s), 57), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1033, 1) in
  let s2  = chk_eq(s1, 2, 1034, 1) in
  let s3  = chk_eq(s2, 3, 1035, 1) in
  let s4  = chk_eq(s3, 4, 1038, 5) in
  let s5  = chk_eq(s4, 5, 1039, 1) in
  let s6  = chk_eq(s5, 6, 1047, 1) in
  // 7: specVersion 1.4 accepted
  let s7  = chk_eq(parse_cdx(w(put_min_ok(s6), 42, 52), 57), 7, 1038, 4) in
  // 8: specVersion 1.6 accepted
  let s8  = chk_eq(parse_cdx(w(put_min_ok(s7), 42, 54), 57), 8, 1038, 6) in
  // 9: version=9 accepted
  let s9  = chk_eq(parse_cdx(w(put_min_ok(s8), 55, 57), 57), 9, 1039, 9) in
  // 10: valid serialNumber urn:uuid:...
  let s10 = chk_eq(parse_cdx(put_with_serial(s9), 120), 10, 1024, 0) in
  // 11: has_serial == 1
  chk_eq(s10, 11, 1036, 1);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive components & types
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: valid component type=library
  let s12 = chk_eq(parse_cdx(put_with_comp(s), 103), 12, 1024, 0) in
  // 13: comp_count == 1
  let s13 = chk_eq(s12, 13, 1040, 1) in
  // 14: comp_type_id == 3 (library)
  let s14 = chk_eq(s13, 14, 1046, 3) in
  // 15: uppercase hex in serialNumber UUID
  let s15 = chk_eq(parse_cdx(w(put_with_serial(s14), 115, 65), 120), 15, 1024, 0) in
  // 16: trailing whitespace allowed (58 B with trailing LF)
  let s16 = chk_eq(parse_cdx(w(put_min_ok(s15), 57, 10), 58), 16, 1024, 0) in
  // 17: component type=file (overwrite "library" at 80..86 with "file")
  let s17a = p8(put_with_comp(s16), 80, 102,105,108,101,34,44,34,110) in
  let s17b = p8(s17a, 88, 97,109,101,34,58,34,103,115) in
  let s17c = w(w(w(w(s17b, 96, 34), 97, 125), 98, 93), 99, 125) in
  let s17 = chk_eq(parse_cdx(s17c, 100), 17, 1046, 7) in
  // 18: component type=device (6 B)
  let s18a = p8(put_with_comp(s17), 80, 100,101,118,105,99,101,34,44) in
  let s18b = p8(s18a, 88, 34,110,97,109,101,34,58,34) in
  let s18c = w(w(w(w(w(w(s18b, 96, 103), 97, 115), 98, 34), 99, 125), 100, 93), 101, 125) in
  let s18 = chk_eq(parse_cdx(s18c, 102), 18, 1046, 5) in
  // 19: empty components array [] accepted
  let s19a = w(w(w(put_base53(s18), 53, 34), 54, 58), 55, 49) in
  let s19b = p8(s19a, 56, 44,34,99,111,109,112,111,110) in
  let s19c = p8(s19b, 64, 101,110,116,115,34,58,91,93) in
  let s19 = chk_eq(parse_cdx(w(s19c, 72, 125), 73), 19, 1024, 0) in
  // 20: multi-digit version=12 accepted
  let s20a = w(w(put_min_ok(s19), 56, 50), 57, 125) in
  let s20 = chk_eq(parse_cdx(s20a, 58), 20, 1039, 12) in
  // 21: escaped char in component name "a\"b" still valid
  let s21a = p8(put_with_comp(s20), 96, 34,97,92,34,98,34,125,93) in
  chk_eq(parse_cdx(w(s21a, 104, 125), 105), 21, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative malformed JSON & missing required keys
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty input (err 1)
  let s22 = chk_eq(parse_cdx(zero_range(s, 0, 16), 0), 22, 1024, 1) in
  // 23: truncated JSON (err 1)
  let s23 = chk_eq(parse_cdx(put_min_ok(s22), 56), 23, 1024, 1) in
  // 24: non-object root '[' (err 1)
  let s24 = chk_eq(parse_cdx(w(w(zero_range(s23, 0, 8), 0, 91), 1, 93), 2), 24, 1024, 1) in
  // 25: invalid escape \x (err 1)
  let s25a = p8(put_with_comp(s24), 96, 34,97,92,120,98,34,125,93) in
  let s25 = chk_eq(parse_cdx(w(s25a, 104, 125), 105), 25, 1024, 1) in
  // 26: missing all required keys "{}" (err 2)
  let s26 = chk_eq(parse_cdx(w(w(zero_range(s25, 0, 8), 0, 123), 1, 125), 2), 26, 1024, 2) in
  // 27: missing version (err 2)
  let s27a = w(put_base53(s26), 44, 125) in
  let s27 = chk_eq(parse_cdx(s27a, 45), 27, 1024, 2) in
  // 28: bad bomFormat "SPDX" (err 3)
  let s28 = chk_eq(parse_cdx(w(put_min_ok(s27), 14, 83), 57), 28, 1024, 3) in
  // 29: bad specVersion "1.3" (err 4)
  let s29 = chk_eq(parse_cdx(w(put_min_ok(s28), 42, 51), 57), 29, 1024, 4) in
  // 30: bad specVersion "1.7" (err 4)
  let s30 = chk_eq(parse_cdx(w(put_min_ok(s29), 42, 55), 57), 30, 1024, 4) in
  // 31: bad specVersion "2.5" (err 4)
  let s31 = chk_eq(parse_cdx(w(put_min_ok(s30), 40, 50), 57), 31, 1024, 4) in
  // 32: bad version=0 (err 5)
  chk_eq(parse_cdx(w(put_min_ok(s31), 55, 48), 57), 32, 1024, 5);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative version, serialNumber UUID, components, dup key
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: negative version=-1 (err 5)
  let s33a = w(w(w(put_min_ok(s), 55, 45), 56, 49), 57, 125) in
  let s33 = chk_eq(parse_cdx(s33a, 58), 33, 1024, 5) in
  // 34: float version=1.5 (err 5)
  let s34a = w(w(w(w(put_min_ok(s33), 55, 49), 56, 46), 57, 53), 58, 125) in
  let s34 = chk_eq(parse_cdx(s34a, 59), 34, 1024, 5) in
  // 35: string version="1" (err 5)
  let s35a = w(w(w(put_min_ok(s34), 55, 34), 56, 49), 57, 34) in
  let s35 = chk_eq(parse_cdx(w(s35a, 58, 125), 59), 35, 1024, 5) in
  // 36: serialNumber bad prefix "urn:uid:..." (err 6)
  let s36 = chk_eq(parse_cdx(w(put_with_serial(s35), 73, 120), 120), 36, 1024, 6) in
  // 37: serialNumber missing hyphen at pos 17 (err 6)
  let s37 = chk_eq(parse_cdx(w(put_with_serial(s36), 90, 48), 120), 37, 1024, 6) in
  // 38: serialNumber non-hex char 'g' (err 6)
  let s38 = chk_eq(parse_cdx(w(put_with_serial(s37), 117, 103), 120), 38, 1024, 6) in
  // 39: serialNumber truncated length (err 6)
  let s39a = w(w(put_with_serial(s38), 117, 34), 118, 125) in
  let s39 = chk_eq(parse_cdx(s39a, 119), 39, 1024, 6) in
  // 40: unknown component type "xibrary" (err 7)
  let s40 = chk_eq(parse_cdx(w(put_with_comp(s39), 80, 120), 103), 40, 1024, 7) in
  // 41: empty component name "" (err 7)
  let s41a = w(w(w(w(w(put_with_comp(s40), 97, 34), 98, 125), 99, 93), 100, 125), 101, 0) in
  let s41 = chk_eq(parse_cdx(s41a, 101), 41, 1024, 7) in
  // 42: component missing "name" (err 7)
  let s42a = w(w(w(put_with_comp(s41), 88, 125), 89, 93), 90, 125) in
  let s42 = chk_eq(parse_cdx(s42a, 91), 42, 1024, 7) in
  // 43: duplicate top-level "version" key (err 8)
  let s43a = w(put_min_ok(s42), 56, 44) in
  let s43b = p8(s43a, 57, 34,118,101,114,115,105,111,110) in
  let s43c = w(w(w(w(s43b, 65, 34), 66, 58), 67, 50), 68, 125) in
  chk_eq(parse_cdx(s43c, 69), 43, 1024, 8);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  let pc = r(s, 7937) in
  let tc = r(s, 7938) in
  ok == 1 ? w(w(s, 7937, pc + 1), 7938, tc + 1)
          : w(w(s, 7939, i + 1), 7938, tc + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1128552497);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
