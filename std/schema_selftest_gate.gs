// Canonical GS Standard Library Self-Test Gate: std/schema_selftest_gate (ABI v1)
// Deterministic 48-check verification gate for std/schema:
//   - 8 Part A scalar envelope checks (INI/JSON/YAML/TOML/ENV bounds, flags, struct, range)
//   - 40 Part B byte-stream checks across all 5 grammars:
//     INI (8), JSON (8), YAML (8), TOML (8), HCL (8)
// Contract: pure linear s:ints -> ints threading, zero ints_new, <=6 args, 0 dup fns.
// Pass/fail bits are recorded in s[500..547] (1=PASS, 0=FAIL); s[548]=pass_count.

// Byte-writing helper: store up to 4 ASCII bytes at s[pos..]
fn t_put4(s: ints, pos: int, a: int, b: int, c: int, d: int) -> ints =
  let s1 = ints_set(s, pos, a) in
  let s2 = ints_set(s1, pos + 1, b) in
  let s3 = ints_set(s2, pos + 2, c) in
  ints_set(s3, pos + 3, d);

fn t_put3(s: ints, pos: int, a: int, b: int, c: int) -> ints =
  let s1 = ints_set(s, pos, a) in
  let s2 = ints_set(s1, pos + 1, b) in
  ints_set(s2, pos + 2, c);

fn t_put2(s: ints, pos: int, a: int, b: int) -> ints =
  let s1 = ints_set(s, pos, a) in
  ints_set(s1, pos + 1, b);

fn t_record(s: ints, slot: int, ok: int) -> ints =
  let s1 = ints_set(s, 500 + slot, ok) in
  ints_set(s1, 548, ints_get(s1, 548, 0) + ok);

// Populate descriptor header s[600..605]
fn t_cfg(s: ints, fmt: int, cmt: int, eol: int, flags: int, nkeys: int) -> ints =
  let s1 = ints_set(s, 600, fmt) in
  let s2 = ints_set(s1, 601, cmt) in
  let s3 = ints_set(s2, 602, eol) in
  let s4 = ints_set(s3, 603, flags) in
  ints_set(s4, 604, nkeys);

// Register allowlist entry k: key bytes at koff[0..klen-1], value class vcls
fn t_key(s: ints, k: int, koff: int, klen: int, vcls: int) -> ints =
  let base = 620 + k * 4 in
  let s1 = ints_set(s, base, koff) in
  let s2 = ints_set(s1, base + 1, klen) in
  let s3 = ints_set(s2, base + 2, vcls) in
  ints_set(s3, base + 3, 0);

// Seed canonical 4-key schema dictionary into s[800..823]:
//   k0="host" (800, len=4, IDENT=4)
//   k1="port" (804, len=4, INT=2)
//   k2="tls"  (808, len=3, FLAG=1)
//   k3="root" (811, len=4, PATH=3)
fn t_seed_schema(s: ints, req_mask: int) -> ints =
  let s1 = t_put4(s, 800, 104, 111, 115, 116) in
  let s2 = t_put4(s1, 804, 112, 111, 114, 116) in
  let s3 = t_put3(s2, 808, 116, 108, 115) in
  let s4 = t_put4(s3, 811, 114, 111, 111, 116) in
  let s5 = t_key(s4, 0, 800, 4, 4) in
  let s6 = t_key(s5, 1, 804, 4, 2) in
  let s7 = t_key(s6, 2, 808, 3, 1) in
  let s8 = t_key(s7, 3, 811, 4, 3) in
  ints_set(s8, 605, req_mask);

// Helper: write "host=a\n" (7 bytes) at off
fn t_write_kv_eq(s: ints, off: int, k0: int, k1: int, k2: int, k3: int) -> ints =
  t_put4(s, off, k0, k1, k2, k3);

fn t_check_err(s: ints, slot: int, off: int, len: int, want_err: int) -> ints =
  let s1 = std_schema_parse_validate(s, off, len) in
  let got = ints_get(s1, 607, 0) in
  t_record(s1, slot, (got == want_err) ? 1 : 0);

// Part A: 8 scalar envelope checks (slots 0..7)
fn t_part_a(s: ints) -> ints =
  let s0 = t_record(s, 0, (std_schema_validate(1, 128, 256, 4, 1, 0) == 0) ? 1 : 0) in
  let s1 = t_record(s0, 1, (std_schema_validate(9, 128, 256, 4, 1, 0) == 101) ? 1 : 0) in
  let s2 = t_record(s1, 2, (std_schema_validate(2, 512, 256, 4, 1, 0) == 102) ? 1 : 0) in
  let s3 = t_record(s2, 3, (std_schema_check_keys(0, 1, 10) == 103) ? 1 : 0) in
  let s4 = t_record(s3, 4, (std_schema_validate(5, 64, 128, 2, 3, 0) == 104) ? 1 : 0) in
  let s5 = t_record(s4, 5, (std_schema_validate(3, 64, 128, 2, 1, 1) == 105) ? 1 : 0) in
  let s6 = t_record(s5, 6, (std_schema_validate(4, 64, 128, 2, 1, 2) == 106) ? 1 : 0) in
  t_record(s6, 7, (std_schema_check_range(99, 1, 64) == 107) ? 1 : 0);

// INI tests (8 checks: slots 8..15)
fn t_ini_1_to_4(s: ints) -> ints =
  // 8: valid INI with ; comment, [s], port=80\n -> err=0
  let s0 = t_seed_schema(s, 2) in
  let s1 = t_cfg(s0, 1, 2, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 59, 99, 10, 91) in       // ";c\n["
  let s3 = t_put4(s2, 4, 115, 93, 10, 112) in     // "s]\np"
  let s4 = t_put4(s3, 8, 111, 114, 116, 61) in    // "ort="
  let s5 = t_put3(s4, 12, 56, 48, 10) in          // "80\n"
  let s6 = t_check_err(s5, 8, 0, 15, 0) in
  // 9: unknown key "zz=1\n" -> err=9
  let s7 = t_put4(s6, 0, 122, 122, 61, 49) in
  let s8 = ints_set(s7, 4, 10) in
  let s9 = t_check_err(s8, 9, 0, 5, 9) in
  // 10: duplicate key "port=1\nport=2\n" -> err=10
  let sa = t_put4(s9, 0, 112, 111, 114, 116) in
  let sb = t_put3(sa, 4, 61, 49, 10) in
  let sc = t_put4(sb, 7, 112, 111, 114, 116) in
  let sd = t_put3(sc, 11, 61, 50, 10) in
  let se = t_check_err(sd, 10, 0, 14, 10) in
  // 11: bad INT "port=ab\n" -> err=11
  let sf = t_put4(se, 0, 112, 111, 114, 116) in
  let sg = t_put4(sf, 4, 61, 97, 98, 10) in
  t_check_err(sg, 11, 0, 8, 11);

fn t_ini_5_to_8(s: ints) -> ints =
  // 12: bare CR "port=1\r" -> err=4
  let s0 = t_seed_schema(s, 0) in
  let s1 = t_cfg(s0, 1, 2, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 112, 111, 114, 116) in
  let s3 = t_put3(s2, 4, 61, 49, 13) in
  let s4 = t_check_err(s3, 12, 0, 7, 4) in
  // 13: CRLF in LF-only mode -> err=5
  let s5 = t_put2(s4, 6, 13, 10) in
  let s6 = t_check_err(s5, 13, 0, 8, 5) in
  // 14: valid CRLF in CRLF-only mode -> err=0
  let s7 = t_cfg(s6, 1, 2, 1, 1, 4) in
  let s8 = t_check_err(s7, 14, 0, 8, 0) in
  // 15: missing required key (req_mask=1=host, input only port=1) -> err=12
  let s9 = t_seed_schema(s8, 1) in
  let sa = t_cfg(s9, 1, 2, 0, 1, 4) in
  let sb = ints_set(sa, 6, 10) in
  t_check_err(sb, 15, 0, 7, 12);

// JSON tests (8 checks: slots 16..23)
fn t_json_1_to_4(s: ints) -> ints =
  // 16: valid JSON "{\n\"tls\":true\n}\n" -> err=0
  let s0 = t_seed_schema(s, 4) in
  let s1 = t_cfg(s0, 2, 0, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 123, 10, 34, 116) in      // "{\n\"t"
  let s3 = t_put4(s2, 4, 108, 115, 34, 58) in      // "ls\":"
  let s4 = t_put4(s3, 8, 116, 114, 117, 101) in    // "true"
  let s5 = t_put3(s4, 12, 10, 125, 10) in          // "\n}\n"
  let s6 = t_check_err(s5, 16, 0, 15, 0) in
  // 17: unbalanced '{' -> err=13
  let s7 = t_check_err(s6, 17, 0, 13, 13) in
  // 18: unquoted key "tls:true\n" -> err=8
  let s8 = t_put4(s7, 0, 116, 108, 115, 58) in
  let s9 = t_put4(s8, 4, 116, 114, 117, 101) in
  let sa = ints_set(s9, 8, 10) in
  let sb = t_check_err(sa, 18, 0, 9, 8) in
  // 19: bad FLAG "\"tls\":nope\n" -> err=11
  let sc = t_put4(sb, 0, 34, 116, 108, 115) in
  let sd = t_put4(sc, 4, 34, 58, 110, 111) in
  let se = t_put3(sd, 8, 112, 101, 10) in
  t_check_err(se, 19, 0, 11, 11);

fn t_json_5_to_8(s: ints) -> ints =
  // 20: control byte NUL -> err=3
  let s0 = t_seed_schema(s, 0) in
  let s1 = t_cfg(s0, 2, 0, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 123, 0, 125, 10) in
  let s3 = t_check_err(s2, 20, 0, 4, 3) in
  // 21: valid trailing comma "\"port\":80,\n" -> err=0
  let s4 = t_put4(s3, 0, 34, 112, 111, 114) in
  let s5 = t_put4(s4, 4, 116, 34, 58, 56) in
  let s6 = t_put3(s5, 8, 48, 44, 10) in
  let s7 = t_check_err(s6, 21, 0, 11, 0) in
  // 22: forbidden EOF missing NL (flag bit1=2) -> err=7
  let s8 = t_cfg(s7, 2, 0, 0, 3, 4) in
  let s9 = t_check_err(s8, 22, 0, 10, 7) in
  // 23: empty buffer -> err=2
  t_check_err(s9, 23, 0, 0, 2);

// YAML tests (8 checks: slots 24..31)
fn t_yaml_1_to_4(s: ints) -> ints =
  // 24: valid YAML "#ok\nroot:/etc/a\n" -> err=0
  let s0 = t_seed_schema(s, 8) in
  let s1 = t_cfg(s0, 3, 1, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 35, 111, 107, 10) in      // "#ok\n"
  let s3 = t_put4(s2, 4, 114, 111, 111, 116) in    // "root"
  let s4 = t_put4(s3, 8, 58, 47, 101, 116) in      // ":/et"
  let s5 = t_put4(s4, 12, 99, 47, 97, 10) in       // "c/a\n"
  let s6 = t_check_err(s5, 24, 0, 16, 0) in
  // 25: forbidden tab indent "\tport:80\n" -> err=6
  let s7 = t_put4(s6, 0, 9, 112, 111, 114) in
  let s8 = t_put4(s7, 4, 116, 58, 56, 48) in
  let s9 = ints_set(s8, 8, 10) in
  let sa = t_check_err(s9, 25, 0, 9, 6) in
  // 26: path traversal "root:../x\n" -> err=11
  let sb = t_put4(sa, 0, 114, 111, 111, 116) in
  let sc = t_put4(sb, 4, 58, 46, 46, 47) in
  let sd = t_put2(sc, 8, 120, 10) in
  let se = t_check_err(sd, 26, 0, 10, 11) in
  // 27: missing ':' delimiter "host\n" -> err=8
  let sf = t_put4(se, 0, 104, 111, 115, 116) in
  let sg = ints_set(sf, 4, 10) in
  t_check_err(sg, 27, 0, 5, 8);

fn t_yaml_5_to_8(s: ints) -> ints =
  // 28: valid IDENT "host:srv_1.a\n" -> err=0
  let s0 = t_seed_schema(s, 1) in
  let s1 = t_cfg(s0, 3, 1, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 104, 111, 115, 116) in
  let s3 = t_put4(s2, 4, 58, 115, 114, 118) in
  let s4 = t_put4(s3, 8, 95, 49, 46, 97) in
  let s5 = ints_set(s4, 12, 10) in
  let s6 = t_check_err(s5, 28, 0, 13, 0) in
  // 29: invalid IDENT starting with digit "host:9a\n" -> err=11
  let s7 = t_put3(s6, 5, 57, 97, 10) in
  let s8 = t_check_err(s7, 29, 0, 8, 11) in
  // 30: unknown key allowed when flag bit2=4 -> err=0
  let s9 = t_seed_schema(s8, 0) in
  let sa = t_cfg(s9, 3, 1, 0, 5, 4) in
  let sb = t_put4(sa, 0, 120, 121, 58, 49) in
  let sc = ints_set(sb, 4, 10) in
  let sd = t_check_err(sc, 30, 0, 5, 0) in
  // 31: DEL byte 127 -> err=3
  let se = ints_set(sd, 3, 127) in
  t_check_err(se, 31, 0, 5, 3);

// TOML tests (8 checks: slots 32..39)
fn t_toml_1_to_4(s: ints) -> ints =
  // 32: valid TOML "[a]\nport=443\n" -> err=0
  let s0 = t_seed_schema(s, 2) in
  let s1 = t_cfg(s0, 4, 1, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 91, 97, 93, 10) in
  let s3 = t_put4(s2, 4, 112, 111, 114, 116) in
  let s4 = t_put4(s3, 8, 61, 52, 52, 51) in
  let s5 = ints_set(s4, 12, 10) in
  let s6 = t_check_err(s5, 32, 0, 13, 0) in
  // 33: valid negative INT "port=-7\n" -> err=0
  let s7 = t_put4(s6, 0, 112, 111, 114, 116) in
  let s8 = t_put4(s7, 4, 61, 45, 55, 10) in
  let s9 = t_check_err(s8, 33, 0, 8, 0) in
  // 34: invalid bare '-' INT "port=-\n" -> err=11
  let sa = t_put3(s9, 4, 61, 45, 10) in
  let sb = t_check_err(sa, 34, 0, 7, 11) in
  // 35: malformed section "[a\n" -> err=8
  let sc = t_put3(sb, 0, 91, 97, 10) in
  t_check_err(sc, 35, 0, 3, 8);

fn t_toml_5_to_8(s: ints) -> ints =
  // 36: valid FLAG "tls=yes\n" -> err=0
  let s0 = t_seed_schema(s, 4) in
  let s1 = t_cfg(s0, 4, 1, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 116, 108, 115, 61) in
  let s3 = t_put4(s2, 4, 121, 101, 115, 10) in
  let s4 = t_check_err(s3, 36, 0, 8, 0) in
  // 37: valid FLAG "tls=off\n" -> err=0
  let s5 = t_put4(s4, 4, 111, 102, 102, 10) in
  let s6 = t_check_err(s5, 37, 0, 8, 0) in
  // 38: invalid fmt=9 -> err=1
  let s7 = t_cfg(s6, 9, 1, 0, 1, 4) in
  let s8 = t_check_err(s7, 38, 0, 8, 1) in
  // 39: invalid nkeys=31 -> err=14
  let s9 = t_cfg(s8, 4, 1, 0, 1, 31) in
  t_check_err(s9, 39, 0, 8, 14);

// HCL tests (8 checks: slots 40..47)
fn t_hcl_1_to_4(s: ints) -> ints =
  // 40: valid HCL "s {\nport=80\n}\n" -> err=0
  let s0 = t_seed_schema(s, 2) in
  let s1 = t_cfg(s0, 5, 1, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 115, 32, 123, 10) in      // "s {\n"
  let s3 = t_put4(s2, 4, 112, 111, 114, 116) in    // "port"
  let s4 = t_put4(s3, 8, 61, 56, 48, 10) in        // "=80\n"
  let s5 = t_put2(s4, 12, 125, 10) in              // "}\n"
  let s6 = t_check_err(s5, 40, 0, 14, 0) in
  // 41: stray '}' -> err=13
  let s7 = t_check_err(s6, 41, 12, 2, 13) in
  // 42: comment mode both (# and ;) accepts ";x\nport=80\n" -> err=0
  let s8 = t_cfg(s7, 5, 3, 0, 1, 4) in
  let s9 = t_put3(s8, 0, 59, 120, 10) in
  let sa = t_put4(s9, 3, 112, 111, 114, 116) in
  let sb = t_put4(sa, 7, 61, 56, 48, 10) in
  let sc = t_check_err(sb, 42, 0, 11, 0) in
  // 43: comment mode # rejects ";x\n" -> err=8
  let sd = t_cfg(sc, 5, 1, 0, 1, 4) in
  t_check_err(sd, 43, 0, 11, 8);

fn t_hcl_5_to_8(s: ints) -> ints =
  // 44: valid quoted PATH "root=\"/var/ok\"\n" -> err=0
  let s0 = t_seed_schema(s, 8) in
  let s1 = t_cfg(s0, 5, 1, 0, 1, 4) in
  let s2 = t_put4(s1, 0, 114, 111, 111, 116) in    // "root"
  let s3 = t_put4(s2, 4, 61, 34, 47, 118) in       // "=\"/v"
  let s4 = t_put4(s3, 8, 97, 114, 47, 111) in      // "ar/o"
  let s5 = t_put3(s4, 12, 107, 34, 10) in          // "k\"\n"
  let s6 = t_check_err(s5, 44, 0, 15, 0) in
  // 45: duplicate key "tls=1\ntls=0\n" -> err=10
  let s7 = t_seed_schema(s6, 0) in
  let s8 = t_put4(s7, 0, 116, 108, 115, 61) in
  let s9 = t_put2(s8, 4, 49, 10) in
  let sa = t_put4(s9, 6, 116, 108, 115, 61) in
  let sb = t_put2(sa, 10, 48, 10) in
  let sc = t_check_err(sb, 45, 0, 12, 10) in
  // 46: any-EOL mode accepts LF -> err=0
  let sd = t_cfg(sc, 5, 1, 2, 1, 4) in
  let se = t_check_err(sd, 46, 0, 6, 0) in
  // 47: any-EOL mode rejects bare CR -> err=4
  let sf = ints_set(se, 5, 13) in
  t_check_err(sf, 47, 0, 6, 4);

fn run_schema_selftest_gate(s: ints) -> ints =
  let s0 = ints_set(s, 548, 0) in
  let s1 = t_part_a(s0) in
  let s2 = t_ini_1_to_4(s1) in
  let s3 = t_ini_5_to_8(s2) in
  let s4 = t_json_1_to_4(s3) in
  let s5 = t_json_5_to_8(s4) in
  let s6 = t_yaml_1_to_4(s5) in
  let s7 = t_yaml_5_to_8(s6) in
  let s8 = t_toml_1_to_4(s7) in
  let s9 = t_toml_5_to_8(s8) in
  let sa = t_hcl_1_to_4(s9) in
  t_hcl_5_to_8(sa);
