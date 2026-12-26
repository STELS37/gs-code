// Canonical GS Standard Library: std/json (ABI v1)
// Zero-libc dynamic RFC 8259 JSON parser, validator, tape AST navigator,
// and canonical serializer with compact agent-friendly line:col diagnostics.
// Preserves all original scalar contract helpers for std/json-integer and std/json-query.
import std/utf8

// ============================================================================
// 1. Scalar Contract Constants & Helpers (ABI v1, backward-compatible)
// ============================================================================

fn std_json_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn std_json_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn std_json_hex(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));

fn std_json_arena_words(node_count:int) -> int =
  16 + std_max(0, node_count) * 10;

// Status codes (header slot 0)

// Node kinds (node slot 0)

// Compact agent-friendly error reason codes (header slot 9)
// Pack/unpack 1-based (line, col) into a single i64 diagnostic scalar (20-bit col)
fn std_json_pack_line_col(line:int, col:int) -> int =
  (line * 1048576) + (col % 1048576);
fn std_json_diag_line(lc:int) -> int = lc / 1048576;
fn std_json_diag_col(lc:int) -> int = lc % 1048576;

// ============================================================================
// 2. Arena State Layout (16-word header + 10-word nodes)
// Header slots:
//   [0]  status        (1=ok, 2=malformed, 3=oom, 4=partial)
//   [1]  err_pos       (0-based byte offset; input_len on success)
//   [2]  node_count
//   [3]  open_parent   (-1 at root)
//   [4]  root          (-1 if none)
//   [5]  root_consumed (0 or 1)
//   [6]  lex_mode      (0=struct, 1=string, 2=escape, 3=hex, 4=number, 5=literal)
//   [7]  active_node
//   [8]  lex_state
//   [9]  err_code      (0..11 agent-friendly error reason)
//   [10] line          (1-based line number)
//   [11] col           (1-based column number)
//   [12] depth         (current container nesting depth)
//   [13] used_words    (16 + 10 * node_count)
//   [14] input_len
//   [15] validate_only (0=full tape AST, 1=verdict-only bounded reclaim)
//
// Node slots (at base = 16 + 10 * node):
//   [0] kind, [1] start, [2] end, [3] parent, [4] first_child,
//   [5] next_sibling, [6] last_child, [7] child_count, [8] state, [9] subtree_end
// ============================================================================
fn std_json_status(s:ints) -> int = ints_get(s, 0, 3);
fn std_json_err_pos(s:ints) -> int = ints_get(s, 1, 0);
fn std_json_count(s:ints) -> int = ints_get(s, 2, 0);
fn std_json_parent(s:ints) -> int = ints_get(s, 3, -1);
fn std_json_root(s:ints) -> int = ints_get(s, 4, -1);
fn std_json_mode(s:ints) -> int = ints_get(s, 6, 0);
fn std_json_active(s:ints) -> int = ints_get(s, 7, -1);
fn std_json_lstate(s:ints) -> int = ints_get(s, 8, 0);
fn std_json_err_code(s:ints) -> int = ints_get(s, 9, 0);
fn std_json_err_line(s:ints) -> int = ints_get(s, 10, 1);
fn std_json_err_col(s:ints) -> int = ints_get(s, 11, 1);
fn std_json_depth(s:ints) -> int = ints_get(s, 12, 0);
fn std_json_used(s:ints) -> int = ints_get(s, 13, 16);
fn std_json_input_len(s:ints) -> int = ints_get(s, 14, 0);
fn std_json_validate_only(s:ints) -> int = ints_get(s, 15, 0);

fn std_json_at(s:ints, node:int, slot:int) -> int =
  ints_get(s, 16 + 10 * node + slot, -1);
fn std_json_put(s:ints, node:int, slot:int, val:int) -> ints =
  ints_set(s, 16 + 10 * node + slot, val);

fn std_json_fail(s:ints, status:int, pos:int, code:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0, status), 1, pos), 2, 0), 3, -1), 4, -1), 6, 0), 9, code), 13, 16);

fn std_json_init(s:ints, n:int, validate_only:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0, 1), 1, n), 2, 0), 3, -1), 4, -1), 5, 0), 6, 0), 7, -1),
    8, 0), 9, 0), 10, 1), 11, 1), 12, 0), 13, 16), 14, n), 15, validate_only);

fn std_json_advance_lc(s:ints, c:int) -> ints =
  std_json_status(s) != 1 ? s :
  (c == 10 ? ints_set(ints_set(s, 10, std_json_err_line(s) + 1), 11, 1) :
  (c == 13 ? s : ints_set(s, 11, std_json_err_col(s) + 1)));

fn std_json_lex(s:ints, mode:int, node:int, state:int) -> ints =
  std_json_status(s) != 1 ? s :
  ints_set(ints_set(ints_set(s, 6, mode), 7, node), 8, state);

fn std_json_attach(s:ints, node:int, parent:int) -> ints =
  parent < 0 ? ints_set(s, 4, node) :
  let last = std_json_at(s, parent, 6) in
  let children = std_json_at(s, parent, 7) + 1 in
  let linked = last < 0 ? std_json_put(s, parent, 4, node) : std_json_put(s, last, 5, node) in
  std_json_put(std_json_put(linked, parent, 6, node), parent, 7, children);

fn std_json_alloc(s:ints, kind:int, pos:int) -> ints =
  let node = std_json_count(s) in
  let parent = std_json_parent(s) in
  16 + 10 * (node + 1) > ints_len(s) ? std_json_fail(s, 3, pos, 10) :
  let added = std_json_put(std_json_put(std_json_put(std_json_put(std_json_put(
              std_json_put(std_json_put(std_json_put(std_json_put(std_json_put(
    s, node, 0, kind), node, 1, pos), node, 2, -1), node, 3, parent), node, 4, -1),
    node, 5, -1), node, 6, -1), node, 7, 0), node, 8, 0), node, 9, -1) in
  std_json_attach(ints_set(ints_set(added, 2, node + 1), 13, 16 + 10 * (node + 1)), node, parent);

fn std_json_consumed(s:ints) -> ints =
  std_json_status(s) != 1 ? s :
  let parent = std_json_parent(s) in
  parent < 0 ? ints_set(s, 5, 1) : std_json_put(s, parent, 8, 3);

fn std_json_start(s:ints, kind:int, pos:int, mode:int, state:int) -> ints =
  let node = std_json_count(s) in
  std_json_lex(std_json_consumed(std_json_alloc(s, kind, pos)), mode, node, state);

fn std_json_open_enter(s:ints, pos:int) -> ints =
  std_json_status(s) != 1 ? s :
  let d = std_json_depth(s) + 1 in
  d > 64 ? std_json_fail(s, 2, pos, 11) :
  ints_set(ints_set(s, 3, std_json_active(s)), 12, d);

fn std_json_open(s:ints, kind:int, pos:int) -> ints =
  std_json_open_enter(std_json_start(s, kind, pos, 0, 0), pos);

fn std_json_key_enter(s:ints, node:int) -> ints =
  std_json_status(s) != 1 ? s :
  std_json_lex(std_json_put(s, std_json_parent(s), 8, 1), 1, node, 0);

fn std_json_key(s:ints, pos:int) -> ints =
  let node = std_json_count(s) in
  std_json_key_enter(std_json_alloc(s, 8, pos), node);

fn std_json_reclaim(s:ints) -> ints =
  std_json_validate_only(s) == 0 || std_json_status(s) != 1 ? s :
  let parent = std_json_parent(s) in
  let count = std_json_mode(s) != 0 ? (std_json_active(s) + 1) : (parent + 1) in
  let trimmed = ints_set(ints_set(ints_set(s, 2, count), 13, 16 + 10 * count), 4, -1) in
  parent < 0 ? trimmed :
  std_json_put(std_json_put(std_json_put(trimmed, parent, 4, -1), parent, 6, -1), parent, 7, 0);

fn std_json_done(s:ints, end:int) -> ints =
  std_json_status(s) != 1 ? s :
  let node = std_json_active(s) in
  let count = std_json_count(s) in
  std_json_reclaim(ints_set(std_json_put(std_json_put(s, node, 2, end), node, 9, count), 6, 0));

fn std_json_close(s:ints, pos:int) -> ints =
  let node = std_json_parent(s) in
  let count = std_json_count(s) in
  let parent = std_json_at(s, node, 3) in
  let d = std_json_depth(s) - 1 in
  std_json_reclaim(ints_set(ints_set(
    std_json_put(std_json_put(s, node, 2, pos + 1), node, 9, count),
    3, parent), 12, d < 0 ? 0 : d));

// ============================================================================
// 3. RFC 8259 Byte-by-Byte State Machine
// ============================================================================
fn std_json_value(s:ints, c:int, pos:int) -> ints =
  c == 123 ? std_json_open(s, 1, pos) :
  (c == 91 ? std_json_open(s, 2, pos) :
  (c == 34 ? std_json_start(s, 3, pos, 1, 0) :
  (c == 45 ? std_json_start(s, 4, pos, 4, 0) :
  (c == 48 ? std_json_start(s, 4, pos, 4, 1) :
  ((c >= 49 && c <= 57) ? std_json_start(s, 4, pos, 4, 2) :
  (c == 116 ? std_json_start(s, 5, pos, 5, 1) :
  (c == 102 ? std_json_start(s, 6, pos, 5, 1) :
  (c == 110 ? std_json_start(s, 7, pos, 5, 1) :
  std_json_fail(s, 2, pos, 1)))))))));

fn std_json_object(s:ints, c:int, pos:int, state:int) -> ints =
  (state == 0 || state == 4) ?
    (c == 34 ? std_json_key(s, pos) :
    ((state == 0 && c == 125) ? std_json_close(s, pos) :
    std_json_fail(s, 2, pos, 6))) :
  (state == 1 ?
    (c == 58 ? std_json_put(s, std_json_parent(s), 8, 2) :
    std_json_fail(s, 2, pos, 6)) :
  (state == 2 ? std_json_value(s, c, pos) :
  (c == 44 ? std_json_put(s, std_json_parent(s), 8, 4) :
  (c == 125 ? std_json_close(s, pos) :
  std_json_fail(s, 2, pos, 7)))));

fn std_json_array(s:ints, c:int, pos:int, state:int) -> ints =
  state == 0 ?
    (c == 93 ? std_json_close(s, pos) : std_json_value(s, c, pos)) :
  (state == 2 ? std_json_value(s, c, pos) :
  (c == 44 ? std_json_put(s, std_json_parent(s), 8, 2) :
  (c == 93 ? std_json_close(s, pos) :
  std_json_fail(s, 2, pos, 7))));

fn std_json_structural(s:ints, c:int, pos:int) -> ints =
  (std_json_status(s) != 1 || std_json_ws(c) == 1) ? s :
  let parent = std_json_parent(s) in
  parent < 0 ?
    (ints_get(s, 5, 0) == 0 ? std_json_value(s, c, pos) : std_json_fail(s, 2, pos, 8)) :
  let state = std_json_at(s, parent, 8) in
  std_json_at(s, parent, 0) == 1 ? std_json_object(s, c, pos, state) : std_json_array(s, c, pos, state);

fn std_json_escape_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;

fn std_json_escape_decode(c:int) -> int =
  (c == 34 || c == 92 || c == 47) ? c :
  (c == 98 ? 8 : (c == 102 ? 12 : (c == 110 ? 10 : (c == 114 ? 13 : (c == 116 ? 9 : -1)))));

fn std_json_string_byte(s:ints, c:int, pos:int) -> ints =
  c == 34 ? std_json_done(s, pos + 1) :
  (c == 92 ? ints_set(s, 6, 2) :
  ((c < 0 || c < 32 || c > 255) ? std_json_fail(s, 2, pos, 2) : s));

fn std_json_escape_byte(s:ints, c:int, pos:int) -> ints =
  c == 117 ? ints_set(ints_set(s, 6, 3), 8, 4) :
  (std_json_escape_ok(c) == 1 ? ints_set(s, 6, 1) :
  std_json_fail(s, 2, pos, 3));

fn std_json_hex_byte(s:ints, c:int, pos:int) -> ints =
  std_json_hex(c) < 0 ? std_json_fail(s, 2, pos, 3) :
  let rem = std_json_lstate(s) - 1 in
  ints_set(ints_set(s, 8, rem), 6, rem == 0 ? 1 : 3);

fn std_json_num_terminal(state:int) -> int =
  (state == 1 || state == 2 || state == 4 || state == 7) ? 1 : 0;

fn std_json_num_end(s:ints, c:int, pos:int) -> ints =
  std_json_structural(std_json_done(s, pos), c, pos);

fn std_json_number_byte(s:ints, c:int, pos:int) -> ints =
  let st = std_json_lstate(s) in
  st == 0 ?
    (c == 48 ? ints_set(s, 8, 1) :
    ((c >= 49 && c <= 57) ? ints_set(s, 8, 2) :
    std_json_fail(s, 2, pos, 4))) :
  ((st == 1 || st == 2) ?
    ((st == 1 && std_json_digit(c) == 1) ? std_json_fail(s, 2, pos, 4) :
    ((st == 2 && std_json_digit(c) == 1) ? s :
    (c == 46 ? ints_set(s, 8, 3) :
    ((c == 101 || c == 69) ? ints_set(s, 8, 5) :
    std_json_num_end(s, c, pos))))) :
  (st == 3 ?
    (std_json_digit(c) == 1 ? ints_set(s, 8, 4) : std_json_fail(s, 2, pos, 4)) :
  (st == 4 ?
    (std_json_digit(c) == 1 ? s :
    ((c == 101 || c == 69) ? ints_set(s, 8, 5) :
    std_json_num_end(s, c, pos))) :
  (st == 5 ?
    ((c == 43 || c == 45) ? ints_set(s, 8, 6) :
    (std_json_digit(c) == 1 ? ints_set(s, 8, 7) :
    std_json_fail(s, 2, pos, 4))) :
  (st == 6 ?
    (std_json_digit(c) == 1 ? ints_set(s, 8, 7) : std_json_fail(s, 2, pos, 4)) :
  (std_json_digit(c) == 1 ? s : std_json_num_end(s, c, pos)))))));

fn std_json_lit_char(kind:int, idx:int) -> int =
  kind == 5 ? (idx == 1 ? 114 : (idx == 2 ? 117 : 101)) :
  (kind == 6 ? (idx == 1 ? 97 : (idx == 2 ? 108 : (idx == 3 ? 115 : 101))) :
  (idx == 1 ? 117 : 108));

fn std_json_literal_byte(s:ints, c:int, pos:int) -> ints =
  let kind = std_json_at(s, std_json_active(s), 0) in
  let idx = std_json_lstate(s) in
  c != std_json_lit_char(kind, idx) ? std_json_fail(s, 2, pos, 5) :
  (idx + 1 == (kind == 6 ? 5 : 4) ? std_json_done(s, pos + 1) : ints_set(s, 8, idx + 1));

fn std_json_accept_byte(s:ints, c:int, pos:int) -> ints =
  std_json_status(s) != 1 ? s :
  let m = std_json_mode(s) in
  let next = m == 0 ? std_json_structural(s, c, pos) :
             (m == 1 ? std_json_string_byte(s, c, pos) :
             (m == 2 ? std_json_escape_byte(s, c, pos) :
             (m == 3 ? std_json_hex_byte(s, c, pos) :
             (m == 4 ? std_json_number_byte(s, c, pos) :
             std_json_literal_byte(s, c, pos))))) in
  std_json_advance_lc(next, c);

fn std_json_finish(s:ints, n:int) -> ints =
  std_json_status(s) != 1 ? s :
  let flushed = (std_json_mode(s) == 4 && std_json_num_terminal(std_json_lstate(s)) == 1) ?
    std_json_done(s, n) : s in
  std_json_status(flushed) != 1 ? flushed :
  (std_json_mode(flushed) != 0 ?
    std_json_fail(flushed, 2, n, std_json_mode(flushed) == 4 ? 4 : (std_json_mode(flushed) == 5 ? 5 : 2)) :
  ((std_json_parent(flushed) >= 0 || ints_get(flushed, 5, 0) != 1) ?
    std_json_fail(flushed, 2, n, 9) : flushed));

fn std_json_parse_step(s:ints, i:int, input:ints, n:int) -> ints =
  std_json_status(s) != 1 ? s :
  (i == n ? std_json_finish(s, n) : std_json_accept_byte(s, ints_get(input, i, -1), i));

// Parse full RFC 8259 JSON from word-per-byte input[0..n-1] into tape arena `s`.
fn std_json_parse(s:ints, input:ints, n:int) -> ints =
  ints_len(s) < 16 ? std_json_fail(s, 3, 0, 10) :
  ((n < 0 || n > ints_len(input)) ? std_json_fail(s, 2, 0, 9) :
  iterate(std_json_parse_step, n + 1, std_json_init(s, n, 0), input, n));

// Verdict-only RFC 8259 JSON validator (same engine, bounded O(depth) reclaim).
fn std_json_validate(s:ints, input:ints, n:int) -> ints =
  ints_len(s) < 16 ? std_json_fail(s, 3, 0, 10) :
  ((n < 0 || n > ints_len(input)) ? std_json_fail(s, 2, 0, 9) :
  iterate(std_json_parse_step, n + 1, std_json_init(s, n, 1), input, n));

// Compute 1-based line:col at byte offset `pos` in input[0..n-1] (packed scalar).
fn std_json_lc_step(lc:int, i:int, input:ints, pos:int) -> int =
  i >= pos ? lc :
  let line = std_json_diag_line(lc) in
  let col = std_json_diag_col(lc) in
  let c = ints_get(input, i, 0) in
  c == 10 ? std_json_pack_line_col(line + 1, 1) :
  (c == 13 ? lc : std_json_pack_line_col(line, col + 1));

fn std_json_line_col_at(input:ints, n:int, pos:int) -> int =
  let clamped = pos < 0 ? 0 : (pos > n ? n : pos) in
  iterate(std_json_lc_step, clamped, std_json_pack_line_col(1, 1), input, clamped);

// ============================================================================
// 4. Checked Tape AST Navigation
// ============================================================================
fn std_json_node_valid(s:ints, node:int) -> int =
  (std_json_status(s) == 1 && node >= 0 && node < std_json_count(s) && 16 + 10 * (node + 1) <= ints_len(s)) ? 1 : 0;

fn std_json_node_kind(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 0) : 0;
fn std_json_node_start(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 1) : -1;
fn std_json_node_end(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 2) : -1;
fn std_json_node_parent(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 3) : -1;
fn std_json_node_first(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 4) : -1;
fn std_json_node_next(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 5) : -1;
fn std_json_node_children(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 7) : 0;
fn std_json_node_subtree_end(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 9) : -1;

fn std_json_sibling_step(node:int, i:int, s:ints) -> int = std_json_node_next(s, node);

fn std_json_array_get(s:ints, node:int, index:int) -> int =
  (std_json_node_kind(s, node) != 2 || index < 0 || index >= std_json_node_children(s, node)) ? -1 :
  iterate(std_json_sibling_step, index, std_json_node_first(s, node), s);

fn std_json_object_key(s:ints, node:int, index:int) -> int =
  (std_json_node_kind(s, node) != 1 || index < 0 || 2 * index >= std_json_node_children(s, node)) ? -1 :
  iterate(std_json_sibling_step, 2 * index, std_json_node_first(s, node), s);

fn std_json_object_value(s:ints, node:int, index:int) -> int =
  std_json_node_next(s, std_json_object_key(s, node, index));

// ============================================================================
// 5. Dynamic Canonical JSON Serializer (out header: [0]=status, [1]=len, [2..]=bytes)
// ============================================================================
fn std_json_ser_init(out:ints) -> ints =
  ints_len(out) < 2 ? out : ints_set(ints_set(out, 0, 1), 1, 0);

fn std_json_ser_status(out:ints) -> int = std_json_status(out);
fn std_json_ser_len(out:ints) -> int = ints_get(out, 1, 0);

fn std_json_ser_byte(out:ints, b:int) -> ints =
  std_json_ser_status(out) != 1 ? out :
  let len = std_json_ser_len(out) in
  2 + len >= ints_len(out) ? ints_set(out, 0, 3) :
  ints_set(ints_set(out, 2 + len, b % 256), 1, len + 1);

fn std_json_hex_lower(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

fn std_json_ser_ctrl_escape(out:ints, c:int) -> ints =
  let b = c < 0 ? 0 : (c % 256) in
  std_json_ser_byte(
    std_json_ser_byte(
      std_json_ser_byte(
        std_json_ser_byte(
          std_json_ser_byte(
            std_json_ser_byte(out, 92),
          117),
        48),
      48),
    std_json_hex_lower(b / 16)),
  std_json_hex_lower(b % 16));

fn std_json_ser_escaped_byte(out:ints, c:int) -> ints =
  c == 34 ? std_json_ser_byte(std_json_ser_byte(out, 92), 34) :
  (c == 92 ? std_json_ser_byte(std_json_ser_byte(out, 92), 92) :
  (c == 8 ? std_json_ser_byte(std_json_ser_byte(out, 92), 98) :
  (c == 12 ? std_json_ser_byte(std_json_ser_byte(out, 92), 102) :
  (c == 10 ? std_json_ser_byte(std_json_ser_byte(out, 92), 110) :
  (c == 13 ? std_json_ser_byte(std_json_ser_byte(out, 92), 114) :
  (c == 9 ? std_json_ser_byte(std_json_ser_byte(out, 92), 116) :
  (c >= 0 && c < 32 ? std_json_ser_ctrl_escape(out, c) :
  std_json_ser_byte(out, c))))))));

fn std_json_ser_raw_str_step(out:ints, i:int, raw:ints, start:int) -> ints =
  std_json_ser_escaped_byte(out, ints_get(raw, start + i, 0));

fn std_json_ser_raw_string(out:ints, raw:ints, start:int, len:int) -> ints =
  len < 0 ? ints_set(out, 0, 2) :
  std_json_ser_byte(
    iterate(std_json_ser_raw_str_step, len, std_json_ser_byte(out, 34), raw, start),
    34);

fn std_json_ser_span_step(out:ints, i:int, input:ints, start:int) -> ints =
  std_json_ser_byte(out, ints_get(input, start + i, 0));

fn std_json_ser_span(out:ints, input:ints, start:int, end:int) -> ints =
  end < start ? ints_set(out, 0, 2) :
  iterate(std_json_ser_span_step, end - start, out, input, start);

// Iterative (zero-recursion) tape serializer state encoded inside out[0..1] + stack slots?
// Keep serializer state in caller-owned `out` with `cur` & `phase` passed via a tiny state:
// To stay 100% pure-GS with zero extra regions, use `out` directly with header slots:
//   [0]=status, [1]=len, [2]=cur_node, [3]=phase(0=enter,1=exit), [4..]=payload
// Wait: we keep the simpler public header [0]=status,[1]=len,[2..]=payload by tracking
// (cur_node, phase) inside two reserved words right? No — store packed cursor in `out`?
// Cleanest pure-GS API: separate `std_json_ser_emit_open`, `std_json_ser_emit_close`,
// `std_json_ser_walk` where `out` uses [0]=status, [1]=len, [2..]=payload, and we encode
// node traversal as a 2-step iterative pass with `std_json_ser_state` in `tape` slot 14? No,
// never mutate borrowed `tape`! Use a clean `out` header [0]=status,[1]=len,[2]=cur,[3]=phase,[4..]=bytes.
fn std_json_cser_init(out:ints, root:int) -> ints =
  ints_len(out) < 4 ? out :
  ints_set(ints_set(ints_set(ints_set(out, 0, 1), 1, 0), 2, root), 3, 0);

fn std_json_cser_byte(out:ints, b:int) -> ints =
  ints_get(out, 0, 3) != 1 ? out :
  let len = ints_get(out, 1, 0) in
  4 + len >= ints_len(out) ? ints_set(out, 0, 3) :
  ints_set(ints_set(out, 4 + len, b % 256), 1, len + 1);

fn std_json_cser_span_step(out:ints, i:int, input:ints, start:int) -> ints =
  std_json_cser_byte(out, ints_get(input, start + i, 0));

fn std_json_cser_span(out:ints, input:ints, start:int, end:int) -> ints =
  end < start ? ints_set(out, 0, 2) :
  iterate(std_json_cser_span_step, end - start, out, input, start);

fn std_json_cser_after(out:ints, tape:ints, node:int, stop_parent:int) -> ints =
  let parent = std_json_node_parent(tape, node) in
  let next = std_json_node_next(tape, node) in
  parent == stop_parent ? ints_set(ints_set(out, 2, -1), 3, 1) :
  (next >= 0 ?
    let sep = (std_json_node_kind(tape, parent) == 1 && std_json_node_kind(tape, node) == 8) ? 58 : 44 in
    ints_set(ints_set(std_json_cser_byte(out, sep), 2, next), 3, 0) :
  ints_set(ints_set(out, 2, parent), 3, 1));

fn std_json_cser_enter(out:ints, tape:ints, input:ints, node:int, stop_parent:int) -> ints =
  let k = std_json_node_kind(tape, node) in
  let first = std_json_node_first(tape, node) in
  k == 1 ?
    (first >= 0 ? ints_set(ints_set(std_json_cser_byte(out, 123), 2, first), 3, 0) :
    std_json_cser_after(std_json_cser_byte(std_json_cser_byte(out, 123), 125), tape, node, stop_parent)) :
  (k == 2 ?
    (first >= 0 ? ints_set(ints_set(std_json_cser_byte(out, 91), 2, first), 3, 0) :
    std_json_cser_after(std_json_cser_byte(std_json_cser_byte(out, 91), 93), tape, node, stop_parent)) :
  ((k == 3 || k == 4 || k == 5 || k == 6 || k == 7 || k == 8) ?
    std_json_cser_after(std_json_cser_span(out, input, std_json_node_start(tape, node), std_json_node_end(tape, node)),
      tape, node, stop_parent) :
  ints_set(out, 0, 2)));

fn std_json_cser_exit(out:ints, tape:ints, node:int, stop_parent:int) -> ints =
  let k = std_json_node_kind(tape, node) in
  let closed = std_json_cser_byte(out, k == 1 ? 125 : 93) in
  std_json_cser_after(closed, tape, node, stop_parent);

fn std_json_cser_step(out:ints, i:int, tape:ints, input:ints, stop_parent:int) -> ints =
  ints_get(out, 0, 3) != 1 || ints_get(out, 2, -1) < 0 ? out :
  let node = ints_get(out, 2, -1) in
  let phase = ints_get(out, 3, 0) in
  phase == 0 ? std_json_cser_enter(out, tape, input, node, stop_parent) :
               std_json_cser_exit(out, tape, node, stop_parent);

// Serialize any parsed tape subtree rooted at `root` into compact canonical JSON.
// Output layout in `out`: [0]=status (1=ok,2=err,3=oom), [1]=byte_len, [4..4+byte_len-1]=UTF-8 bytes.
fn std_json_serialize(out:ints, tape:ints, input:ints, root:int) -> ints =
  std_json_node_valid(tape, root) == 0 ? ints_set(out, 0, 2) :
  let steps = 2 * std_json_count(tape) + 2 in
  let stop_parent = std_json_node_parent(tape, root) in
  iterate(std_json_cser_step, steps, std_json_cser_init(out, root), tape, input, stop_parent);

// ============================================================================
// 6. RFC 8259 Scalar Validation Helpers (depth, escape, UTF-16 surrogates)
// ============================================================================
fn std_json_depth_ok(depth:int) -> int =
  (depth >= 0 && depth <= 64) ? 1 : 0;

fn std_json_is_valid_escape(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

fn std_json_is_high_surrogate(cp:int) -> int =
  (cp >= 55296 && cp <= 56319) ? 1 : 0;

fn std_json_is_low_surrogate(cp:int) -> int =
  (cp >= 56320 && cp <= 57343) ? 1 : 0;

fn std_json_surrogate_pair_ok(hi:int, lo:int) -> int =
  (std_json_is_high_surrogate(hi) == 1 && std_json_is_low_surrogate(lo) == 1) ? 1 : 0;

fn std_json_unescaped_char_ok(c:int) -> int =
  (c >= 32 && c != 34 && c != 92) ? 1 : 0;

// ============================================================================

// 7. Single-Region Streaming Byte-Stream Validator (RFC 8259, zero-libc)

// ============================================================================

// Region ABI (>= 2048 i32 words):

//   s[0..1023]   : parser state/tape (O(depth) in validate_only=1 mode, max 656 words)

//                  Result header: s[0]=status (1=ok,2=malformed,3=oom), s[1]=err_pos,

//                                 s[9]=err_code, s[10]=err_line, s[11]=err_col, s[12]=depth

//   s[in_off..]  : input bytes (in_off >= 1024, 0 <= in_len <= ints_len(s) - in_off)

fn std_json_stream_step(s:ints, i:int, in_off:int, in_len:int) -> ints =

  std_json_status(s) != 1 ? s :

  (i == in_len ? std_json_finish(s, in_len) : std_json_accept_byte(s, ints_get(s, in_off + i, -1), i));



fn std_json_stream_validate_run(s:ints, in_off:int, in_len:int) -> ints =

  ints_len(s) < 2048 ? std_json_fail(s, 3, 0, 10) :

  ((in_off < 1024 || in_len < 0 || in_off + in_len > ints_len(s)) ? std_json_fail(s, 2, 0, 9) :

  iterate(std_json_stream_step, in_len + 1, std_json_init(s, in_len, 1), in_off, in_len));

// --- Mission 4.2: zero-copy ByteSlice JSON bounds & max-nesting-depth validator ---
// Packed state integer: (depth << 16) | (in_str << 8) | (esc << 4) | err_flag
// err codes: 0=ok, 1=depth exceeded, 2=unmatched closer, 3=unclosed string/container, 4=bad arg.
effect(mmap)
fn std_json_bs_step(st:int, i:int, ptr:int, len:int, max_depth:int) -> int =
  let err = st & 15 in
  err != 0 ? st :
  let depth = (st >> 16) & 65535 in
  let in_str = (st >> 8) & 1 in
  let esc = (st >> 4) & 1 in
  let c = bslice_read_u8(ptr, len, i) in
  c < 0 ? 4 :
  in_str == 1 ? (
    esc == 1 ? ((depth << 16) | 256) :
    c == 92 ? ((depth << 16) | 256 | 16) :
    c == 34 ? (depth << 16) :
    c < 32 ? 4 :
    st
  ) : (
    c == 34 ? ((depth << 16) | 256) :
    (c == 123 || c == 91) ? (depth + 1 > max_depth ? 1 : ((depth + 1) << 16)) :
    (c == 125 || c == 93) ? (depth == 0 ? 2 : ((depth - 1) << 16)) :
    st
  );

effect(mmap)
fn std_json_bslice_validate_depth(ptr:int, len:int, max_depth:int) -> int =
  (ptr <= 0 || len <= 0 || max_depth <= 0 || max_depth > 1024) ? (0 - 4) :
  let st = iterate(std_json_bs_step, len, 0, ptr, len, max_depth) in
  let err = st & 15 in
  err != 0 ? (0 - err) :
  (((st >> 16) & 65535) != 0 || ((st >> 8) & 1) != 0) ? (0 - 3) : 0;
