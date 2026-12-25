// Canonical GS Standard Library: std/json-query (ABI v1)
// Dynamic zero-libc JSON object/array query & duplicate-key helpers built directly
// on top of the canonical dynamic tape AST in std/json.gs (no duplicated engine).
// Preserves all original scalar contract helpers for backward compatibility.
import std/json

// ============================================================================
// 1. Scalar Contract Helpers (ABI v1, backward-compatible)
// ============================================================================
fn std_jquery_max_depth() -> int = 32;
fn std_jquery_status_found() -> int = 1;
fn std_jquery_status_missing() -> int = 0;

fn std_jquery_valid_depth(depth:int) -> int =
  (depth >= 0 && depth <= std_jquery_max_depth()) ? 1 : 0;

// ============================================================================
// 2. Dynamic Tape Query Helpers (word-per-byte input & key buffers)
// ============================================================================
fn std_jquery_node_is_kind(tape:ints, node:int, kind:int) -> int =
  std_json_node_kind(tape, node) == kind ? 1 : 0;

fn std_jquery_array_len(tape:ints, arr_node:int) -> int =
  std_json_node_kind(tape, arr_node) == std_json_kind_array() ?
    std_json_node_children(tape, arr_node) : -1;

fn std_jquery_array_elem(tape:ints, arr_node:int, idx:int) -> int =
  std_json_array_get(tape, arr_node, idx);

fn std_jquery_key_span_eq_step(eq:int, i:int, input:ints, start:int, key:ints) -> int =
  eq == 0 ? 0 : (ints_get(input, start + i, -1) == ints_get(key, i, -2) ? 1 : 0);

// Compare a parsed JSON key node (quoted span input[start..end)) with unquoted raw key[0..key_len).
fn std_jquery_key_eq(tape:ints, input:ints, key_node:int, key:ints, key_len:int) -> int =
  std_json_node_kind(tape, key_node) != std_json_kind_key() ? 0 :
  let start = std_json_node_start(tape, key_node) + 1 in
  let end = std_json_node_end(tape, key_node) - 1 in
  (end < start || end - start != key_len || key_len < 0) ? 0 :
  iterate(std_jquery_key_span_eq_step, key_len, 1, input, start, key);

// Compare two parsed JSON key nodes in the same input buffer by exact raw byte span.
fn std_jquery_key_node_eq_step(eq:int, i:int, input:ints, s1:int, s2:int) -> int =
  eq == 0 ? 0 : (ints_get(input, s1 + i, -1) == ints_get(input, s2 + i, -2) ? 1 : 0);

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
fn std_jquery_find_step(best:int, i:int, tape:ints, input:ints, obj_node:int, key:ints, key_len:int, last_wins:int) -> int =
  let k = std_json_object_key(tape, obj_node, i) in
  k < 0 ? best :
  (std_jquery_key_eq(tape, input, k, key, key_len) == 0 ? best :
  ((best >= 0 && last_wins == 0) ? best : std_json_node_next(tape, k)));

fn std_jquery_object_find(tape:ints, input:ints, obj_node:int, key:ints, key_len:int, last_wins:int) -> int =
  std_json_node_kind(tape, obj_node) != std_json_kind_object() ? -1 :
  let pairs = std_json_node_children(tape, obj_node) / 2 in
  iterate(std_jquery_find_step, pairs, -1, tape, input, obj_node, key, key_len, last_wins);

fn std_jquery_object_find_first(tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  std_jquery_object_find(tape, input, obj_node, key, key_len, 0);

fn std_jquery_object_find_last(tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  std_jquery_object_find(tape, input, obj_node, key, key_len, 1);

// Count exact matches of `key[0..key_len)` inside `obj_node`.
fn std_jquery_count_step(acc:int, i:int, tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  let k = std_json_object_key(tape, obj_node, i) in
  k < 0 ? acc : (acc + std_jquery_key_eq(tape, input, k, key, key_len));

fn std_jquery_object_count_key(tape:ints, input:ints, obj_node:int, key:ints, key_len:int) -> int =
  std_json_node_kind(tape, obj_node) != std_json_kind_object() ? 0 :
  let pairs = std_json_node_children(tape, obj_node) / 2 in
  iterate(std_jquery_count_step, pairs, 0, tape, input, obj_node, key, key_len);

// Detect whether an object node contains any duplicate keys (1=dup, 0=unique).
fn std_jquery_dup_inner(found:int, j:int, tape:ints, input:ints, obj_node:int, k1:int, i:int) -> int =
  found == 1 || j <= i ? found :
  let k2 = std_json_object_key(tape, obj_node, j) in
  k2 < 0 ? found : std_jquery_key_nodes_eq(tape, input, k1, k2);

fn std_jquery_dup_outer(found:int, i:int, tape:ints, input:ints, obj_node:int, pairs:int) -> int =
  found == 1 ? 1 :
  let k1 = std_json_object_key(tape, obj_node, i) in
  k1 < 0 ? 0 :
  iterate(std_jquery_dup_inner, pairs, 0, tape, input, obj_node, k1, i);

fn std_jquery_object_has_dup(tape:ints, input:ints, obj_node:int) -> int =
  std_json_node_kind(tape, obj_node) != std_json_kind_object() ? 0 :
  let pairs = std_json_node_children(tape, obj_node) / 2 in
  pairs <= 1 ? 0 :
  iterate(std_jquery_dup_outer, pairs, 0, tape, input, obj_node, pairs);
