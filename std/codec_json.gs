import "std/slice.gs"
// Consolidated pure-GS domain module: std/codec_json.gs
// Members: std/json-integer.gs, std/json-query.gs, std/json.gs, std/json_io.gs, std/json_patch.gs, std/json_pointer.gs, std/validate.gs
import "std/binary.gs"

// === begin std/json-integer.gs ===
// Canonical GS Standard Library: std/json-integer (ABI v1)
// Scalar contract facade matching src/selfhost/json-integer.gs (no duplicated engine).

/// Decimal digit-count prefilter only (19 digits can still overflow signed i64).
fn std_jint_fits_i64(digits:int) -> int =
  (digits > 0 && digits <= 19) ? 1 : 0;
// === end std/json-integer.gs ===

// === begin std/json-query.gs ===
// Canonical GS Standard Library: std/json-query (ABI v1)
// Dynamic zero-libc JSON object/array query & duplicate-key helpers built directly
// on top of the canonical dynamic tape AST in std/json.gs (no duplicated engine).
// Preserves all original scalar contract helpers for backward compatibility.

// ============================================================================
// 1. Scalar Contract Helpers (ABI v1, backward-compatible)
// ============================================================================
/// [JSON codec] std jquery valid depth. Params: (depth). Returns: int (negative/non-zero signals contract error).
fn std_jquery_valid_depth(depth:int) -> int =
  (depth >= 0 && depth <= 32) ? 1 : 0;

// ============================================================================
// 2. Dynamic Tape Query Helpers (word-per-byte input & key buffers)
// ============================================================================
/// [JSON codec] std jquery node is kind. Params: (tape, node, kind). Returns: int (negative/non-zero signals contract error).
fn std_jquery_node_is_kind(tape:ints, node:int, kind:int) -> int =
  std_json_node_kind(tape, node) == kind ? 1 : 0;

/// [JSON codec] std jquery array len. Params: (tape, arr_node). Returns: int (negative/non-zero signals contract error).
fn std_jquery_array_len(tape:ints, arr_node:int) -> int =
  std_json_node_kind(tape, arr_node) == 2 ?
    std_json_node_children(tape, arr_node) : -1;

/// [JSON codec] std jquery array elem. Params: (tape, arr_node, idx). Returns: int (negative/non-zero signals contract error).
fn std_jquery_array_elem(tape:ints, arr_node:int, idx:int) -> int =
  std_json_array_get(tape, arr_node, idx);

/// [JSON codec] std jquery key span eq step. Params: (eq, i, input, start, key). Returns: int (negative/non-zero signals contract error).
fn std_jquery_key_span_eq_step(eq:int, i:int, input:ints, start:int, key:ints) -> int =
  eq == 0 ? 0 : (ints_get(input, start + i, -1) == ints_get(key, i, -2) ? 1 : 0);

// Compare a parsed JSON key node (quoted span input[start..end)) with unquoted raw key[0..key_len).
/// [JSON codec] std jquery key eq. Params: (tape, input, key_node, key, key_len). Returns: int (negative/non-zero signals contract error).
fn std_jquery_key_eq(tape:ints, input:ints, key_node:int, key:ints, key_len:int) -> int =
  std_json_node_kind(tape, key_node) != 8 ? 0 :
  let start = std_json_node_start(tape, key_node) + 1 in
  let end = std_json_node_end(tape, key_node) - 1 in
  (end < start || end - start != key_len || key_len < 0) ? 0 :
  iterate(std_jquery_key_span_eq_step, key_len, 1, input, start, key);

// Compare two parsed JSON key nodes in the same input buffer by exact raw byte span.
/// [JSON codec] std jquery key node eq step. Params: (eq, i, input, s1, s2). Returns: int (negative/non-zero signals contract error).
fn std_jquery_key_node_eq_step(eq:int, i:int, input:ints, s1:int, s2:int) -> int =
  eq == 0 ? 0 : (ints_get(input, s1 + i, -1) == ints_get(input, s2 + i, -2) ? 1 : 0);

/// [JSON codec] std jquery key nodes eq. Params: (tape, input, k1, k2). Returns: int (negative/non-zero signals contract error).
fn std_jquery_key_nodes_eq(tape:ints, input:ints, k1:int, k2:int) -> int =
  let s1 = std_json_node_start(tape, k1) in
  let e1 = std_json_node_end(tape, k1) in
  let s2 = std_json_node_start(tape, k2) in
  let e2 = std_json_node_end(tape, k2) in
  let len1 = e1 - s1 in
  (len1 < 0 || len1 != e2 - s2) ? 0 :
  iterate(std_jquery_key_node_eq_step, len1, 1, input, s1, s2);

// Search object `obj_node` for member `key[0..key_len)`.
// Returns value node index or -1 if missing. mode=0 -> first match, mode=1 -> last match.
/// [JSON codec] std jquery find step. Params: (best, i, tape, input, obj_node, key, key_len, last_wins). Returns: int (negative/non-zero signals contract error).
fn std_jquery_find_step(best:int, i:int, tape:ints, input:ints, obj_node:int, key:ints, key_len:int, last_wins:int) -> int =
  let k = std_json_object_key(tape, obj_node, i) in
  k < 0 ? best :
  (std_jquery_key_eq(tape, input, k, key, key_len) == 0 ? best :
  ((best >= 0 && last_wins == 0) ? best : std_json_node_next(tape, k)));

/// [JSON codec] std jquery object find. Params: (tape, input, obj_node, key, key_len, last_wins). Returns: int (negative/non-zero signals contract error).
fn std_jquery_object_find(tape:ints, input:ints, obj_node:int, key:ints, key_len:int, last_wins:int) -> int =
  std_json_node_kind(tape, obj_node) != 1 ? -1 :
  let pairs = std_json_node_children(tape, obj_node) / 2 in
  iterate(std_jquery_find_step, pairs, -1, tape, input, obj_node, key, key_len, last_wins);

/// [JSON codec] std jquery object find first. Params: (tape, input, obj_node, key, key_len). Returns: int (negative/non-zero signals contract error).
fn std_jquery_object_find_first(tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  std_jquery_object_find(tape, input, obj_node, key, key_len, 0);

/// [JSON codec] std jquery object find last. Params: (tape, input, obj_node, key, key_len). Returns: int (negative/non-zero signals contract error).
fn std_jquery_object_find_last(tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  std_jquery_object_find(tape, input, obj_node, key, key_len, 1);

// Count exact matches of `key[0..key_len)` inside `obj_node`.
/// [JSON codec] std jquery count step. Params: (acc, i, tape, input, obj_node, key, key_len). Returns: int (negative/non-zero signals contract error).
fn std_jquery_count_step(acc:int, i:int, tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  let k = std_json_object_key(tape, obj_node, i) in
  k < 0 ? acc : (acc + std_jquery_key_eq(tape, input, k, key, key_len));

/// [JSON codec] std jquery object count key. Params: (tape, input, obj_node, key, key_len). Returns: int (negative/non-zero signals contract error).
fn std_jquery_object_count_key(tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  std_json_node_kind(tape, obj_node) != 1 ? 0 :
  let pairs = std_json_node_children(tape, obj_node) / 2 in
  iterate(std_jquery_count_step, pairs, 0, tape, input, obj_node, key, key_len);

// Detect whether an object node contains any duplicate keys (1=dup, 0=unique).
/// [JSON codec] std jquery dup inner. Params: (found, j, tape, input, obj_node, k1, i). Returns: int (negative/non-zero signals contract error).
fn std_jquery_dup_inner(found:int, j:int, tape:ints, input:ints, obj_node:int, k1:int, i:int) -> int =
  found == 1 || j <= i ? found :
  let k2 = std_json_object_key(tape, obj_node, j) in
  k2 < 0 ? found : std_jquery_key_nodes_eq(tape, input, k1, k2);

/// [JSON codec] std jquery dup outer. Params: (found, i, tape, input, obj_node, pairs). Returns: int (negative/non-zero signals contract error).
fn std_jquery_dup_outer(found:int, i:int, tape:ints, input:ints, obj_node:int, pairs:int) -> int =
  found == 1 ? 1 :
  let k1 = std_json_object_key(tape, obj_node, i) in
  k1 < 0 ? 0 :
  iterate(std_jquery_dup_inner, pairs, 0, tape, input, obj_node, k1, i);

/// [JSON codec] std jquery object has dup. Params: (tape, input, obj_node). Returns: int (negative/non-zero signals contract error).
fn std_jquery_object_has_dup(tape:ints, input:ints, obj_node:int) -> int =
  std_json_node_kind(tape, obj_node) != 1 ? 0 :
  let pairs = std_json_node_children(tape, obj_node) / 2 in
  pairs <= 1 ? 0 :
  iterate(std_jquery_dup_outer, pairs, 0, tape, input, obj_node, pairs);
// === end std/json-query.gs ===

// === begin std/json.gs ===
// Canonical GS Standard Library: std/json (ABI v1)
// Zero-libc dynamic RFC 8259 JSON parser, validator, tape AST navigator,
// and canonical serializer with compact agent-friendly line:col diagnostics.
// Preserves all original scalar contract helpers for std/json-integer and std/json-query.
import "std/unicode_text.gs"

// ============================================================================
// 1. Scalar Contract Constants & Helpers (ABI v1, backward-compatible)
// ============================================================================

/// Return 1 only for JSON ASCII whitespace SP/HTAB/LF/CR (32/9/10/13), otherwise 0 for every signed integer.
/// This is a byte-value predicate, not a Unicode whitespace property or an error code.
fn std_json_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Return 1 for ASCII digits 0-9 (48..57), otherwise 0 for every signed integer; these are predicate values.
fn std_json_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

/// Return decoded hexadecimal nibble 0..15 for ASCII 0-9, A-F or a-f; return -1 for every other signed integer.
/// Nonzero nibble values are valid data, not status codes.
fn std_json_hex(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));

/// [JSON codec] std json arena words. Params: (node_count). Returns: int (negative/non-zero signals contract error).
fn std_json_arena_words(node_count:int) -> int =
  16 + std_max(0, node_count) * 10;

// Status codes (header slot 0)

// Node kinds (node slot 0)

// Compact agent-friendly error reason codes (header slot 9)
// Pack/unpack 1-based (line, col) into a single i64 diagnostic scalar (20-bit col)
/// [JSON codec] std json pack line col. Params: (line, col). Returns: int (negative/non-zero signals contract error).
fn std_json_pack_line_col(line:int, col:int) -> int =
  (line * 1048576) + (col % 1048576);
/// [JSON codec] std json diag line. Params: (lc). Returns: int (negative/non-zero signals contract error).
fn std_json_diag_line(lc:int) -> int = lc / 1048576;
/// [JSON codec] std json diag col. Params: (lc). Returns: int (negative/non-zero signals contract error).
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
/// Read JSON header status slot 0, or 3 if that slot is absent. Declared header codes: 1=ok/active, 2=malformed, 3=capacity/OOM, 4=partial.
/// This raw accessor returns the stored value without validating the header; status 1 alone does not establish that parsing has finished.
fn std_json_status(s:ints) -> int = ints_get(s, 0, 3);
/// Read header slot 1: the zero-based input byte offset of a parse error; a successful complete parse stores the declared input length in bytes.
/// Return 0 when the slot is absent. The initialized or in-progress state also stores the input length, so inspect status and parse stage.
fn std_json_err_pos(s:ints) -> int = ints_get(s, 1, 0);
/// Read the current JSON tape node count from header slot 2, or 0 if absent. Full parsing counts allocated tape nodes, including keys and containers.
/// Verdict-only validation may reclaim nodes, and parse failure clears the count; this is not a byte length or a total count of all encountered nodes.
fn std_json_count(s:ints) -> int = ints_get(s, 2, 0);
/// Read the current open-parent zero-based tape node index from header slot 3; -1 denotes no open parent or an absent slot.
/// This is a raw header accessor, not a node-validity check. After a successful complete parse there is no open parent.
fn std_json_parent(s:ints) -> int = ints_get(s, 3, -1);
/// Read the root zero-based tape node index from header slot 4; -1 denotes no root or an absent slot. Index 0 is a valid root.
/// Verdict-only validation and parse failure can clear the root. This raw header accessor does not validate a stored node index.
fn std_json_root(s:ints) -> int = ints_get(s, 4, -1);
/// [JSON codec] std json mode. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_mode(s:ints) -> int = ints_get(s, 6, 0);
/// [JSON codec] std json active. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_active(s:ints) -> int = ints_get(s, 7, -1);
/// [JSON codec] std json lstate. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_lstate(s:ints) -> int = ints_get(s, 8, 0);
/// [JSON codec] std json err code. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_err_code(s:ints) -> int = ints_get(s, 9, 0);
/// [JSON codec] std json err line. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_err_line(s:ints) -> int = ints_get(s, 10, 1);
/// [JSON codec] std json err col. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_err_col(s:ints) -> int = ints_get(s, 11, 1);
/// [JSON codec] std json depth. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_depth(s:ints) -> int = ints_get(s, 12, 0);
/// [JSON codec] std json used. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_used(s:ints) -> int = ints_get(s, 13, 16);
/// [JSON codec] std json input len. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_input_len(s:ints) -> int = ints_get(s, 14, 0);
/// [JSON codec] std json validate only. Params: (s). Returns: int (negative/non-zero signals contract error).
fn std_json_validate_only(s:ints) -> int = ints_get(s, 15, 0);

/// [JSON codec] std json at. Params: (s, node, slot). Returns: int (negative/non-zero signals contract error).
fn std_json_at(s:ints, node:int, slot:int) -> int =
  ints_get(s, 16 + 10 * node + slot, -1);
/// [JSON codec] std json put. Params: (s, node, slot, val). Returns: ints (fail-closed on invalid input).
fn std_json_put(s:ints, node:int, slot:int, val:int) -> ints =
  ints_set(s, 16 + 10 * node + slot, val);

/// [JSON codec] std json fail. Params: (s, status, pos, code). Returns: ints (fail-closed on invalid input).
fn std_json_fail(s:ints, status:int, pos:int, code:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0, status), 1, pos), 2, 0), 3, -1), 4, -1), 6, 0), 9, code), 13, 16);

/// [JSON codec] std json init. Params: (s, n, validate_only). Returns: ints (fail-closed on invalid input).
fn std_json_init(s:ints, n:int, validate_only:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0, 1), 1, n), 2, 0), 3, -1), 4, -1), 5, 0), 6, 0), 7, -1),
    8, 0), 9, 0), 10, 1), 11, 1), 12, 0), 13, 16), 14, n), 15, validate_only);

/// [JSON codec] std json advance lc. Params: (s, c). Returns: ints (fail-closed on invalid input).
fn std_json_advance_lc(s:ints, c:int) -> ints =
  std_json_status(s) != 1 ? s :
  (c == 10 ? ints_set(ints_set(s, 10, std_json_err_line(s) + 1), 11, 1) :
  (c == 13 ? s : ints_set(s, 11, std_json_err_col(s) + 1)));

/// [JSON codec] std json lex. Params: (s, mode, node, state). Returns: ints (fail-closed on invalid input).
fn std_json_lex(s:ints, mode:int, node:int, state:int) -> ints =
  std_json_status(s) != 1 ? s :
  ints_set(ints_set(ints_set(s, 6, mode), 7, node), 8, state);

/// [JSON codec] std json attach. Params: (s, node, parent). Returns: ints (fail-closed on invalid input).
fn std_json_attach(s:ints, node:int, parent:int) -> ints =
  parent < 0 ? ints_set(s, 4, node) :
  let last = std_json_at(s, parent, 6) in
  let children = std_json_at(s, parent, 7) + 1 in
  let linked = last < 0 ? std_json_put(s, parent, 4, node) : std_json_put(s, last, 5, node) in
  std_json_put(std_json_put(linked, parent, 6, node), parent, 7, children);

/// [JSON codec] std json alloc. Params: (s, kind, pos). Returns: ints (fail-closed on invalid input).
fn std_json_alloc(s:ints, kind:int, pos:int) -> ints =
  let node = std_json_count(s) in
  let parent = std_json_parent(s) in
  16 + 10 * (node + 1) > ints_len(s) ? std_json_fail(s, 3, pos, 10) :
  let added = std_json_put(std_json_put(std_json_put(std_json_put(std_json_put(
              std_json_put(std_json_put(std_json_put(std_json_put(std_json_put(
    s, node, 0, kind), node, 1, pos), node, 2, -1), node, 3, parent), node, 4, -1),
    node, 5, -1), node, 6, -1), node, 7, 0), node, 8, 0), node, 9, -1) in
  std_json_attach(ints_set(ints_set(added, 2, node + 1), 13, 16 + 10 * (node + 1)), node, parent);

/// [JSON codec] std json consumed. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_json_consumed(s:ints) -> ints =
  std_json_status(s) != 1 ? s :
  let parent = std_json_parent(s) in
  parent < 0 ? ints_set(s, 5, 1) : std_json_put(s, parent, 8, 3);

/// [JSON codec] std json start. Params: (s, kind, pos, mode, state). Returns: ints (fail-closed on invalid input).
fn std_json_start(s:ints, kind:int, pos:int, mode:int, state:int) -> ints =
  let node = std_json_count(s) in
  std_json_lex(std_json_consumed(std_json_alloc(s, kind, pos)), mode, node, state);

/// [JSON codec] std json open enter. Params: (s, pos). Returns: ints (fail-closed on invalid input).
fn std_json_open_enter(s:ints, pos:int) -> ints =
  std_json_status(s) != 1 ? s :
  let d = std_json_depth(s) + 1 in
  d > 64 ? std_json_fail(s, 2, pos, 11) :
  ints_set(ints_set(s, 3, std_json_active(s)), 12, d);

/// [JSON codec] std json open. Params: (s, kind, pos). Returns: ints (fail-closed on invalid input).
fn std_json_open(s:ints, kind:int, pos:int) -> ints =
  std_json_open_enter(std_json_start(s, kind, pos, 0, 0), pos);

/// [JSON codec] std json key enter. Params: (s, node). Returns: ints (fail-closed on invalid input).
fn std_json_key_enter(s:ints, node:int) -> ints =
  std_json_status(s) != 1 ? s :
  std_json_lex(std_json_put(s, std_json_parent(s), 8, 1), 1, node, 0);

/// [JSON codec] std json key. Params: (s, pos). Returns: ints (fail-closed on invalid input).
fn std_json_key(s:ints, pos:int) -> ints =
  let node = std_json_count(s) in
  std_json_key_enter(std_json_alloc(s, 8, pos), node);

/// [JSON codec] std json reclaim. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_json_reclaim(s:ints) -> ints =
  std_json_validate_only(s) == 0 || std_json_status(s) != 1 ? s :
  let parent = std_json_parent(s) in
  let count = std_json_mode(s) != 0 ? (std_json_active(s) + 1) : (parent + 1) in
  let trimmed = ints_set(ints_set(ints_set(s, 2, count), 13, 16 + 10 * count), 4, -1) in
  parent < 0 ? trimmed :
  std_json_put(std_json_put(std_json_put(trimmed, parent, 4, -1), parent, 6, -1), parent, 7, 0);

/// [JSON codec] std json done. Params: (s, end). Returns: ints (fail-closed on invalid input).
fn std_json_done(s:ints, end:int) -> ints =
  std_json_status(s) != 1 ? s :
  let node = std_json_active(s) in
  let count = std_json_count(s) in
  std_json_reclaim(ints_set(std_json_put(std_json_put(s, node, 2, end), node, 9, count), 6, 0));

/// [JSON codec] std json close. Params: (s, pos). Returns: ints (fail-closed on invalid input).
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
/// [JSON codec] std json value. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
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

/// [JSON codec] std json object. Params: (s, c, pos, state). Returns: ints (fail-closed on invalid input).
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

/// [JSON codec] std json array. Params: (s, c, pos, state). Returns: ints (fail-closed on invalid input).
fn std_json_array(s:ints, c:int, pos:int, state:int) -> ints =
  state == 0 ?
    (c == 93 ? std_json_close(s, pos) : std_json_value(s, c, pos)) :
  (state == 2 ? std_json_value(s, c, pos) :
  (c == 44 ? std_json_put(s, std_json_parent(s), 8, 2) :
  (c == 93 ? std_json_close(s, pos) :
  std_json_fail(s, 2, pos, 7))));

/// [JSON codec] std json structural. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
fn std_json_structural(s:ints, c:int, pos:int) -> ints =
  (std_json_status(s) != 1 || std_json_ws(c) == 1) ? s :
  let parent = std_json_parent(s) in
  parent < 0 ?
    (ints_get(s, 5, 0) == 0 ? std_json_value(s, c, pos) : std_json_fail(s, 2, pos, 8)) :
  let state = std_json_at(s, parent, 8) in
  std_json_at(s, parent, 0) == 1 ? std_json_object(s, c, pos, state) : std_json_array(s, c, pos, state);

/// [JSON codec] std json escape ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_json_escape_ok(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;

/// [JSON codec] std json escape decode. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_json_escape_decode(c:int) -> int =
  (c == 34 || c == 92 || c == 47) ? c :
  (c == 98 ? 8 : (c == 102 ? 12 : (c == 110 ? 10 : (c == 114 ? 13 : (c == 116 ? 9 : -1)))));

/// [JSON codec] std json string byte. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
fn std_json_string_byte(s:ints, c:int, pos:int) -> ints =
  c == 34 ? std_json_done(s, pos + 1) :
  (c == 92 ? ints_set(s, 6, 2) :
  ((c < 0 || c < 32 || c > 255) ? std_json_fail(s, 2, pos, 2) : s));

/// [JSON codec] std json escape byte. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
fn std_json_escape_byte(s:ints, c:int, pos:int) -> ints =
  c == 117 ? ints_set(ints_set(s, 6, 3), 8, 4) :
  (std_json_escape_ok(c) == 1 ? ints_set(s, 6, 1) :
  std_json_fail(s, 2, pos, 3));

/// [JSON codec] std json hex byte. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
fn std_json_hex_byte(s:ints, c:int, pos:int) -> ints =
  std_json_hex(c) < 0 ? std_json_fail(s, 2, pos, 3) :
  let rem = std_json_lstate(s) - 1 in
  ints_set(ints_set(s, 8, rem), 6, rem == 0 ? 1 : 3);

/// [JSON codec] std json num terminal. Params: (state). Returns: int (negative/non-zero signals contract error).
fn std_json_num_terminal(state:int) -> int =
  (state == 1 || state == 2 || state == 4 || state == 7) ? 1 : 0;

/// [JSON codec] std json num end. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
fn std_json_num_end(s:ints, c:int, pos:int) -> ints =
  std_json_structural(std_json_done(s, pos), c, pos);

/// [JSON codec] std json number byte. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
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

/// [JSON codec] std json lit char. Params: (kind, idx). Returns: int (negative/non-zero signals contract error).
fn std_json_lit_char(kind:int, idx:int) -> int =
  kind == 5 ? (idx == 1 ? 114 : (idx == 2 ? 117 : 101)) :
  (kind == 6 ? (idx == 1 ? 97 : (idx == 2 ? 108 : (idx == 3 ? 115 : 101))) :
  (idx == 1 ? 117 : 108));

/// [JSON codec] std json literal byte. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
fn std_json_literal_byte(s:ints, c:int, pos:int) -> ints =
  let kind = std_json_at(s, std_json_active(s), 0) in
  let idx = std_json_lstate(s) in
  c != std_json_lit_char(kind, idx) ? std_json_fail(s, 2, pos, 5) :
  (idx + 1 == (kind == 6 ? 5 : 4) ? std_json_done(s, pos + 1) : ints_set(s, 8, idx + 1));

/// [JSON codec] std json accept byte. Params: (s, c, pos). Returns: ints (fail-closed on invalid input).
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

/// [JSON codec] std json finish. Params: (s, n). Returns: ints (fail-closed on invalid input).
fn std_json_finish(s:ints, n:int) -> ints =
  std_json_status(s) != 1 ? s :
  let flushed = (std_json_mode(s) == 4 && std_json_num_terminal(std_json_lstate(s)) == 1) ?
    std_json_done(s, n) : s in
  std_json_status(flushed) != 1 ? flushed :
  (std_json_mode(flushed) != 0 ?
    std_json_fail(flushed, 2, n, std_json_mode(flushed) == 4 ? 4 : (std_json_mode(flushed) == 5 ? 5 : 2)) :
  ((std_json_parent(flushed) >= 0 || ints_get(flushed, 5, 0) != 1) ?
    std_json_fail(flushed, 2, n, 9) : flushed));

/// [JSON codec] std json parse step. Params: (s, i, input, n). Returns: ints (fail-closed on invalid input).
fn std_json_parse_step(s:ints, i:int, input:ints, n:int) -> ints =
  std_json_status(s) != 1 ? s :
  (i == n ? std_json_finish(s, n) : std_json_accept_byte(s, ints_get(input, i, -1), i));

// Parse full RFC 8259 JSON from word-per-byte input[0..n-1] into tape arena `s`.
/// [JSON codec] std json parse. Params: (s, input, n). Returns: ints (fail-closed on invalid input).
fn std_json_parse(s:ints, input:ints, n:int) -> ints =
  ints_len(s) < 16 ? std_json_fail(s, 3, 0, 10) :
  ((n < 0 || n > ints_len(input)) ? std_json_fail(s, 2, 0, 9) :
  iterate(std_json_parse_step, n + 1, std_json_init(s, n, 0), input, n));

// Verdict-only RFC 8259 JSON validator (same engine, bounded O(depth) reclaim).
/// [JSON codec] std json validate. Params: (s, input, n). Returns: ints (fail-closed on invalid input).
fn std_json_validate(s:ints, input:ints, n:int) -> ints =
  ints_len(s) < 16 ? std_json_fail(s, 3, 0, 10) :
  ((n < 0 || n > ints_len(input)) ? std_json_fail(s, 2, 0, 9) :
  iterate(std_json_parse_step, n + 1, std_json_init(s, n, 1), input, n));

// Compute 1-based line:col at byte offset `pos` in input[0..n-1] (packed scalar).
/// [JSON codec] std json lc step. Params: (lc, i, input, pos). Returns: int (negative/non-zero signals contract error).
fn std_json_lc_step(lc:int, i:int, input:ints, pos:int) -> int =
  i >= pos ? lc :
  let line = std_json_diag_line(lc) in
  let col = std_json_diag_col(lc) in
  let c = ints_get(input, i, 0) in
  c == 10 ? std_json_pack_line_col(line + 1, 1) :
  (c == 13 ? lc : std_json_pack_line_col(line, col + 1));

/// [JSON codec] std json line col at. Params: (input, n, pos). Returns: int (negative/non-zero signals contract error).
fn std_json_line_col_at(input:ints, n:int, pos:int) -> int =
  let clamped = pos < 0 ? 0 : (pos > n ? n : pos) in
  iterate(std_json_lc_step, clamped, std_json_pack_line_col(1, 1), input, clamped);

// ============================================================================
// 4. Checked Tape AST Navigation
// ============================================================================
/// [JSON codec] std json node valid. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_valid(s:ints, node:int) -> int =
  (std_json_status(s) == 1 && node >= 0 && node < std_json_count(s) && 16 + 10 * (node + 1) <= ints_len(s)) ? 1 : 0;

/// [JSON codec] std json node kind. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_kind(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 0) : 0;
/// [JSON codec] std json node start. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_start(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 1) : -1;
/// [JSON codec] std json node end. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_end(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 2) : -1;
/// [JSON codec] std json node parent. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_parent(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 3) : -1;
/// [JSON codec] std json node first. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_first(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 4) : -1;
/// [JSON codec] std json node next. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_next(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 5) : -1;
/// [JSON codec] std json node children. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_children(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 7) : 0;
/// [JSON codec] std json node subtree end. Params: (s, node). Returns: int (negative/non-zero signals contract error).
fn std_json_node_subtree_end(s:ints, node:int) -> int = std_json_node_valid(s, node) == 1 ? std_json_at(s, node, 9) : -1;

/// [JSON codec] std json sibling step. Params: (node, i, s). Returns: int (negative/non-zero signals contract error).
fn std_json_sibling_step(node:int, i:int, s:ints) -> int = std_json_node_next(s, node);

/// [JSON codec] std json array get. Params: (s, node, index). Returns: int (negative/non-zero signals contract error).
fn std_json_array_get(s:ints, node:int, index:int) -> int =
  (std_json_node_kind(s, node) != 2 || index < 0 || index >= std_json_node_children(s, node)) ? -1 :
  iterate(std_json_sibling_step, index, std_json_node_first(s, node), s);

/// [JSON codec] std json object key. Params: (s, node, index). Returns: int (negative/non-zero signals contract error).
fn std_json_object_key(s:ints, node:int, index:int) -> int =
  (std_json_node_kind(s, node) != 1 || index < 0 || 2 * index >= std_json_node_children(s, node)) ? -1 :
  iterate(std_json_sibling_step, 2 * index, std_json_node_first(s, node), s);

/// [JSON codec] std json object value. Params: (s, node, index). Returns: int (negative/non-zero signals contract error).
fn std_json_object_value(s:ints, node:int, index:int) -> int =
  std_json_node_next(s, std_json_object_key(s, node, index));

// ============================================================================
// 5. Dynamic Canonical JSON Serializer (out header: [0]=status, [1]=len, [2..]=bytes)
// ============================================================================
/// [JSON codec] std json ser init. Params: (out). Returns: ints (fail-closed on invalid input).
fn std_json_ser_init(out:ints) -> ints =
  ints_len(out) < 2 ? out : ints_set(ints_set(out, 0, 1), 1, 0);

/// [JSON codec] std json ser status. Params: (out). Returns: int (negative/non-zero signals contract error).
fn std_json_ser_status(out:ints) -> int = std_json_status(out);
/// [JSON codec] std json ser len. Params: (out). Returns: int (negative/non-zero signals contract error).
fn std_json_ser_len(out:ints) -> int = ints_get(out, 1, 0);

/// [JSON codec] std json ser byte. Params: (out, b). Returns: ints (fail-closed on invalid input).
fn std_json_ser_byte(out:ints, b:int) -> ints =
  std_json_ser_status(out) != 1 ? out :
  let len = std_json_ser_len(out) in
  2 + len >= ints_len(out) ? ints_set(out, 0, 3) :
  ints_set(ints_set(out, 2 + len, b % 256), 1, len + 1);


/// [JSON codec] std json ser ctrl escape. Params: (out, c). Returns: ints (fail-closed on invalid input).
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
    bslice_hex_dig_lc(b / 16)),
  bslice_hex_dig_lc(b % 16));

/// [JSON codec] std json ser escaped byte. Params: (out, c). Returns: ints (fail-closed on invalid input).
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

/// [JSON codec] std json ser raw str step. Params: (out, i, raw, start). Returns: ints (fail-closed on invalid input).
fn std_json_ser_raw_str_step(out:ints, i:int, raw:ints, start:int) -> ints =
  std_json_ser_escaped_byte(out, ints_get(raw, start + i, 0));

/// [JSON codec] std json ser raw string. Params: (out, raw, start, len). Returns: ints (fail-closed on invalid input).
fn std_json_ser_raw_string(out:ints, raw:ints, start:int, len:int) -> ints =
  len < 0 ? ints_set(out, 0, 2) :
  std_json_ser_byte(
    iterate(std_json_ser_raw_str_step, len, std_json_ser_byte(out, 34), raw, start),
    34);

/// [JSON codec] std json ser span step. Params: (out, i, input, start). Returns: ints (fail-closed on invalid input).
fn std_json_ser_span_step(out:ints, i:int, input:ints, start:int) -> ints =
  std_json_ser_byte(out, ints_get(input, start + i, 0));

/// [JSON codec] std json ser span. Params: (out, input, start, end). Returns: ints (fail-closed on invalid input).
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
/// [JSON codec] std json cser init. Params: (out, root). Returns: ints (fail-closed on invalid input).
fn std_json_cser_init(out:ints, root:int) -> ints =
  ints_len(out) < 4 ? out :
  ints_set(ints_set(ints_set(ints_set(out, 0, 1), 1, 0), 2, root), 3, 0);

/// [JSON codec] std json cser byte. Params: (out, b). Returns: ints (fail-closed on invalid input).
fn std_json_cser_byte(out:ints, b:int) -> ints =
  ints_get(out, 0, 3) != 1 ? out :
  let len = ints_get(out, 1, 0) in
  4 + len >= ints_len(out) ? ints_set(out, 0, 3) :
  ints_set(ints_set(out, 4 + len, b % 256), 1, len + 1);

/// [JSON codec] std json cser span step. Params: (out, i, input, start). Returns: ints (fail-closed on invalid input).
fn std_json_cser_span_step(out:ints, i:int, input:ints, start:int) -> ints =
  std_json_cser_byte(out, ints_get(input, start + i, 0));

/// [JSON codec] std json cser span. Params: (out, input, start, end). Returns: ints (fail-closed on invalid input).
fn std_json_cser_span(out:ints, input:ints, start:int, end:int) -> ints =
  end < start ? ints_set(out, 0, 2) :
  iterate(std_json_cser_span_step, end - start, out, input, start);

/// [JSON codec] std json cser after. Params: (out, tape, node, stop_parent). Returns: ints (fail-closed on invalid input).
fn std_json_cser_after(out:ints, tape:ints, node:int, stop_parent:int) -> ints =
  let parent = std_json_node_parent(tape, node) in
  let next = std_json_node_next(tape, node) in
  parent == stop_parent ? ints_set(ints_set(out, 2, -1), 3, 1) :
  (next >= 0 ?
    let sep = (std_json_node_kind(tape, parent) == 1 && std_json_node_kind(tape, node) == 8) ? 58 : 44 in
    ints_set(ints_set(std_json_cser_byte(out, sep), 2, next), 3, 0) :
  ints_set(ints_set(out, 2, parent), 3, 1));

/// [JSON codec] std json cser enter. Params: (out, tape, input, node, stop_parent). Returns: ints (fail-closed on invalid input).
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

/// [JSON codec] std json cser exit. Params: (out, tape, node, stop_parent). Returns: ints (fail-closed on invalid input).
fn std_json_cser_exit(out:ints, tape:ints, node:int, stop_parent:int) -> ints =
  let k = std_json_node_kind(tape, node) in
  let closed = std_json_cser_byte(out, k == 1 ? 125 : 93) in
  std_json_cser_after(closed, tape, node, stop_parent);

/// [JSON codec] std json cser step. Params: (out, i, tape, input, stop_parent). Returns: ints (fail-closed on invalid input).
fn std_json_cser_step(out:ints, i:int, tape:ints, input:ints, stop_parent:int) -> ints =
  ints_get(out, 0, 3) != 1 || ints_get(out, 2, -1) < 0 ? out :
  let node = ints_get(out, 2, -1) in
  let phase = ints_get(out, 3, 0) in
  phase == 0 ? std_json_cser_enter(out, tape, input, node, stop_parent) :
               std_json_cser_exit(out, tape, node, stop_parent);

// Serialize any parsed tape subtree rooted at `root` into compact canonical JSON.
// Output layout in `out`: [0]=status (1=ok,2=err,3=oom), [1]=byte_len, [4..4+byte_len-1]=UTF-8 bytes.
/// [JSON codec] std json serialize. Params: (out, tape, input, root). Returns: ints (fail-closed on invalid input).
fn std_json_serialize(out:ints, tape:ints, input:ints, root:int) -> ints =
  std_json_node_valid(tape, root) == 0 ? ints_set(out, 0, 2) :
  let steps = 2 * std_json_count(tape) + 2 in
  let stop_parent = std_json_node_parent(tape, root) in
  iterate(std_json_cser_step, steps, std_json_cser_init(out, root), tape, input, stop_parent);

// ============================================================================
// 6. RFC 8259 Scalar Validation Helpers (depth, escape, UTF-16 surrogates)
// ============================================================================
/// [JSON codec] std json depth ok. Params: (depth). Returns: int (negative/non-zero signals contract error).
fn std_json_depth_ok(depth:int) -> int =
  (depth >= 0 && depth <= 64) ? 1 : 0;

/// [JSON codec] std json is valid escape. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_json_is_valid_escape(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

/// JSON compatibility wrapper; return 1 for a UTF-16 high surrogate, otherwise 0.
fn std_json_is_high_surrogate(cp:int) -> int = utf16_is_high_surrogate(cp);

/// JSON compatibility wrapper; return 1 for a UTF-16 low surrogate, otherwise 0.
fn std_json_is_low_surrogate(cp:int) -> int = utf16_is_low_surrogate(cp);

/// [JSON codec] std json surrogate pair ok. Params: (hi, lo). Returns: int (negative/non-zero signals contract error).
fn std_json_surrogate_pair_ok(hi:int, lo:int) -> int =
  (std_json_is_high_surrogate(hi) == 1 && std_json_is_low_surrogate(lo) == 1) ? 1 : 0;

/// [JSON codec] std json unescaped char ok. Params: (c). Returns: int (negative/non-zero signals contract error).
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

/// [JSON codec] std json stream step. Params: (s, i, in_off, in_len). Returns: ints (fail-closed on invalid input).
fn std_json_stream_step(s:ints, i:int, in_off:int, in_len:int) -> ints =

  std_json_status(s) != 1 ? s :

  (i == in_len ? std_json_finish(s, in_len) : std_json_accept_byte(s, ints_get(s, in_off + i, -1), i));



/// [JSON codec] std json stream validate run. Params: (s, in_off, in_len). Returns: ints (fail-closed on invalid input).
fn std_json_stream_validate_run(s:ints, in_off:int, in_len:int) -> ints =

  ints_len(s) < 2048 ? std_json_fail(s, 3, 0, 10) :

  ((in_off < 1024 || in_len < 0 || in_off + in_len > ints_len(s)) ? std_json_fail(s, 2, 0, 9) :

  iterate(std_json_stream_step, in_len + 1, std_json_init(s, in_len, 1), in_off, in_len));

// --- Mission 4.2: zero-copy ByteSlice JSON bounds & max-nesting-depth validator ---
// Packed state integer: (depth << 16) | (in_str << 8) | (esc << 4) | err_flag
// err codes: 0=ok, 1=depth exceeded, 2=unmatched closer, 3=unclosed string/container, 4=bad arg.
effect(mmap)
/// [JSON codec] std json bs step. Params: (st, i, ptr, len, max_depth). Returns: int (negative/non-zero signals contract error).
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
/// [JSON codec] std json bs fast step. Params: (st, _i, ptr, len, max_depth). Returns: int (packed pos<<32 | depth<<16 | flags).
fn std_json_bs_fast_step(st:int, _i:int, ptr:int, len:int, max_depth:int) -> int =
  let err = st & 15 in
  err != 0 ? st :
  let pos = st >> 32 in
  pos >= len ? st :
  let depth = (st >> 16) & 65535 in
  let in_str = (st >> 8) & 1 in
  let esc = (st >> 4) & 1 in
  in_str == 1 ? (
    esc == 1 ?
      (let p1 = pos + 1 in
       (p1 << 32) | (depth << 16) | 256) :
      (let np = std_json_skip_str_u64(ptr, len, pos) in
       np >= len ? ((np << 32) | (depth << 16) | 256) :
       let c = buf_byte(ptr, np) in
       c == 92 ? (((np + 1) << 32) | (depth << 16) | 256 | 16) :
       c == 34 ? (((np + 1) << 32) | (depth << 16)) : 4)
  ) : (
    let np = std_json_skip_ws_u64(ptr, len, pos) in
    np >= len ? ((np << 32) | (depth << 16)) :
    let c = buf_byte(ptr, np) in
    c == 34 ? (((np + 1) << 32) | (depth << 16) | 256) :
    (c == 123 || c == 91) ? (depth + 1 > max_depth ? 1 : (((np + 1) << 32) | ((depth + 1) << 16))) :
    (c == 125 || c == 93) ? (depth == 0 ? 2 : (((np + 1) << 32) | ((depth - 1) << 16))) :
    (((np + 1) << 32) | (depth << 16))
  );

effect(mmap)
/// [JSON codec] std json bs run4. Params: (st, ptr, len, max_depth). Returns: int.
fn std_json_bs_run4(st:int, ptr:int, len:int, max_depth:int) -> int =
  ((st & 15) != 0 || (st >> 32) >= len) ? st :
  let s1 = std_json_bs_fast_step(st, 0, ptr, len, max_depth) in
  ((s1 & 15) != 0 || (s1 >> 32) >= len) ? s1 :
  let s2 = std_json_bs_fast_step(s1, 0, ptr, len, max_depth) in
  ((s2 & 15) != 0 || (s2 >> 32) >= len) ? s2 :
  let s3 = std_json_bs_fast_step(s2, 0, ptr, len, max_depth) in
  ((s3 & 15) != 0 || (s3 >> 32) >= len) ? s3 :
  std_json_bs_fast_step(s3, 0, ptr, len, max_depth);

effect(mmap)
/// [JSON codec] std json bs run16. Params: (st, ptr, len, max_depth). Returns: int.
fn std_json_bs_run16(st:int, ptr:int, len:int, max_depth:int) -> int =
  ((st & 15) != 0 || (st >> 32) >= len) ? st :
  let s1 = std_json_bs_run4(st, ptr, len, max_depth) in
  ((s1 & 15) != 0 || (s1 >> 32) >= len) ? s1 :
  let s2 = std_json_bs_run4(s1, ptr, len, max_depth) in
  ((s2 & 15) != 0 || (s2 >> 32) >= len) ? s2 :
  let s3 = std_json_bs_run4(s2, ptr, len, max_depth) in
  ((s3 & 15) != 0 || (s3 >> 32) >= len) ? s3 :
  std_json_bs_run4(s3, ptr, len, max_depth);

effect(mmap)
/// [JSON codec] std json bs run64. Params: (st, ptr, len, max_depth). Returns: int.
fn std_json_bs_run64(st:int, ptr:int, len:int, max_depth:int) -> int =
  ((st & 15) != 0 || (st >> 32) >= len) ? st :
  let s1 = std_json_bs_run16(st, ptr, len, max_depth) in
  ((s1 & 15) != 0 || (s1 >> 32) >= len) ? s1 :
  let s2 = std_json_bs_run16(s1, ptr, len, max_depth) in
  ((s2 & 15) != 0 || (s2 >> 32) >= len) ? s2 :
  let s3 = std_json_bs_run16(s2, ptr, len, max_depth) in
  ((s3 & 15) != 0 || (s3 >> 32) >= len) ? s3 :
  std_json_bs_run16(s3, ptr, len, max_depth);

effect(mmap)
/// [JSON codec] std json bs chunk64. Params: (st, _i, ptr, len, max_depth). Returns: int.
fn std_json_bs_chunk64(st:int, _i:int, ptr:int, len:int, max_depth:int) -> int =
  ((st & 15) != 0 || (st >> 32) >= len) ? st :
  std_json_bs_run64(st, ptr, len, max_depth);

effect(mmap)
/// [JSON codec] std json bslice validate depth. Params: (ptr, len, max_depth). Returns: int (negative/non-zero signals contract error).
fn std_json_bslice_validate_depth(ptr:int, len:int, max_depth:int) -> int =
  (ptr <= 0 || len <= 0 || max_depth <= 0 || max_depth > 1024) ? (0 - 4) :
  let chunks = (len + 63) >> 6 in
  let st = iterate(std_json_bs_chunk64, chunks, 0, ptr, len, max_depth) in
  let err = st & 15 in
  err != 0 ? (0 - err) :
  (((st >> 16) & 65535) != 0 || ((st >> 8) & 1) != 0) ? (0 - 3) : 0;

effect(mmap)
/// [JSON codec] std json skip ws8 step. Params: (st, _i, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_ws8_step(st:int, _i:int, ptr:int, len:int) -> int =
  let stop = st >> 32 in
  let pos = st & 4294967295 in
  (stop != 0 || pos >= len) ? (pos | (1 << 32)) :
  (pos + 8 <= len ?
    (let w = buf_u64(ptr, pos) in
     w == 2314885530818453536 ? (pos + 8) :
     let x0 = w ^ 2314885530818453536 in
     let x1 = w ^ 651061555542690057 in
     let x2 = w ^ 723401728380766730 in
     let x3 = w ^ 940422246894996749 in
     let m = ((x0 + 9187201950435737471) | x0) &
             ((x1 + 9187201950435737471) | x1) &
             ((x2 + 9187201950435737471) | x2) &
             ((x3 + 9187201950435737471) | x3) in
     ((w | m) & -9187201950435737472) == 0 ? (pos + 8) :
     (std_json_ws(buf_byte(ptr, pos)) == 1 ? (pos + 1) : (pos | (1 << 32)))) :
    (std_json_ws(buf_byte(ptr, pos)) == 1 ? (pos + 1) : (pos | (1 << 32))));

effect(mmap)
/// [JSON codec] std json skip ws tail step. Params: (st, _i, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_ws_tail_step(st:int, _i:int, ptr:int, len:int) -> int =
  let stop = st >> 32 in
  let pos = st & 4294967295 in
  (stop != 0 || pos >= len) ? (pos | (1 << 32)) :
  (std_json_ws(buf_byte(ptr, pos)) == 1 ? (pos + 1) : (pos | (1 << 32)));

effect(mmap)
/// [JSON codec] std json skip ws8 r8. Params: (st, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_ws8_r8(st:int, ptr:int, len:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = std_json_skip_ws8_step(st, 0, ptr, len) in (s1 >> 32) != 0 ? s1 :
  let s2 = std_json_skip_ws8_step(s1, 0, ptr, len) in (s2 >> 32) != 0 ? s2 :
  let s3 = std_json_skip_ws8_step(s2, 0, ptr, len) in (s3 >> 32) != 0 ? s3 :
  let s4 = std_json_skip_ws8_step(s3, 0, ptr, len) in (s4 >> 32) != 0 ? s4 :
  let s5 = std_json_skip_ws8_step(s4, 0, ptr, len) in (s5 >> 32) != 0 ? s5 :
  let s6 = std_json_skip_ws8_step(s5, 0, ptr, len) in (s6 >> 32) != 0 ? s6 :
  let s7 = std_json_skip_ws8_step(s6, 0, ptr, len) in (s7 >> 32) != 0 ? s7 :
  std_json_skip_ws8_step(s7, 0, ptr, len);

effect(mmap)
/// [JSON codec] std json skip ws8 r64. Params: (st, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_ws8_r64(st:int, ptr:int, len:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = std_json_skip_ws8_r8(st, ptr, len) in (s1 >> 32) != 0 ? s1 :
  let s2 = std_json_skip_ws8_r8(s1, ptr, len) in (s2 >> 32) != 0 ? s2 :
  let s3 = std_json_skip_ws8_r8(s2, ptr, len) in (s3 >> 32) != 0 ? s3 :
  let s4 = std_json_skip_ws8_r8(s3, ptr, len) in (s4 >> 32) != 0 ? s4 :
  let s5 = std_json_skip_ws8_r8(s4, ptr, len) in (s5 >> 32) != 0 ? s5 :
  let s6 = std_json_skip_ws8_r8(s5, ptr, len) in (s6 >> 32) != 0 ? s6 :
  let s7 = std_json_skip_ws8_r8(s6, ptr, len) in (s7 >> 32) != 0 ? s7 :
  std_json_skip_ws8_r8(s7, ptr, len);

effect(mmap)
/// [JSON codec] std json skip ws8 chunk64. Params: (st, _i, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_ws8_chunk64(st:int, _i:int, ptr:int, len:int) -> int =
  (st >> 32) != 0 ? st : std_json_skip_ws8_r64(st, ptr, len);

effect(mmap)
/// [JSON codec] std json skip ws u64. Params: (ptr, len, pos). Returns: int (first non-ws offset or len).
fn std_json_skip_ws_u64(ptr:int, len:int, pos:int) -> int =
  (ptr <= 0 || pos >= len) ? len :
  let start = pos < 0 ? 0 : pos in
  let wsteps = (len - start) >> 3 in
  let c512 = (wsteps + 63) >> 6 in
  let st1 = c512 > 0 ? iterate(std_json_skip_ws8_chunk64, c512, start, ptr, len) : start in
  let p1 = st1 & 4294967295 in
  (p1 >= len || std_json_ws(buf_byte(ptr, p1)) == 0) ? p1 :
  (iterate(std_json_skip_ws_tail_step, 8, p1, ptr, len) & 4294967295);

effect(mmap)
/// [JSON codec] std json skip str8 step. Params: (st, _i, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_str8_step(st:int, _i:int, ptr:int, len:int) -> int =
  let stop = st >> 32 in
  let pos = st & 4294967295 in
  (stop != 0 || pos >= len) ? (pos | (1 << 32)) :
  (pos + 8 <= len ?
    (let w = buf_u64(ptr, pos) in
     let xq = w ^ 2459565876494606882 in
     let xb = w ^ 6655295901103053916 in
     let m = ((xq - 72340172838076673) & (xq ^ -1)) |
             ((xb - 72340172838076673) & (xb ^ -1)) |
             ((w - 2314885530818453536) & (w ^ -1)) in
     (m & -9187201950435737472) != 0 ? (pos | (1 << 32)) : (pos + 8)) :
    (pos | (1 << 32)));

effect(mmap)
/// [JSON codec] std json skip str tail step. Params: (st, _i, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_str_tail_step(st:int, _i:int, ptr:int, len:int) -> int =
  let stop = st >> 32 in
  let pos = st & 4294967295 in
  (stop != 0 || pos >= len) ? (pos | (1 << 32)) :
  (let c = buf_byte(ptr, pos) in
   (c == 34 || c == 92 || c < 32) ? (pos | (1 << 32)) : (pos + 1));

effect(mmap)
/// [JSON codec] std json skip str8 r8. Params: (st, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_str8_r8(st:int, ptr:int, len:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = std_json_skip_str8_step(st, 0, ptr, len) in (s1 >> 32) != 0 ? s1 :
  let s2 = std_json_skip_str8_step(s1, 0, ptr, len) in (s2 >> 32) != 0 ? s2 :
  let s3 = std_json_skip_str8_step(s2, 0, ptr, len) in (s3 >> 32) != 0 ? s3 :
  let s4 = std_json_skip_str8_step(s3, 0, ptr, len) in (s4 >> 32) != 0 ? s4 :
  let s5 = std_json_skip_str8_step(s4, 0, ptr, len) in (s5 >> 32) != 0 ? s5 :
  let s6 = std_json_skip_str8_step(s5, 0, ptr, len) in (s6 >> 32) != 0 ? s6 :
  let s7 = std_json_skip_str8_step(s6, 0, ptr, len) in (s7 >> 32) != 0 ? s7 :
  std_json_skip_str8_step(s7, 0, ptr, len);

effect(mmap)
/// [JSON codec] std json skip str8 r64. Params: (st, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_str8_r64(st:int, ptr:int, len:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = std_json_skip_str8_r8(st, ptr, len) in (s1 >> 32) != 0 ? s1 :
  let s2 = std_json_skip_str8_r8(s1, ptr, len) in (s2 >> 32) != 0 ? s2 :
  let s3 = std_json_skip_str8_r8(s2, ptr, len) in (s3 >> 32) != 0 ? s3 :
  let s4 = std_json_skip_str8_r8(s3, ptr, len) in (s4 >> 32) != 0 ? s4 :
  let s5 = std_json_skip_str8_r8(s4, ptr, len) in (s5 >> 32) != 0 ? s5 :
  let s6 = std_json_skip_str8_r8(s5, ptr, len) in (s6 >> 32) != 0 ? s6 :
  let s7 = std_json_skip_str8_r8(s6, ptr, len) in (s7 >> 32) != 0 ? s7 :
  std_json_skip_str8_r8(s7, ptr, len);

effect(mmap)
/// [JSON codec] std json skip str8 chunk64. Params: (st, _i, ptr, len). Returns: int (packed stop<<32 | pos).
fn std_json_skip_str8_chunk64(st:int, _i:int, ptr:int, len:int) -> int =
  (st >> 32) != 0 ? st : std_json_skip_str8_r64(st, ptr, len);

effect(mmap)
/// [JSON codec] std json skip str u64. Params: (ptr, len, pos). Returns: int (first quote/backslash/ctrl offset or len).
fn std_json_skip_str_u64(ptr:int, len:int, pos:int) -> int =
  (ptr <= 0 || pos >= len) ? len :
  let start = pos < 0 ? 0 : pos in
  let wsteps = (len - start) >> 3 in
  let c512 = (wsteps + 63) >> 6 in
  let st1 = c512 > 0 ? iterate(std_json_skip_str8_chunk64, c512, start, ptr, len) : start in
  let p1 = st1 & 4294967295 in
  iterate(std_json_skip_str_tail_step, 8, p1, ptr, len) & 4294967295;
// === end std/json.gs ===

// === begin std/json_io.gs ===
// std/json_io.gs — std/kit Layer 2 JSON: json_get_str / json_get_i64 over Slice{ptr,len}
// and streaming JsonWriter (jw_kv_str, jw_kv_i64) over StrBuf.
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

effect(mmap)
/// [JSON codec] j key match s. Params: (bp, i, scr). Returns: int (negative/non-zero signals contract error).
fn j_key_match_s(bp:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 16) != 0 ? 0 :
    let key = k_get_u64_le(scr, 8) in
    let kc = kb(key, i) in
    kc == 0 ?
      (kb(bp, i) == 34 && kb(bp, i + 1) == 58 ?
        let _o = k_put_u32_le(scr, 20, i + 2) in k_put_u32_le(scr, 16, 1 + (_o & 0)) :
        k_put_u32_le(scr, 16, 2)) :
    kb(bp, i) != kc ? k_put_u32_le(scr, 16, 2) : 0 in
  bp + (_u & 0);

effect(mmap)
/// [JSON codec] j find key s. Params: (b, i, scr). Returns: int (negative/non-zero signals contract error).
fn j_find_key_s(b:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 4294967295 ? 0 :
    let len = k_get_u32_le(scr, 4) in
    i + 3 >= len ? 0 :
    kb(b, i) != 34 ? 0 :
    let _a = k_put_u32_le(scr, 16, 0) in
    let _it = iterate(j_key_match_s, len - i, b + i + 1, scr + (_a & 0)) in
    k_get_u32_le(scr, 16 + (_it & 0)) == 1 ?
      k_put_u32_le(scr, 0, i + 1 + k_get_u32_le(scr, 20)) : 0 in
  b + (_u & 0);

effect(mmap)
/// [JSON codec] j klen b step. Params: (st, _i, key). Returns: int (packed stop<<32 | pos).
fn j_klen_b_step(st:int, _i:int, key:int) -> int =
  (st >> 32) != 0 ? st :
  let pos = st & 4294967295 in
  buf_byte(key, pos) == 0 ? (pos | (1 << 32)) : (pos + 1);

effect(mmap)
/// [JSON codec] j klen r8. Params: (st, _i, key). Returns: int (packed stop<<32 | pos).
fn j_klen_r8(st:int, _i:int, key:int) -> int =
  (st >> 32) != 0 ? st :
  let s1 = j_klen_b_step(st, 0, key) in (s1 >> 32) != 0 ? s1 :
  let s2 = j_klen_b_step(s1, 0, key) in (s2 >> 32) != 0 ? s2 :
  let s3 = j_klen_b_step(s2, 0, key) in (s3 >> 32) != 0 ? s3 :
  let s4 = j_klen_b_step(s3, 0, key) in (s4 >> 32) != 0 ? s4 :
  let s5 = j_klen_b_step(s4, 0, key) in (s5 >> 32) != 0 ? s5 :
  let s6 = j_klen_b_step(s5, 0, key) in (s6 >> 32) != 0 ? s6 :
  let s7 = j_klen_b_step(s6, 0, key) in (s7 >> 32) != 0 ? s7 :
  j_klen_b_step(s7, 0, key);

effect(mmap)
/// [JSON codec] j kmatch b s. Params: (ok, i, bp, key). Returns: int (1 if matched, else 0).
fn j_kmatch_b_s(ok:int, i:int, bp:int, key:int) -> int =
  ok == 0 ? 0 : (buf_byte(bp, i) == buf_byte(key, i) ? 1 : 0);

effect(mmap)
/// [JSON codec] j kmatch at. Params: (b, q, len, key, klen). Returns: int (1 if matched, else 0).
fn j_kmatch_at(b:int, q:int, len:int, key:int, klen:int) -> int =
  q + klen + 2 >= len ? 0 :
  (buf_byte(b, q + 1 + klen) != 34 || buf_byte(b, q + 2 + klen) != 58) ? 0 :
  klen == 0 ? 1 :
  (klen >= 8 ?
    (buf_u64(b, q + 1) != buf_u64(key, 0) ? 0 :
     (klen == 8 ? 1 : iterate(j_kmatch_b_s, klen - 8, 1, b + q + 9, key + 8))) :
    iterate(j_kmatch_b_s, klen, 1, b + q + 1, key));

effect(mmap)
/// [JSON codec] j find key swar step. Params: (st, _i, b, scr). Returns: int (packed stop<<50 | esc<<49 | in_str<<48 | depth<<32 | pos). Matches top-level (depth==1) unescaped object keys only; skips string literals including backslash escapes and nested objects/arrays.
fn j_find_key_swar_step(st:int, _i:int, b:int, scr:int) -> int =
  (st >> 50) != 0 ? st :
  let pos = st & 4294967295 in
  let depth = (st >> 32) & 65535 in
  let in_str = (st >> 48) & 1 in
  let esc = (st >> 49) & 1 in
  let len = k_get_u32_le(scr, 4) in
  pos >= len ? (st | (1 << 50)) :
  in_str == 1 ?
    (esc == 1 ? ((pos + 1) | (depth << 32) | (1 << 48)) :
    (pos + 8 <= len &&
     std_swar_has_byte(buf_u64(b, pos), 2459565876494606882) == 0 &&
     std_swar_has_byte(buf_u64(b, pos), 6655295901103053916) == 0 ?
      ((pos + 8) | (depth << 32) | (1 << 48)) :
    let c = buf_byte(b, pos) in
    c == 92 ? ((pos + 1) | (depth << 32) | (1 << 48) | (1 << 49)) :
    c == 34 ? ((pos + 1) | (depth << 32)) :
    ((pos + 1) | (depth << 32) | (1 << 48)))) :
  let c = buf_byte(b, pos) in
  (c == 123 || c == 91) ?
    (depth >= 65535 ? (st | (1 << 50)) : ((pos + 1) | ((depth + 1) << 32))) :
  (c == 125 || c == 93) ?
    ((pos + 1) | ((depth == 0 ? 0 : depth - 1) << 32)) :
  c == 34 ?
    (depth == 1 && pos + 3 < len &&
     j_kmatch_at(b, pos, len, k_get_u64_le(scr, 8), k_get_u32_le(scr, 16)) == 1 ?
      (let _w = k_put_u32_le(scr, 0, pos + 3 + k_get_u32_le(scr, 16)) in
       (pos | (depth << 32) | (1 << 50)) + (_w & 0)) :
      ((pos + 1) | (depth << 32) | (1 << 48))) :
  ((pos + 1) | (depth << 32));

effect(mmap)
/// [JSON codec] j find key swar r8. Params: (st, _i, b, scr). Returns: int (packed stop<<50 | esc<<49 | in_str<<48 | depth<<32 | pos).
fn j_find_key_swar_r8(st:int, _i:int, b:int, scr:int) -> int =
  (st >> 50) != 0 ? st :
  let s1 = j_find_key_swar_step(st, 0, b, scr) in (s1 >> 50) != 0 ? s1 :
  let s2 = j_find_key_swar_step(s1, 0, b, scr) in (s2 >> 50) != 0 ? s2 :
  let s3 = j_find_key_swar_step(s2, 0, b, scr) in (s3 >> 50) != 0 ? s3 :
  let s4 = j_find_key_swar_step(s3, 0, b, scr) in (s4 >> 50) != 0 ? s4 :
  let s5 = j_find_key_swar_step(s4, 0, b, scr) in (s5 >> 50) != 0 ? s5 :
  let s6 = j_find_key_swar_step(s5, 0, b, scr) in (s6 >> 50) != 0 ? s6 :
  let s7 = j_find_key_swar_step(s6, 0, b, scr) in (s7 >> 50) != 0 ? s7 :
  j_find_key_swar_step(s7, 0, b, scr);

effect(mmap)
/// [JSON codec] json find val off. Params: (sl, key, scr). Returns: int (byte offset immediately after top-level "key": or -1 if missing, invalid, nested-only, or key lacks NUL terminator within 256 B).
fn json_find_val_off(sl:int, key:int, scr:int) -> int =
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  len <= 3 ? (0 - 1) :
  let klen_st = iterate(j_klen_r8, 32, 0, key) in
  (klen_st >> 32) == 0 ? (0 - 1) :
  let klen = klen_st & 4294967295 in
  let _0 = k_put_u32_le(scr, 0, 4294967295) in
  let _1 = k_put_u32_le(scr, 4, len) in
  let _2 = k_put_u64_le(scr, 8, key) in
  let _3 = k_put_u32_le(scr, 16, klen) in
  let chunks = (len + 7) >> 3 in
  let _it = iterate(j_find_key_swar_r8, chunks, 0, b, scr + ((_0+_1+_2+_3) & 0)) in
  let r = k_get_u32_le(scr, 0 + (_it & 0)) in
  r == 4294967295 ? (0 - 1) : r;

effect(mmap)
/// [JSON codec] j skip ws at. Params: (b, off, end, scr). Returns: int (negative/non-zero signals contract error).
fn j_skip_ws_at(b:int, off:int, end:int, scr:int) -> int =
  off >= end ? off : std_json_skip_ws_u64(b + (scr & 0), end, off);

/// Check a digit before extending a nonpositive accumulator; sign selects the i64 limit.
fn std_jint_i64_digit_ok(acc:int, digit:int, negative:int) -> int =
  (acc > 0 || digit < 0 || digit > 9 || negative < 0 || negative > 1) ? 0 :
  (acc > (0 - 922337203685477580) ||
   (acc == (0 - 922337203685477580) && digit <= 7 + negative)) ? 1 : 0;

/// Extend one decimal-prefix digit; overflow clears success and stops scanning.
effect(mmap) fn std_jint_i64_step(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 12) != 0 ? 0 :
    let ch = kb(buf, i) in
    (ch < 48 || ch > 57) ? k_put_u32_le(scr, 12, 1) :
    let acc = k_get_u64_le(scr, 0) in
    let digit = ch - 48 in
    std_jint_i64_digit_ok(acc, digit, k_get_u32_le(scr, 16)) != 1 ?
      let _bad = k_put_u32_le(scr, 8, 0) in
      k_put_u32_le(scr, 12 + (_bad & 0), 1) :
      let _a = k_put_u64_le(scr, 0, acc * 10 - digit) in
      k_put_u32_le(scr, 8, 1 + (_a & 0)) in
  buf + (_u & 0);

/// Parse a bounded signed decimal prefix, preserving JSON getter semantics.
/// Scratch (32 B): +0 nonpositive accumulator, +8 success, +12 done, +16 negative.
/// Returns 0 with success=0 for overflow/no digits. A valid zero has success=1.
effect(mmap) fn std_jint_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  let neg = maxn <= 0 ? 0 : (kb(buf, off) == 45 ? 1 : 0) in
  let _a = k_put_u64_le(scr, 0, 0) in
  let _ok = k_put_u32_le(scr, 8, 0) in
  let _done = k_put_u32_le(scr, 12, 0) in
  let _sign = k_put_u32_le(scr, 16, neg) in
  let n = maxn - neg in
  let _it = n > 0 ? iterate(std_jint_i64_step, n, buf + off + neg,
    scr + ((_a + _ok + _done + _sign) & 0)) : 0 in
  k_get_u32_le(scr, 8 + (_it & 0)) != 1 ? 0 :
  let acc = k_get_u64_le(scr, 0) in
  neg == 1 ? acc : (0 - acc);

effect(mmap)
/// Return a signed decimal prefix; scr+28 is 1 on success and 0 on missing/overflow/no digits.
fn json_get_i64(sl:int, key:int, scr:int) -> int =
  let _m = k_put_u32_le(scr, 28, 0) in
  let voff0 = json_find_val_off(sl, key, scr + (_m & 0)) in
  voff0 < 0 ? 0 :
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let voff = j_skip_ws_at(b, voff0, len, scr) in
  let v = std_jint_parse_i64(b, voff, len - voff, scr) in
  let ok = k_get_u32_le(scr, 8) in
  let _h = k_put_u32_le(scr, 28, ok == 1 ? 1 : 0) in
  v + (_h & 0);

effect(mmap)
/// [JSON codec] j copy qstr s. Params: (src, i, scr). Returns: int (negative/non-zero signals contract error).
fn j_copy_qstr_s(src:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 12) != 0 ? 0 :
    let cap = k_get_u32_le(scr, 16) in
    let c = kb(src, i) in
    c == 34 ? k_put_u32_le(scr, 12, 1) :
    i >= cap ? k_put_u32_le(scr, 12, 2) :
    let dst = k_get_u64_le(scr, 0) in
    let _w = ksb(dst, i, c) in
    k_put_u32_le(scr, 20, i + 1 + (_w & 0)) in
  src + (_u & 0);

/// Legacy top-level literal key lookup requires key quote immediately followed by colon; no full JSON validation.
/// Stop at first raw quote even after backslash; no escape decoding. Caller supplies valid buffers and nonnegative out_cap.
/// Return copied byte count, incl 0, or -1 on failure; NUL only if spare capacity, failure may leave copied bytes.
effect(mmap) fn json_get_str(sl:int, key:int, out_buf:int, out_cap:int, scr:int) -> int =
  let voff0 = json_find_val_off(sl, key, scr) in
  voff0 < 0 ? (0 - 1) :
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let voff = j_skip_ws_at(b, voff0, len, scr) in
  voff >= len || kb(b, voff) != 34 ? (0 - 1) :
  let _0 = k_put_u64_le(scr, 0, out_buf) in
  let _1 = k_put_u32_le(scr, 12, 0) in
  let _2 = k_put_u32_le(scr, 16, out_cap) in
  let _3 = k_put_u32_le(scr, 20, 0) in
  let _it = iterate(j_copy_qstr_s, len - voff - 1, b + voff + 1, scr + ((_0+_1+_2+_3) & 0)) in
  k_get_u32_le(scr, 12 + (_it & 0)) != 1 ? (0 - 1) :
  let ln = k_get_u32_le(scr, 20) in
  let _z = ln < out_cap ? ksb(out_buf, ln, 0) : 0 in
  ln + (_z & 0);

// --- Streaming JsonWriter over StrBuf ---
/// Perform jw obj open (effect: mmap).
effect(mmap) fn jw_obj_open(sb:int) -> int = sb_push_byte(sb, 123);
/// Perform jw obj close (effect: mmap).
effect(mmap) fn jw_obj_close(sb:int) -> int = sb_push_byte(sb, 125);
/// Perform jw comma (effect: mmap).
effect(mmap) fn jw_comma(sb:int) -> int = sb_push_byte(sb, 44);

/// [JSON codec] jw push two. Params: (sb, a, b). Returns: int (negative on StrBuf overflow).
effect(mmap) fn jw_push_two(sb:int, a:int, b:int) -> int =
  let _0 = sb_push_byte(sb, a) in
  _0 < 0 ? (0 - 1) : sb_push_byte(sb + (_0 & 0), b);

/// [JSON codec] jw push ctrl escape. Params: (sb, c). Returns: int (negative on StrBuf overflow).
effect(mmap) fn jw_push_ctrl_escape(sb:int, c:int) -> int =
  let b = c < 0 ? 0 : (c % 256) in
  let _0 = sb_push_byte(sb, 92) in
  _0 < 0 ? (0 - 1) :
  let _1 = sb_push_byte(sb + (_0 & 0), 117) in
  _1 < 0 ? (0 - 1) :
  let _2 = sb_push_byte(sb + (_1 & 0), 48) in
  _2 < 0 ? (0 - 1) :
  let _3 = sb_push_byte(sb + (_2 & 0), 48) in
  _3 < 0 ? (0 - 1) :
  let _4 = sb_push_byte(sb + (_3 & 0), bslice_hex_dig_lc(b / 16)) in
  _4 < 0 ? (0 - 1) :
  sb_push_byte(sb + (_4 & 0), bslice_hex_dig_lc(b % 16));

/// [JSON codec] jw push escaped byte. Params: (sb, c). Returns: int (negative on StrBuf overflow).
effect(mmap) fn jw_push_escaped_byte(sb:int, c:int) -> int =
  c == 34 ? jw_push_two(sb, 92, 34) :
  c == 92 ? jw_push_two(sb, 92, 92) :
  c == 8  ? jw_push_two(sb, 92, 98) :
  c == 12 ? jw_push_two(sb, 92, 102) :
  c == 10 ? jw_push_two(sb, 92, 110) :
  c == 13 ? jw_push_two(sb, 92, 114) :
  c == 9  ? jw_push_two(sb, 92, 116) :
  (c >= 0 && c < 32) ? jw_push_ctrl_escape(sb, c) :
  sb_push_byte(sb, c);

/// [JSON codec] jw push qstr step. Params: (st, i, sb, s). Returns: int (st=-1 on overflow).
effect(mmap) fn jw_push_qstr_step(st:int, i:int, sb:int, s:int) -> int =
  st < 0 ? (0 - 1) : jw_push_escaped_byte(sb, kb(s, i));

/// Append a complete readable NUL-terminated byte string of length 0..4096 as an escaped quoted fragment.
/// Return 0 or -1; reject overlong input before builder writes. Capacity failure may leave a partial fragment.
/// Caller provides valid disjoint buffers and scan scratch. This does not validate UTF-8.
effect(mmap) fn jw_push_qstr(sb:int, s:int, scr:int) -> int =
  sb_len(sb) >= sb_cap(sb) ? (0 - 1) :
  let n = k_cstr_len(s, 0, 4096, scr) in
  n == 4096 && kb(s, 4096) != 0 ? (0 - 1) :
  let _0 = sb_push_byte(sb, 34) in
  _0 < 0 ? (0 - 1) :
  let _1 = iterate(jw_push_qstr_step, n, 0, sb + (_0 & 0), s) in
  _1 < 0 ? (0 - 1) :
  sb_push_byte(sb + (_1 & 0), 34);

/// Append one quoted key, colon and quoted string value; return 0 on success or -1 at the first failed fragment.
/// Caller supplies valid disjoint storage; a failed write may retain the prefix already appended, without a later fragment.
effect(mmap) fn jw_kv_str(sb:int, key:int, val:int, scr:int) -> int =
  let _0 = jw_push_qstr(sb, key, scr) in
  _0 < 0 ? (0 - 1) :
  let _1 = sb_push_byte(sb + (_0 & 0), 58) in
  _1 < 0 ? (0 - 1) : jw_push_qstr(sb + (_1 & 0), val, scr);

/// Append one quoted key, colon and signed decimal value; return 0 on success or -1 at the first failed fragment.
/// Caller supplies valid disjoint storage; a failed write may retain the prefix already appended, without a later fragment.
effect(mmap) fn jw_kv_i64(sb:int, key:int, val:int, scr:int) -> int =
  let _0 = jw_push_qstr(sb, key, scr) in
  _0 < 0 ? (0 - 1) :
  let _1 = sb_push_byte(sb + (_0 & 0), 58) in
  _1 < 0 ? (0 - 1) : sb_push_i64(sb + (_1 & 0), val, scr);
// === end std/json_io.gs ===

// === begin std/json_patch.gs ===
// std/json_patch.gs — RFC 6902 JSON Patch operation validator contract (S1-native pure GS)
// Ops: 1=add, 2=remove, 3=replace, 4=move, 5=copy, 6=test; max_ops=256.


/// [JSON codec] jpatch op requires value. Params: (op). Returns: int (negative/non-zero signals contract error).
fn jpatch_op_requires_value(op: int) -> int =
  (op == 1 || op == 3 || op == 6) ? 1 : 0;

/// [JSON codec] jpatch op requires from. Params: (op). Returns: int (negative/non-zero signals contract error).
fn jpatch_op_requires_from(op: int) -> int =
  (op == 4 || op == 5) ? 1 : 0;

/// [JSON codec] jpatch op valid. Params: (op). Returns: int (negative/non-zero signals contract error).
fn jpatch_op_valid(op: int) -> int =
  (op >= 1 && op <= 6) ? 1 : 0;

/// [JSON codec] jpatch count ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn jpatch_count_ok(n: int) -> int =
  (n >= 0 && n <= 256) ? 1 : 0;
// === end std/json_patch.gs ===

// === begin std/json_pointer.gs ===
// Canonical GS Standard Library: std/json_pointer (ABI v1)
// RFC 6901 JSON Pointer strict parser & ~0/~1 unescape contracts (reuses std/json).

/// [JSON codec] std json pointer valid escape. Params: (next_ch). Returns: int (negative/non-zero signals contract error).
fn std_json_pointer_valid_escape(next_ch:int) -> int =
  (next_ch == 48 || next_ch == 49) ? 1 : 0; // '0' or '1'
// === end std/json_pointer.gs ===

// === begin std/validate.gs ===
// Canonical GS Standard Library: std/validate (ABI v1)
// Zero-libc SHA-256 hex, hex32 prefix, strict u64 decimal digits,
// positive integer rules, slug, and enum validation primitives + byte-stream engines.
//
// Region ABI (>= 128 i32 words; caller input placed at offsets >= 64):
//   s[0] : ok (1=valid, 0=error)
//   s[1] : err (0=ok, 1=bad_len, 2=bad_char, 3=overflow, 4=bad_region, 5=leading_zero)
//   s[2] : value_lo (lower 32 bits of parsed u64)
//   s[3] : value_hi (upper 32 bits of parsed u64)
//   s[4] : pos (error byte offset or input len on ok)
import "std/math.gs"
import "std/kv_wal_core.gs"

/// [JSON codec] std val is hex any. Params: (ch). Returns: int (negative/non-zero signals contract error).
fn std_val_is_hex_any(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102) || (ch >= 65 && ch <= 70) ? 1 : 0;

/// [JSON codec] std val is sha256 len. Params: (len). Returns: int (negative/non-zero signals contract error).
fn std_val_is_sha256_len(len:int) -> int =
  len == 64 ? 1 : 0;

/// [JSON codec] std val is hex32 prefix len. Params: (len). Returns: int (negative/non-zero signals contract error).
fn std_val_is_hex32_prefix_len(len:int) -> int =
  len >= 32 ? 1 : 0;

/// [JSON codec] std val is u64 len ok. Params: (len). Returns: int (negative/non-zero signals contract error).
fn std_val_is_u64_len_ok(len:int) -> int =
  len > 0 && len <= 20 ? 1 : 0;

/// [JSON codec] std val u64 step ok. Params: (acc, digit, max_div10, max_mod10). Returns: int (negative/non-zero signals contract error).
fn std_val_u64_step_ok(acc:int, digit:int, max_div10:int, max_mod10:int) -> int =
  digit < 0 || digit > 9 ? 0 :
  (acc < 0 ? 0 : (acc < max_div10 ? 1 : (acc == max_div10 && digit <= max_mod10 ? 1 : 0)));

/// [JSON codec] std val is pos int head. Params: (ch, len). Returns: int (negative/non-zero signals contract error).
fn std_val_is_pos_int_head(ch:int, len:int) -> int =
  len > 0 && ch >= 49 && ch <= 57 ? 1 : 0;

/// [JSON codec] std val is slug char. Params: (ch). Returns: int (negative/non-zero signals contract error).
fn std_val_is_slug_char(ch:int) -> int =
  (ch >= 97 && ch <= 122) || (ch >= 48 && ch <= 57) || ch == 45 ? 1 : 0;

/// [JSON codec] std val eq enum3. Params: (v, a, b, c). Returns: int (negative/non-zero signals contract error).
fn std_val_eq_enum3(v:int, a:int, b:int, c:int) -> int =
  v == a || v == b || v == c ? 1 : 0;

// ---- Byte-stream validation engines ----

/// [JSON codec] std val init. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_val_init(s:ints) -> ints =
  let a = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0) in
  ints_set(ints_set(ints_set(ints_set(ints_set(a, 5, 0), 6, 0), 7, 0), 8, 0), 9, 0);

/// [JSON codec] std val ok end. Params: (s, len). Returns: ints (fail-closed on invalid input).
fn std_val_ok_end(s:ints, len:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 1), 1, 0), 4, len);

/// [JSON codec] std val hex step. Params: (s, i, off). Returns: ints (fail-closed on invalid input).
fn std_val_hex_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  std_val_is_hex_any(ints_get(s, off + i, -1)) == 1 ? s : std_kv_fail(s, 2, i);

/// [JSON codec] std val sha256 hex run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_sha256_hex_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 4, 0) :
  std_val_is_sha256_len(len) != 1 ? std_kv_fail(s, 1, len) :
  let s1 = iterate(std_val_hex_step, len, std_val_init(s), off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_ok_end(s1, len);

/// [JSON codec] std val hex32 prefix run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_hex32_prefix_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 4, 0) :
  std_val_is_hex32_prefix_len(len) != 1 ? std_kv_fail(s, 1, len) :
  let s1 = iterate(std_val_hex_step, len, std_val_init(s), off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_ok_end(s1, len);

// UINT64_MAX = "18446744073709551615"
/// [JSON codec] std val u64 max digit. Params: (i). Returns: int (negative/non-zero signals contract error).
fn std_val_u64_max_digit(i:int) -> int =
  i == 0 ? 1 : (i == 1 ? 8 : (i == 2 ? 4 : (i == 3 ? 4 : (i == 4 ? 6 :
  (i == 5 ? 7 : (i == 6 ? 4 : (i == 7 ? 4 : (i == 8 ? 0 : (i == 9 ? 7 :
  (i == 10 ? 3 : (i == 11 ? 7 : (i == 12 ? 0 : (i == 13 ? 9 : (i == 14 ? 5 :
  (i == 15 ? 5 : (i == 16 ? 1 : (i == 17 ? 6 : (i == 18 ? 1 : 5))))))))))))))))));

// s[5] tracks cmp state against UINT64_MAX: 0=equal so far, 1=strictly less
// s[6..9] store 4 x 16-bit limbs (a0..a3), each 0..65535 (max mul10 = 655359)
/// [JSON codec] std val u64 step. Params: (s, i, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_u64_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let ch = ints_get(s, off + i, -1) in
  (ch < 48 || ch > 57) ? std_kv_fail(s, 2, i) :
  let d = ch - 48 in
  let cmp = ints_get(s, 5, 0) in
  let md = std_val_u64_max_digit(i) in
  (len == 20 && cmp == 0 && d > md) ? std_kv_fail(s, 3, i) :
  let cmp2 = (len == 20 && cmp == 0 && d < md) ? 1 : cmp in
  let m0 = ints_get(s, 6, 0) * 10 + d in
  let c0 = m0 / 65536 in
  let a0 = m0 % 65536 in
  let m1 = ints_get(s, 7, 0) * 10 + c0 in
  let c1 = m1 / 65536 in
  let a1 = m1 % 65536 in
  let m2 = ints_get(s, 8, 0) * 10 + c1 in
  let c2 = m2 / 65536 in
  let a2 = m2 % 65536 in
  let m3 = ints_get(s, 9, 0) * 10 + c2 in
  let a3 = m3 % 65536 in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 6, a0), 7, a1), 8, a2), 9, a3) in
  ints_set(s1, 5, cmp2);

/// [JSON codec] std val pack16 i32. Params: (lo16, hi16). Returns: int (negative/non-zero signals contract error).
fn std_val_pack16_i32(lo16:int, hi16:int) -> int =
  hi16 >= 32768 ? (lo16 + (hi16 - 65536) * 65536) : (lo16 + hi16 * 65536);

/// [JSON codec] std val u64 pack. Params: (s, len). Returns: ints (fail-closed on invalid input).
fn std_val_u64_pack(s:ints, len:int) -> ints =
  let lo = std_val_pack16_i32(ints_get(s, 6, 0), ints_get(s, 7, 0)) in
  let hi = std_val_pack16_i32(ints_get(s, 8, 0), ints_get(s, 9, 0)) in
  std_val_ok_end(ints_set(ints_set(s, 2, lo), 3, hi), len);

/// [JSON codec] std val u64 run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_u64_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 4, 0) :
  len <= 0 ? std_kv_fail(s, 1, 0) :
  len > 20 ? std_kv_fail(s, 3, 20) :
  (len > 1 && ints_get(s, off, -1) == 48) ? std_kv_fail(s, 5, 0) :
  let s1 = iterate(std_val_u64_step, len, std_val_init(s), off, len) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_u64_pack(s1, len);

/// [JSON codec] std val pos int run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_pos_int_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 4, 0) :
  len <= 0 ? std_kv_fail(s, 1, 0) :
  std_val_is_pos_int_head(ints_get(s, off, -1), len) != 1 ? std_kv_fail(s, 5, 0) :
  std_val_u64_run(s, off, len);

/// [JSON codec] std val slug step. Params: (s, i, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_slug_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let ch = ints_get(s, off + i, -1) in
  std_val_is_slug_char(ch) != 1 ? std_kv_fail(s, 2, i) :
  (ch == 45 && (i == 0 || i == len - 1)) ? std_kv_fail(s, 2, i) :
  (ch == 45 && ints_get(s, off + i - 1, 0) == 45) ? std_kv_fail(s, 2, i) : s;

/// [JSON codec] std val slug run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_val_slug_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 4, 0) :
  len <= 0 ? std_kv_fail(s, 1, 0) :
  let s1 = iterate(std_val_slug_step, len, std_val_init(s), off, len) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_ok_end(s1, len);
// === end std/validate.gs ===

/// [JSON codec] Restored public decimal-digit predicate (Wave 2, matches std_val_is_hex_any).
fn std_val_is_dec_digit(ch:int) -> int = (ch >= 48 && ch <= 57) ? 1 : 0;

/// [json int] Restored public zero-arg const getter (Wave 3, from dfaee189).
fn std_jint_status_ok() -> int = 1;

/// Restored Wave 6 (29d335895): JSON Pointer maximum token count.
fn std_json_pointer_max_tokens() -> int = 64;
/// Restored Wave 6 (dfaee1897): JSON integer overflow status code.
fn std_jint_status_overflow() -> int = 2;

/// Restored Wave 7 (dfaee1897): JSON query found status code.
fn std_jquery_status_found() -> int = 1;
/// Restored Wave 7 (dfaee1897): JSON query maximum nesting depth.
fn std_jquery_max_depth() -> int = 32;

/// Restored Wave 8 PQC-safe std helper `std_jint_max_digits`.
fn std_jint_max_digits() -> int = 19;
/// Restored Wave 8 PQC-safe std helper `std_jquery_status_missing`.
fn std_jquery_status_missing() -> int = 0;
/// Restored Wave 8 PQC-safe std helper `std_val_is_hex_lower`.
fn std_val_is_hex_lower(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102) ? 1 : 0;
