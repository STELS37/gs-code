// Pure-GS zero-libc JSON Schema Draft 2020-12 Verifier Gate
// Strict linear s:ints, zero recursion, bounded depth (<=16), no remote $ref (SSRF guard)
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// String equality: compares (s[1022], s[1023]) with (s[1046], s[1023]); result in s[1049]
fn str_eq_step(s:ints, step:int) -> ints =
  (r(s, 1049) == 0 || step >= r(s, 1023)) ? s :
  (r(s, r(s, 1022) + step) == r(s, r(s, 1046) + step) ? s : w(s, 1049, 0));

fn str_eq(s:ints, off1:int, len1:int, off2:int, len2:int) -> ints =
  len1 != len2 ? w(s, 1049, 0) :
  iterate(str_eq_step, len1, w(w(w(w(s, 1022, off1), 1046, off2), 1023, len1), 1049, 1));

// Skip whitespace
fn skip_ws_step(s:ints, step:int) -> ints =
  r(s, 1001) >= r(s, 1000) ? s :
  (is_ws(r(s, r(s, 1001))) == 1 ? w(s, 1001, r(s, 1001) + 1) : s);

fn skip_ws(s:ints) -> ints = iterate(skip_ws_step, 256, s);

// Allocators (6-int AST node: [tag, val_a, val_b, next, key_off, key_len])
fn alloc_node_go(s:ints, ptr:int, tag:int, va:int, vb:int, koff:int, klen:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, ptr, tag), ptr + 1, va), ptr + 2, vb), ptr + 3, 0), ptr + 4, koff), ptr + 5, klen), 1020, ptr), 1003, ptr + 6), 1006, r(s, 1006) + 1);

fn alloc_node(s:ints, tag:int, va:int, vb:int, koff:int, klen:int) -> ints =
  r(s, 1003) + 6 > r(s, 1011) ? w(s, 1002, 5) :
  alloc_node_go(s, r(s, 1003), tag, va, vb, koff, klen);

fn push_char(s:ints, c:int) -> ints =
  r(s, 1004) >= r(s, 1012) ? w(s, 1002, 5) :
  w(w(s, r(s, 1004), c), 1004, r(s, 1004) + 1);

// String parser (uses s[1069] as sub_done)
fn parse_str_esc(s:ints, p:int) -> ints =
  p + 1 >= r(s, 1000) ? w(s, 1002, 1) :
  w(push_char(s, r(s, p + 1) == 110 ? 10 : (r(s, p + 1) == 116 ? 9 : (r(s, p + 1) == 114 ? 13 : r(s, p + 1)))), 1001, p + 2);

fn parse_str_step(s:ints, step:int) -> ints =
  (r(s, 1002) != 0 || r(s, 1069) != 0) ? s :
  (r(s, 1001) >= r(s, 1000) ? w(s, 1002, 1) :
  (r(s, r(s, 1001)) == 34 ? w(w(s, 1001, r(s, 1001) + 1), 1069, 1) :
  (r(s, r(s, 1001)) == 92 ? parse_str_esc(s, r(s, 1001)) :
  w(push_char(s, r(s, r(s, 1001))), 1001, r(s, 1001) + 1))));

fn parse_str_finish(s:ints) -> ints =
  r(s, 1002) != 0 ? s :
  (r(s, 1069) == 0 ? w(s, 1002, 1) : w(s, 1023, r(s, 1004) - r(s, 1022)));

fn parse_string(s:ints) -> ints =
  (r(s, 1001) >= r(s, 1000) || r(s, r(s, 1001)) != 34) ? w(s, 1002, 1) :
  parse_str_finish(iterate(parse_str_step, 192, w(w(w(s, 1001, r(s, 1001) + 1), 1022, r(s, 1004)), 1069, 0)));

// Number parser (uses s[1069] as sub_done)
fn parse_num_int_step(s:ints, step:int) -> ints =
  r(s, 1069) != 0 ? s :
  (r(s, 1001) >= r(s, 1000) ? w(s, 1069, 1) :
  (is_digit(r(s, r(s, 1001))) == 1 ?
    w(w(w(s, 1025, r(s, 1025) * 10 + (r(s, r(s, 1001)) - 48)), 1026, r(s, 1026) + 1), 1001, r(s, 1001) + 1) :
    w(s, 1069, 1)));

fn parse_num_frac_step(s:ints, step:int) -> ints =
  r(s, 1069) != 0 ? s :
  (r(s, 1001) >= r(s, 1000) ? w(s, 1069, 1) :
  (is_digit(r(s, r(s, 1001))) == 1 ?
    w(w(s, 1029, r(s, 1029) + 1), 1001, r(s, 1001) + 1) :
    w(s, 1069, 1)));

fn parse_num_frac_done(s:ints) -> ints =
  r(s, 1029) == 0 ? w(s, 1002, 1) : w(s, 1025, r(s, 1025) * r(s, 1024));

fn parse_num_after_int(s:ints) -> ints =
  r(s, 1026) == 0 ? w(s, 1002, 1) :
  ((r(s, 1001) < r(s, 1000) && r(s, r(s, 1001)) == 46) ?
    parse_num_frac_done(iterate(parse_num_frac_step, 32, w(w(w(s, 1001, r(s, 1001) + 1), 1027, 0), 1069, 0))) :
    w(s, 1025, r(s, 1025) * r(s, 1024)));

fn parse_num_sign(s:ints) -> ints =
  r(s, r(s, 1001)) == 45 ? w(w(s, 1024, -1), 1001, r(s, 1001) + 1) : s;

fn parse_number(s:ints) -> ints =
  r(s, 1001) >= r(s, 1000) ? w(s, 1002, 1) :
  parse_num_after_int(iterate(parse_num_int_step, 32, parse_num_sign(w(w(w(w(w(w(s, 1024, 1), 1025, 0), 1026, 0), 1027, 1), 1029, 0), 1069, 0))));

// Object key lookup (uses s[1037]=find_ptr, s[1039]=koff, s[1040]=klen, s[1068]=find_ok, s[1067]=find_res)
fn obj_find_after_eq(s:ints, ptr:int) -> ints =
  r(s, 1049) == 1 ? w(w(s, 1068, 1), 1067, ptr) : w(s, 1037, r(s, ptr + 3));

fn obj_find_step(s:ints, step:int) -> ints =
  (r(s, 1037) == 0 || r(s, 1068) != 0) ? s :
  obj_find_after_eq(str_eq(s, r(s, r(s, 1037) + 4), r(s, r(s, 1037) + 5), r(s, 1039), r(s, 1040)), r(s, 1037));

fn obj_find_key(s:ints, obj_n:int, koff:int, klen:int) -> ints =
  iterate(obj_find_step, 64, w(w(w(w(w(s, 1037, r(s, obj_n + 1)), 1039, koff), 1040, klen), 1068, 0), 1067, 0));

// Append child to parent_n
fn find_tail_step(s:ints, step:int) -> ints =
  r(s, r(s, 1044) + 3) == 0 ? s : w(s, 1044, r(s, r(s, 1044) + 3));

fn append_child_tail(s:ints, parent_n:int, child_n:int) -> ints =
  w(w(s, r(s, 1044) + 3, child_n), parent_n + 2, r(s, parent_n + 2) + 1);

fn append_child(s:ints, parent_n:int, child_n:int) -> ints =
  parent_n == 0 ? w(s, 1008, child_n) :
  (r(s, parent_n + 1) == 0 ?
    w(w(s, parent_n + 1, child_n), parent_n + 2, r(s, parent_n + 2) + 1) :
    append_child_tail(iterate(find_tail_step, 128, w(s, 1044, r(s, parent_n + 1))), parent_n, child_n));

// Literal matchers
fn match_4(s:ints, c0:int, c1:int, c2:int, c3:int) -> int =
  (r(s, 1001) + 4 <= r(s, 1000) && r(s, r(s, 1001)) == c0 && r(s, r(s, 1001) + 1) == c1 && r(s, r(s, 1001) + 2) == c2 && r(s, r(s, 1001) + 3) == c3) ? 1 : 0;

fn match_false(s:ints) -> int =
  (r(s, 1001) + 5 <= r(s, 1000) && r(s, r(s, 1001)) == 102 && r(s, r(s, 1001) + 1) == 97 && r(s, r(s, 1001) + 2) == 108 && r(s, r(s, 1001) + 3) == 115 && r(s, r(s, 1001) + 4) == 101) ? 1 : 0;

// After value expect comma or closing bracket
fn after_val_ch(s:ints, p_tag:int) -> ints =
  r(s, 1001) >= r(s, 1000) ? w(s, 1002, 1) :
  (r(s, r(s, 1001)) == 44 ? w(w(s, 1001, r(s, 1001) + 1), 1045, p_tag == 7 ? 1 : 0) :
  (((p_tag == 6 && r(s, r(s, 1001)) == 93) || (p_tag == 7 && r(s, r(s, 1001)) == 125)) ? w(s, 1045, 0) : w(s, 1002, 1)));

fn after_val_expect(s:ints, parent_n:int) -> ints =
  parent_n == 0 ? w(s, 1041, 1) : after_val_ch(skip_ws(s), r(s, parent_n));

fn attach_leaf_2(s:ints, parent_n:int) -> ints =
  after_val_expect(append_child(s, parent_n, r(s, 1020)), parent_n);

fn attach_leaf_check(s:ints, parent_n:int) -> ints =
  r(s, 1002) != 0 ? s : attach_leaf_2(s, parent_n);

fn attach_leaf(s:ints, parent_n:int, tag:int, va:int, vb:int, koff:int, klen:int) -> ints =
  attach_leaf_check(alloc_node(s, tag, va, vb, koff, klen), parent_n);

fn open_cont_push(s:ints, parent_n:int, tag:int) -> ints =
  skip_ws(w(w(w(w(w(s, r(s, 1007), r(s, 1020)), 1007, r(s, 1007) + 1), 1005, r(s, 1005) + 1), 1001, r(s, 1001) + 1), 1045, tag == 7 ? 1 : 0));

fn open_cont_2(s:ints, parent_n:int, tag:int) -> ints =
  r(s, 1002) != 0 ? s : open_cont_push(append_child(s, parent_n, r(s, 1020)), parent_n, tag);

fn open_cont(s:ints, parent_n:int, tag:int, koff:int, klen:int) -> ints =
  r(s, 1005) >= 16 ? w(s, 1002, 4) :
  open_cont_2(alloc_node(s, tag, 0, 0, koff, klen), parent_n, tag);

fn close_cont_after(s:ints) -> ints =
  r(s, 1007) <= 6200 ? w(s, 1041, 1) : after_val_expect(s, r(s, r(s, 1007) - 1));

fn close_cont(s:ints, close_ch:int) -> ints =
  r(s, 1007) <= 6200 ? w(s, 1002, 1) :
  (close_ch != (r(s, r(s, r(s, 1007) - 1)) == 6 ? 93 : 125) ? w(s, 1002, 1) :
  close_cont_after(w(w(w(s, 1007, r(s, 1007) - 1), 1005, r(s, 1005) - 1), 1001, r(s, 1001) + 1)));

fn parse_str_val_done(s:ints, parent_n:int, koff:int, klen:int) -> ints =
  r(s, 1002) != 0 ? s : attach_leaf(s, parent_n, 5, r(s, 1022), r(s, 1023), koff, klen);

fn parse_num_val_done(s:ints, parent_n:int, koff:int, klen:int) -> ints =
  r(s, 1002) != 0 ? s : attach_leaf(s, parent_n, 4, r(s, 1025), r(s, 1027), koff, klen);

fn parse_val_disp(s:ints, parent_n:int, koff:int, klen:int) -> ints =
  r(s, 1001) >= r(s, 1000) ? w(s, 1002, 1) :
  (r(s, r(s, 1001)) == 123 ? open_cont(s, parent_n, 7, koff, klen) :
  (r(s, r(s, 1001)) == 91  ? open_cont(s, parent_n, 6, koff, klen) :
  (r(s, r(s, 1001)) == 34  ? parse_str_val_done(parse_string(s), parent_n, koff, klen) :
  (r(s, r(s, 1001)) == 116 ? (match_4(s, 116, 114, 117, 101) == 0 ? w(s, 1002, 1) : attach_leaf(w(s, 1001, r(s, 1001) + 4), parent_n, 3, 1, 0, koff, klen)) :
  (r(s, r(s, 1001)) == 102 ? (match_false(s) == 0 ? w(s, 1002, 1) : attach_leaf(w(s, 1001, r(s, 1001) + 5), parent_n, 2, 0, 0, koff, klen)) :
  (r(s, r(s, 1001)) == 110 ? (match_4(s, 110, 117, 108, 108) == 0 ? w(s, 1002, 1) : attach_leaf(w(s, 1001, r(s, 1001) + 4), parent_n, 1, 0, 0, koff, klen)) :
  ((r(s, r(s, 1001)) == 45 || is_digit(r(s, r(s, 1001))) == 1) ? parse_num_val_done(parse_number(s), parent_n, koff, klen) :
  w(s, 1002, 1))))))));

fn parse_val_body(s:ints, parent_n:int, koff:int, klen:int) -> ints =
  parse_val_disp(skip_ws(s), parent_n, koff, klen);

fn parse_obj_pair_3(s:ints, parent_n:int, koff:int, klen:int) -> ints =
  (r(s, 1001) >= r(s, 1000) || r(s, r(s, 1001)) != 58) ? w(s, 1002, 1) :
  parse_val_body(w(s, 1001, r(s, 1001) + 1), parent_n, koff, klen);

fn parse_obj_pair_2(s:ints, parent_n:int, koff:int, klen:int) -> ints =
  r(s, 1068) == 1 ? w(s, 1002, 3) : parse_obj_pair_3(skip_ws(s), parent_n, koff, klen);

fn parse_obj_pair_1(s:ints, parent_n:int) -> ints =
  r(s, 1002) != 0 ? s :
  parse_obj_pair_2(obj_find_key(s, parent_n, r(s, 1022), r(s, 1023)), parent_n, r(s, 1022), r(s, 1023));

fn parse_obj_pair(s:ints, parent_n:int) -> ints =
  parse_obj_pair_1(parse_string(s), parent_n);

fn parse_step_disp(s:ints) -> ints =
  r(s, 1001) >= r(s, 1000) ? w(s, 1002, 1) :
  (r(s, 1007) <= 6200 ? parse_val_body(s, 0, 0, 0) :
  (r(s, r(s, 1001)) == 93 ? close_cont(s, 93) :
  (r(s, r(s, 1001)) == 125 ? close_cont(s, 125) :
  (r(s, r(s, r(s, 1007) - 1)) == 7 ? parse_obj_pair(s, r(s, r(s, 1007) - 1)) :
  parse_val_body(s, r(s, r(s, 1007) - 1), 0, 0)))));

fn parse_json_step(s:ints, step:int) -> ints =
  (r(s, 1002) != 0 || r(s, 1041) != 0) ? s : parse_step_disp(skip_ws(s));

fn parse_json_fin(s:ints, mode:int) -> ints =
  (r(s, 1001) != r(s, 1000) || r(s, 1007) != 6200 || r(s, 1008) == 0) ? w(s, 1002, 2) :
  (mode == 1 ? w(s, 1009, r(s, 1008)) : s);

fn parse_json_after(s:ints, mode:int) -> ints =
  r(s, 1002) != 0 ? s : parse_json_fin(skip_ws(s), mode);

fn parse_json(s:ints, mode:int, length:int) -> ints =
  parse_json_after(iterate(parse_json_step, 256,
    w(w(w(w(w(w(w(w(w(w(w(w(w(s,
      1000, length), 1001, 0), 1002, 0),
      1003, mode == 0 ? 1200 : 3000),
      1004, mode == 0 ? 4800 : 5600),
      1005, 0), 1006, 0), 1007, 6200), 1008, 0),
      1011, mode == 0 ? 2940 : 4740),
      1012, mode == 0 ? 5590 : 6190),
      1041, 0), 1045, 0)),
    mode);

// Structural AST equality (uses 6800..6927 pair stack, result in s[1049])
fn eq_push_pair(s:ints, a:int, b:int, sp:int) -> ints =
  sp >= 6924 ? w(s, 1049, 0) : w(w(w(s, sp, a), sp + 1, b), 1081, sp + 2);

fn eq_arr_step(s:ints, step:int) -> ints =
  (r(s, 1082) == 0 || r(s, 1083) == 0 || r(s, 1049) == 0) ? s :
  w(w(eq_push_pair(s, r(s, 1082), r(s, 1083), r(s, 1081)), 1082, r(s, r(s, 1082) + 3)), 1083, r(s, r(s, 1083) + 3));

fn eq_obj_after_find(s:ints, a:int) -> ints =
  r(s, 1068) == 0 ? w(s, 1049, 0) :
  w(eq_push_pair(s, a, r(s, 1067), r(s, 1081)), 1082, r(s, a + 3));

fn eq_obj_step(s:ints, step:int) -> ints =
  (r(s, 1082) == 0 || r(s, 1049) == 0) ? s :
  eq_obj_after_find(obj_find_key(s, r(s, 1083), r(s, r(s, 1082) + 4), r(s, r(s, 1082) + 5)), r(s, 1082));

fn eq_cmp(s:ints, a:int, b:int) -> ints =
  r(s, a) != r(s, b) ? w(s, 1049, 0) :
  (r(s, a) <= 3 ? s :
  (r(s, a) == 4 ? ((r(s, a + 1) == r(s, b + 1) && r(s, a + 2) == r(s, b + 2)) ? s : w(s, 1049, 0)) :
  (r(s, a) == 5 ? str_eq(s, r(s, a + 1), r(s, a + 2), r(s, b + 1), r(s, b + 2)) :
  (r(s, a) == 6 ? (r(s, a + 2) != r(s, b + 2) ? w(s, 1049, 0) : iterate(eq_arr_step, 64, w(w(s, 1082, r(s, a + 1)), 1083, r(s, b + 1)))) :
  (r(s, a) == 7 ? (r(s, a + 2) != r(s, b + 2) ? w(s, 1049, 0) : iterate(eq_obj_step, 64, w(w(s, 1082, r(s, a + 1)), 1083, b))) :
  w(s, 1049, 0))))));

fn eq_step(s:ints, step:int) -> ints =
  (r(s, 1049) == 0 || r(s, 1081) <= 6800) ? s :
  eq_cmp(w(s, 1081, r(s, 1081) - 2), r(s, r(s, 1081) - 2), r(s, r(s, 1081) - 1));

fn nodes_equal(s:ints, a:int, b:int) -> ints =
  iterate(eq_step, 128, w(w(w(w(s, 1049, 1), 6800, a), 6801, b), 1081, 6802));

// Bool stack helpers (always read latest s!)
fn b_push(s:ints, v:int) -> ints =
  r(s, 1018) >= 6798 ? w(s, 1013, 4) : w(w(s, r(s, 1018), v), 1018, r(s, 1018) + 1);

fn b_push_1049(s:ints) -> ints = w(b_push(s, r(s, 1049)), 1076, r(s, 1076) + 1);
fn b_push_1073(s:ints) -> ints = w(b_push(s, r(s, 1073)), 1076, r(s, 1076) + 1);
fn b_push_1066(s:ints) -> ints = w(b_push(s, r(s, 1066)), 1076, r(s, 1076) + 1);
fn b_push_not_1066(s:ints) -> ints = w(b_push(s, r(s, 1066) == 0 ? 1 : 0), 1076, r(s, 1076) + 1);
fn b_push_cnt(s:ints, v:int) -> ints = w(b_push(s, v), 1076, r(s, 1076) + 1);

// Eval frame stack (6400..6699, 6 ints per frame: [op, doc_n, sch_n, ptr, acc, extra])
fn f_push(s:ints, op:int, dn:int, sn:int, ptr:int, acc:int, ext:int) -> ints =
  r(s, 1017) + 6 > 6696 ? w(s, 1013, 4) :
  w(w(w(w(w(w(w(s, r(s, 1017), op), r(s, 1017) + 1, dn), r(s, 1017) + 2, sn), r(s, 1017) + 3, ptr), r(s, 1017) + 4, acc), r(s, 1017) + 5, ext), 1017, r(s, 1017) + 6);

// Loops for enum / uniqueItems / required / additionalProperties
fn enum_after(s:ints, ptr:int) -> ints =
  r(s, 1049) == 1 ? w(s, 1073, 1) : w(s, 1072, r(s, ptr + 3));

fn enum_step(s:ints, step:int) -> ints =
  (r(s, 1072) == 0 || r(s, 1073) != 0) ? s :
  enum_after(nodes_equal(s, r(s, 1031), r(s, 1072)), r(s, 1072));

// ISOLATED uniqueItems loop: s[1066]=dup_found, s[1070]=outer_ptr, s[1071]=inner_ptr
fn uniq_inner_after(s:ints, j:int) -> ints =
  r(s, 1049) == 1 ? w(s, 1066, 1) : w(s, 1071, r(s, j + 3));

fn uniq_inner_step(s:ints, step:int) -> ints =
  (r(s, 1071) == 0 || r(s, 1066) != 0) ? s :
  uniq_inner_after(nodes_equal(s, r(s, 1070), r(s, 1071)), r(s, 1071));

fn uniq_outer_after(s:ints, i:int) -> ints =
  w(s, 1070, r(s, i + 3));

fn uniq_outer_step(s:ints, step:int) -> ints =
  (r(s, 1070) == 0 || r(s, 1066) != 0) ? s :
  uniq_outer_after(iterate(uniq_inner_step, 64, w(s, 1071, r(s, r(s, 1070) + 3))), r(s, 1070));

// required loop (s[1070]=req_ptr, s[1066]=req_ok)
fn req_after(s:ints, ptr:int) -> ints =
  r(s, 1068) == 0 ? w(s, 1066, 0) : w(s, 1070, r(s, ptr + 3));

fn req_step(s:ints, step:int) -> ints =
  (r(s, 1070) == 0 || r(s, 1066) == 0) ? s :
  req_after(obj_find_key(s, r(s, 1031), r(s, r(s, 1070) + 1), r(s, r(s, 1070) + 2)), r(s, 1070));

// additionalProperties: false loop (s[1070]=doc_child_ptr, s[1066]=addp_ok)
fn addp_after(s:ints, ptr:int) -> ints =
  r(s, 1068) == 0 ? w(s, 1066, 0) : w(s, 1070, r(s, ptr + 3));

fn addp_step(s:ints, step:int) -> ints =
  (r(s, 1070) == 0 || r(s, 1066) == 0) ? s :
  addp_after(obj_find_key(s, r(s, 1030), r(s, r(s, 1070) + 4), r(s, r(s, 1070) + 5)), r(s, 1070));

// Sub-schema frame pushers
fn push_prop_after(s:ints, ptr:int) -> ints =
  w(r(s, 1068) == 1 ? w(f_push(s, 0, r(s, 1067), ptr, 0, 0, 0), 1076, r(s, 1076) + 1) : s, 1070, r(s, ptr + 3));

fn push_prop_step(s:ints, step:int) -> ints =
  r(s, 1070) == 0 ? s :
  push_prop_after(obj_find_key(s, r(s, 1031), r(s, r(s, 1070) + 4), r(s, r(s, 1070) + 5)), r(s, 1070));

fn push_items_step(s:ints, step:int) -> ints =
  r(s, 1070) == 0 ? s :
  w(w(f_push(s, 0, r(s, 1070), r(s, 1030), 0, 0, 0), 1076, r(s, 1076) + 1), 1070, r(s, r(s, 1070) + 3));

fn push_prefix_step(s:ints, step:int) -> ints =
  (r(s, 1070) == 0 || r(s, 1071) == 0) ? s :
  w(w(w(f_push(s, 0, r(s, 1070), r(s, 1071), 0, 0, 0), 1076, r(s, 1076) + 1), 1070, r(s, r(s, 1070) + 3)), 1071, r(s, r(s, 1071) + 3));

// Combinator child pusher: does NOT increment s[1076] because the reducer leaves 1 bool total
fn push_comb_step(s:ints, step:int) -> ints =
  r(s, 1070) == 0 ? s :
  w(f_push(s, 0, r(s, 1031), r(s, 1070), 0, 0, 0), 1070, r(s, r(s, 1070) + 3));

fn eval_addp_2(s:ints, dn:int) -> ints =
  r(s, 1068) == 0 ? b_push_cnt(s, r(s, dn + 2) == 0 ? 1 : 0) :
  b_push_1066(iterate(addp_step, 64, w(w(w(s, 1030, r(s, 1067)), 1070, r(s, dn + 1)), 1066, 1)));

fn eval_addp(s:ints, dn:int, sn:int) -> ints =
  eval_addp_2(obj_find_key(
    w(w(w(w(w(w(w(w(w(w(s, 6950, 112), 6951, 114), 6952, 111), 6953, 112), 6954, 101), 6955, 114), 6956, 116), 6957, 105), 6958, 101), 6959, 115),
    sn, 6950, 10), dn);

fn check_type_str(s:ints, dtag:int, d_is_int:int, off:int, ln:int) -> int =
  (ln == 4 && r(s, off + 0) == 110 && r(s, off + 1) == 117 && r(s, off + 2) == 108 && r(s, off + 3) == 108) ? (dtag == 1 ? 1 : 0) :
  ((ln == 7 && r(s, off + 0) == 98 && r(s, off + 1) == 111 && r(s, off + 2) == 111 && r(s, off + 3) == 108 && r(s, off + 4) == 101 && r(s, off + 5) == 97 && r(s, off + 6) == 110) ? ((dtag == 2 || dtag == 3) ? 1 : 0) :
  ((ln == 7 && r(s, off + 0) == 105 && r(s, off + 1) == 110 && r(s, off + 2) == 116 && r(s, off + 3) == 101 && r(s, off + 4) == 103 && r(s, off + 5) == 101 && r(s, off + 6) == 114) ? ((dtag == 4 && d_is_int == 1) ? 1 : 0) :
  ((ln == 6 && r(s, off + 0) == 110 && r(s, off + 1) == 117 && r(s, off + 2) == 109 && r(s, off + 3) == 98 && r(s, off + 4) == 101 && r(s, off + 5) == 114) ? (dtag == 4 ? 1 : 0) :
  ((ln == 6 && r(s, off + 0) == 115 && r(s, off + 1) == 116 && r(s, off + 2) == 114 && r(s, off + 3) == 105 && r(s, off + 4) == 110 && r(s, off + 5) == 103) ? (dtag == 5 ? 1 : 0) :
  ((ln == 5 && r(s, off + 0) == 97 && r(s, off + 1) == 114 && r(s, off + 2) == 114 && r(s, off + 3) == 97 && r(s, off + 4) == 121) ? (dtag == 6 ? 1 : 0) :
  ((ln == 6 && r(s, off + 0) == 111 && r(s, off + 1) == 98 && r(s, off + 2) == 106 && r(s, off + 3) == 101 && r(s, off + 4) == 99 && r(s, off + 5) == 116) ? (dtag == 7 ? 1 : 0) : 0))))));

fn eval_kw_disp(s:ints, kw:int, dn:int, sn:int, dtag:int, koff:int, klen:int) -> ints =
  (klen == 4 && r(s, koff + 0) == 36 && r(s, koff + 1) == 114 && r(s, koff + 2) == 101 && r(s, koff + 3) == 102) ? w(s, 1013, 6) :
  ((klen == 4 && r(s, koff + 0) == 116 && r(s, koff + 1) == 121 && r(s, koff + 2) == 112 && r(s, koff + 3) == 101) ? b_push_cnt(s, r(s, kw) == 5 ? check_type_str(s, dtag, r(s, dn + 2), r(s, kw + 1), r(s, kw + 2)) : 0) :
  ((klen == 4 && r(s, koff + 0) == 101 && r(s, koff + 1) == 110 && r(s, koff + 2) == 117 && r(s, koff + 3) == 109) ? b_push_1073(iterate(enum_step, 64, w(w(s, 1072, r(s, kw + 1)), 1073, 0))) :
  ((klen == 5 && r(s, koff + 0) == 99 && r(s, koff + 1) == 111 && r(s, koff + 2) == 110 && r(s, koff + 3) == 115 && r(s, koff + 4) == 116) ? b_push_1049(nodes_equal(s, dn, kw)) :
  ((klen == 9 && r(s, koff + 0) == 109 && r(s, koff + 1) == 105 && r(s, koff + 2) == 110 && r(s, koff + 3) == 76 && r(s, koff + 4) == 101 && r(s, koff + 5) == 110 && r(s, koff + 6) == 103 && r(s, koff + 7) == 116 && r(s, koff + 8) == 104) ? b_push_cnt(s, dtag == 5 ? (r(s, dn + 2) >= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 9 && r(s, koff + 0) == 109 && r(s, koff + 1) == 97 && r(s, koff + 2) == 120 && r(s, koff + 3) == 76 && r(s, koff + 4) == 101 && r(s, koff + 5) == 110 && r(s, koff + 6) == 103 && r(s, koff + 7) == 116 && r(s, koff + 8) == 104) ? b_push_cnt(s, dtag == 5 ? (r(s, dn + 2) <= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 7 && r(s, koff + 0) == 109 && r(s, koff + 1) == 105 && r(s, koff + 2) == 110 && r(s, koff + 3) == 105 && r(s, koff + 4) == 109 && r(s, koff + 5) == 117 && r(s, koff + 6) == 109) ? b_push_cnt(s, dtag == 4 ? (r(s, dn + 1) >= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 7 && r(s, koff + 0) == 109 && r(s, koff + 1) == 97 && r(s, koff + 2) == 120 && r(s, koff + 3) == 105 && r(s, koff + 4) == 109 && r(s, koff + 5) == 117 && r(s, koff + 6) == 109) ? b_push_cnt(s, dtag == 4 ? (r(s, dn + 1) <= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 16 && r(s, koff + 0) == 101 && r(s, koff + 1) == 120 && r(s, koff + 2) == 99 && r(s, koff + 3) == 108 && r(s, koff + 4) == 117 && r(s, koff + 5) == 115 && r(s, koff + 6) == 105 && r(s, koff + 7) == 118 && r(s, koff + 8) == 101 && r(s, koff + 9) == 77 && r(s, koff + 10) == 105 && r(s, koff + 11) == 110 && r(s, koff + 12) == 105 && r(s, koff + 13) == 109 && r(s, koff + 14) == 117 && r(s, koff + 15) == 109) ? b_push_cnt(s, dtag == 4 ? (r(s, dn + 1) > r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 16 && r(s, koff + 0) == 101 && r(s, koff + 1) == 120 && r(s, koff + 2) == 99 && r(s, koff + 3) == 108 && r(s, koff + 4) == 117 && r(s, koff + 5) == 115 && r(s, koff + 6) == 105 && r(s, koff + 7) == 118 && r(s, koff + 8) == 101 && r(s, koff + 9) == 77 && r(s, koff + 10) == 97 && r(s, koff + 11) == 120 && r(s, koff + 12) == 105 && r(s, koff + 13) == 109 && r(s, koff + 14) == 117 && r(s, koff + 15) == 109) ? b_push_cnt(s, dtag == 4 ? (r(s, dn + 1) < r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 10 && r(s, koff + 0) == 109 && r(s, koff + 1) == 117 && r(s, koff + 2) == 108 && r(s, koff + 3) == 116 && r(s, koff + 4) == 105 && r(s, koff + 5) == 112 && r(s, koff + 6) == 108 && r(s, koff + 7) == 101 && r(s, koff + 8) == 79 && r(s, koff + 9) == 102) ? b_push_cnt(s, dtag != 4 ? 1 : (r(s, kw + 1) <= 0 ? 0 : (r(s, dn + 1) % r(s, kw + 1) == 0 ? 1 : 0))) :
  ((klen == 8 && r(s, koff + 0) == 114 && r(s, koff + 1) == 101 && r(s, koff + 2) == 113 && r(s, koff + 3) == 117 && r(s, koff + 4) == 105 && r(s, koff + 5) == 114 && r(s, koff + 6) == 101 && r(s, koff + 7) == 100) ? (dtag != 7 ? s : b_push_1066(iterate(req_step, 64, w(w(s, 1070, r(s, kw + 1)), 1066, 1)))) :
  ((klen == 13 && r(s, koff + 0) == 109 && r(s, koff + 1) == 105 && r(s, koff + 2) == 110 && r(s, koff + 3) == 80 && r(s, koff + 4) == 114 && r(s, koff + 5) == 111 && r(s, koff + 6) == 112 && r(s, koff + 7) == 101 && r(s, koff + 8) == 114 && r(s, koff + 9) == 116 && r(s, koff + 10) == 105 && r(s, koff + 11) == 101 && r(s, koff + 12) == 115) ? b_push_cnt(s, dtag == 7 ? (r(s, dn + 2) >= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 13 && r(s, koff + 0) == 109 && r(s, koff + 1) == 97 && r(s, koff + 2) == 120 && r(s, koff + 3) == 80 && r(s, koff + 4) == 114 && r(s, koff + 5) == 111 && r(s, koff + 6) == 112 && r(s, koff + 7) == 101 && r(s, koff + 8) == 114 && r(s, koff + 9) == 116 && r(s, koff + 10) == 105 && r(s, koff + 11) == 101 && r(s, koff + 12) == 115) ? b_push_cnt(s, dtag == 7 ? (r(s, dn + 2) <= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 20 && r(s, koff + 0) == 97 && r(s, koff + 1) == 100 && r(s, koff + 2) == 100 && r(s, koff + 3) == 105 && r(s, koff + 4) == 116 && r(s, koff + 5) == 105 && r(s, koff + 6) == 111 && r(s, koff + 7) == 110 && r(s, koff + 8) == 97 && r(s, koff + 9) == 108 && r(s, koff + 10) == 80 && r(s, koff + 11) == 114 && r(s, koff + 12) == 111 && r(s, koff + 13) == 112 && r(s, koff + 14) == 101 && r(s, koff + 15) == 114 && r(s, koff + 16) == 116 && r(s, koff + 17) == 105 && r(s, koff + 18) == 101 && r(s, koff + 19) == 115) ? ((dtag != 7 || r(s, kw) != 2) ? s : eval_addp(s, dn, sn)) :
  ((klen == 10 && r(s, koff + 0) == 112 && r(s, koff + 1) == 114 && r(s, koff + 2) == 111 && r(s, koff + 3) == 112 && r(s, koff + 4) == 101 && r(s, koff + 5) == 114 && r(s, koff + 6) == 116 && r(s, koff + 7) == 105 && r(s, koff + 8) == 101 && r(s, koff + 9) == 115) ? (dtag != 7 ? s : iterate(push_prop_step, 64, w(s, 1070, r(s, kw + 1)))) :
  ((klen == 8 && r(s, koff + 0) == 109 && r(s, koff + 1) == 105 && r(s, koff + 2) == 110 && r(s, koff + 3) == 73 && r(s, koff + 4) == 116 && r(s, koff + 5) == 101 && r(s, koff + 6) == 109 && r(s, koff + 7) == 115) ? b_push_cnt(s, dtag == 6 ? (r(s, dn + 2) >= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 8 && r(s, koff + 0) == 109 && r(s, koff + 1) == 97 && r(s, koff + 2) == 120 && r(s, koff + 3) == 73 && r(s, koff + 4) == 116 && r(s, koff + 5) == 101 && r(s, koff + 6) == 109 && r(s, koff + 7) == 115) ? b_push_cnt(s, dtag == 6 ? (r(s, dn + 2) <= r(s, kw + 1) ? 1 : 0) : 1) :
  ((klen == 11 && r(s, koff + 0) == 117 && r(s, koff + 1) == 110 && r(s, koff + 2) == 105 && r(s, koff + 3) == 113 && r(s, koff + 4) == 117 && r(s, koff + 5) == 101 && r(s, koff + 6) == 73 && r(s, koff + 7) == 116 && r(s, koff + 8) == 101 && r(s, koff + 9) == 109 && r(s, koff + 10) == 115) ? ((dtag != 6 || r(s, kw) != 3) ? s : b_push_not_1066(iterate(uniq_outer_step, 64, w(w(s, 1070, r(s, dn + 1)), 1066, 0)))) :
  ((klen == 5 && r(s, koff + 0) == 105 && r(s, koff + 1) == 116 && r(s, koff + 2) == 101 && r(s, koff + 3) == 109 && r(s, koff + 4) == 115) ? (dtag != 6 ? s : iterate(push_items_step, 64, w(s, 1070, r(s, dn + 1)))) :
  ((klen == 11 && r(s, koff + 0) == 112 && r(s, koff + 1) == 114 && r(s, koff + 2) == 101 && r(s, koff + 3) == 102 && r(s, koff + 4) == 105 && r(s, koff + 5) == 120 && r(s, koff + 6) == 73 && r(s, koff + 7) == 116 && r(s, koff + 8) == 101 && r(s, koff + 9) == 109 && r(s, koff + 10) == 115) ? (dtag != 6 ? s : iterate(push_prefix_step, 64, w(w(s, 1070, r(s, dn + 1)), 1071, r(s, kw + 1)))) :
  ((klen == 5 && r(s, koff + 0) == 97 && r(s, koff + 1) == 108 && r(s, koff + 2) == 108 && r(s, koff + 3) == 79 && r(s, koff + 4) == 102) ? iterate(push_comb_step, 64, w(w(f_push(s, 1, 0, 0, 0, r(s, kw + 2), 0), 1076, r(s, 1076) + 1), 1070, r(s, kw + 1))) :
  ((klen == 5 && r(s, koff + 0) == 97 && r(s, koff + 1) == 110 && r(s, koff + 2) == 121 && r(s, koff + 3) == 79 && r(s, koff + 4) == 102) ? iterate(push_comb_step, 64, w(w(f_push(s, 2, 0, 0, 0, r(s, kw + 2), 0), 1076, r(s, 1076) + 1), 1070, r(s, kw + 1))) :
  ((klen == 5 && r(s, koff + 0) == 111 && r(s, koff + 1) == 110 && r(s, koff + 2) == 101 && r(s, koff + 3) == 79 && r(s, koff + 4) == 102) ? iterate(push_comb_step, 64, w(w(f_push(s, 3, 0, 0, 0, r(s, kw + 2), 0), 1076, r(s, 1076) + 1), 1070, r(s, kw + 1))) :
  ((klen == 3 && r(s, koff + 0) == 110 && r(s, koff + 1) == 111 && r(s, koff + 2) == 116) ? w(f_push(f_push(s, 4, 0, 0, 0, 1, 0), 0, dn, kw, 0, 0, 0), 1076, r(s, 1076) + 1) :
  s))))))))))))))))))))))));

fn eval_kw_step(s:ints, step:int) -> ints =
  (r(s, 1033) == 0 || r(s, 1013) != 0) ? s :
  w(eval_kw_disp(w(s, 1030, r(s, 1033)), r(s, 1033), r(s, 1031), r(s, 1032), r(s, r(s, 1031)), r(s, r(s, 1033) + 4), r(s, r(s, 1033) + 5)), 1033, r(s, r(s, 1033) + 3));

fn reduce_and_step(s:ints, step:int) -> ints =
  step >= r(s, 1082) ? s :
  w(w(s, 1018, r(s, 1018) - 1), 1083, r(s, r(s, 1018) - 1) == 1 ? r(s, 1083) : 0);

fn reduce_or_step(s:ints, step:int) -> ints =
  step >= r(s, 1082) ? s :
  w(w(s, 1018, r(s, 1018) - 1), 1083, r(s, r(s, 1018) - 1) == 1 ? 1 : r(s, 1083));

fn reduce_oneof_step(s:ints, step:int) -> ints =
  step >= r(s, 1082) ? s :
  w(w(s, 1018, r(s, 1018) - 1), 1083, r(s, 1083) + (r(s, r(s, 1018) - 1) == 1 ? 1 : 0));

fn eval_obj_patch(s:ints, f:int) -> ints =
  w(s, f + 4, r(s, 1076));

fn eval_obj(s:ints, f:int, dn:int, sn:int) -> ints =
  r(s, sn) == 3 ? b_push(s, 1) :
  (r(s, sn) == 2 ? b_push(s, 0) :
  (r(s, sn) != 7 ? b_push(s, 1) :
  eval_obj_patch(iterate(eval_kw_step, 32, f_push(w(w(w(w(s, 1031, dn), 1032, sn), 1033, r(s, sn + 1)), 1076, 0), 1, 0, 0, 0, 0, 0)), f)));

fn eval_red_and_fin(s:ints) -> ints = b_push(s, r(s, 1083));
fn eval_red_or_fin(s:ints) -> ints = b_push(s, r(s, 1083));
fn eval_red_oneof_fin(s:ints) -> ints = b_push(s, r(s, 1083) == 1 ? 1 : 0);

fn eval_disp(s:ints, f:int, op:int, dn:int, sn:int, acc:int) -> ints =
  op == 0 ? eval_obj(s, f, dn, sn) :
  (op == 1 ? eval_red_and_fin(iterate(reduce_and_step, 32, w(w(s, 1082, acc), 1083, 1))) :
  (op == 2 ? eval_red_or_fin(iterate(reduce_or_step, 32, w(w(s, 1082, acc), 1083, 0))) :
  (op == 3 ? eval_red_oneof_fin(iterate(reduce_oneof_step, 32, w(w(s, 1082, acc), 1083, 0))) :
  (op == 4 ? w(s, r(s, 1018) - 1, r(s, r(s, 1018) - 1) == 1 ? 0 : 1) : s))));

fn eval_step(s:ints, step:int) -> ints =
  (r(s, 1013) != 0 || r(s, 1017) <= 6400) ? s :
  eval_disp(w(s, 1017, r(s, 1017) - 6), r(s, 1017) - 6, r(s, r(s, 1017) - 6), r(s, r(s, 1017) - 5), r(s, r(s, 1017) - 4), r(s, r(s, 1017) - 2));

fn copy_sch_step(s:ints, i:int) -> ints = w(s, i, r(s, 256 + i));

fn validate_after_eval(s:ints) -> ints =
  r(s, 1013) != 0 ? w(s, 1014, 0) :
  w(s, 1014, r(s, 1018) > 6700 ? r(s, 6700) : 0);

fn validate_after_sch(s:ints, doc_root:int, slen:int) -> ints =
  r(s, 1002) != 0 ? w(w(s, 1013, r(s, 1002)), 1014, 0) :
  validate_after_eval(iterate(eval_step, 256, f_push(w(w(w(w(s, 1013, 0), 1014, 0), 1017, 6400), 1018, 6700), 0, doc_root, r(s, 1009), 0, 0, 0)));

fn validate_after_doc(s:ints, slen:int) -> ints =
  r(s, 1002) != 0 ? w(w(s, 1013, r(s, 1002)), 1014, 0) :
  validate_after_sch(parse_json(iterate(copy_sch_step, slen, s), 1, slen), r(s, 1008), slen);

fn validate_pair(s:ints, dlen:int, slen:int) -> ints =
  validate_after_doc(parse_json(s, 0, dlen), slen);

fn record_done(s:ints, idx:int, mode:int, pass:int) -> ints =
  w(w(w(w(w(s, 7000 + idx, pass), 1052, r(s, 1052) + 1),
    1051, r(s, 1051) + (pass == 1 ? 1 : 0)),
    1053, pass == 1 ? r(s, 1053) : idx),
    1054, r(s, 1054) + ((mode == 2 && pass == 1) ? 1 : 0));

fn record_calc(s:ints, idx:int, mode:int) -> ints =
  record_done(s, idx, mode,
    mode == 0 ? ((r(s, 1013) == 0 && r(s, 1014) == 1) ? 1 : 0) :
    (mode == 1 ? ((r(s, 1013) == 0 && r(s, 1014) == 0) ? 1 : 0) :
    (r(s, 1013) != 0 ? 1 : 0)));

fn record_check(s:ints, idx:int, mode:int, dlen:int, slen:int) -> ints =
  record_calc(validate_pair(s, dlen, slen), idx, mode);

fn doc_1(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 34), 1, 104), 2, 101), 3, 108), 4, 108), 5, 111), 6, 34);
fn sch_1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 115), 266, 116), 267, 114), 268, 105), 269, 110), 270, 103), 271, 34), 272, 125);
fn chk_1(s:ints) -> ints = record_check(sch_1(doc_1(s)), 1, 0, 7, 17);
fn doc_2(s:ints) -> ints = w(w(w(s, 0, 49), 1, 50), 2, 51);
fn sch_2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 115), 266, 116), 267, 114), 268, 105), 269, 110), 270, 103), 271, 34), 272, 125);
fn chk_2(s:ints) -> ints = record_check(sch_2(doc_2(s)), 2, 1, 3, 17);
fn doc_3(s:ints) -> ints = w(w(s, 0, 52), 1, 50);
fn sch_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 105), 266, 110), 267, 116), 268, 101), 269, 103), 270, 101), 271, 114), 272, 34), 273, 125);
fn chk_3(s:ints) -> ints = record_check(sch_3(doc_3(s)), 3, 0, 2, 18);
fn doc_4(s:ints) -> ints = w(w(w(s, 0, 51), 1, 46), 2, 53);
fn sch_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 105), 266, 110), 267, 116), 268, 101), 269, 103), 270, 101), 271, 114), 272, 34), 273, 125);
fn chk_4(s:ints) -> ints = record_check(sch_4(doc_4(s)), 4, 1, 3, 18);
fn doc_5(s:ints) -> ints = w(w(w(w(s, 0, 116), 1, 114), 2, 117), 3, 101);
fn sch_5(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 98), 266, 111), 267, 111), 268, 108), 269, 101), 270, 97), 271, 110), 272, 34), 273, 125);
fn chk_5(s:ints) -> ints = record_check(sch_5(doc_5(s)), 5, 0, 4, 18);
fn doc_6(s:ints) -> ints = w(w(w(w(s, 0, 110), 1, 117), 2, 108), 3, 108);
fn sch_6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 110), 266, 117), 267, 108), 268, 108), 269, 34), 270, 125);
fn chk_6(s:ints) -> ints = record_check(sch_6(doc_6(s)), 6, 0, 4, 15);
fn doc_7(s:ints) -> ints = w(w(w(w(s, 0, 49), 1, 50), 2, 46), 3, 53);
fn sch_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 110), 266, 117), 267, 109), 268, 98), 269, 101), 270, 114), 271, 34), 272, 125);
fn chk_7(s:ints) -> ints = record_check(sch_7(doc_7(s)), 7, 0, 4, 17);
fn doc_8(s:ints) -> ints = w(w(s, 0, 123), 1, 125);
fn sch_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 97), 266, 114), 267, 114), 268, 97), 269, 121), 270, 34), 271, 125);
fn chk_8(s:ints) -> ints = record_check(sch_8(doc_8(s)), 8, 1, 2, 16);
fn doc_9(s:ints) -> ints = w(w(w(s, 0, 34), 1, 98), 2, 34);
fn sch_9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 101), 259, 110), 260, 117), 261, 109), 262, 34), 263, 58), 264, 91), 265, 34), 266, 97), 267, 34), 268, 44), 269, 34), 270, 98), 271, 34), 272, 44), 273, 34), 274, 99), 275, 34), 276, 93), 277, 125);
fn chk_9(s:ints) -> ints = record_check(sch_9(doc_9(s)), 9, 0, 3, 22);
fn doc_10(s:ints) -> ints = w(w(w(s, 0, 34), 1, 100), 2, 34);
fn sch_10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 101), 259, 110), 260, 117), 261, 109), 262, 34), 263, 58), 264, 91), 265, 34), 266, 97), 267, 34), 268, 44), 269, 34), 270, 98), 271, 34), 272, 44), 273, 34), 274, 99), 275, 34), 276, 93), 277, 125);
fn chk_10(s:ints) -> ints = record_check(sch_10(doc_10(s)), 10, 1, 3, 22);
fn doc_11(s:ints) -> ints = w(s, 0, 50);
fn sch_11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 101), 259, 110), 260, 117), 261, 109), 262, 34), 263, 58), 264, 91), 265, 49), 266, 44), 267, 50), 268, 44), 269, 51), 270, 93), 271, 125);
fn chk_11(s:ints) -> ints = record_check(sch_11(doc_11(s)), 11, 0, 1, 16);
fn doc_12(s:ints) -> ints = w(w(w(w(s, 0, 34), 1, 111), 2, 107), 3, 34);
fn sch_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 99), 259, 111), 260, 110), 261, 115), 262, 116), 263, 34), 264, 58), 265, 34), 266, 111), 267, 107), 268, 34), 269, 125);
fn chk_12(s:ints) -> ints = record_check(sch_12(doc_12(s)), 12, 0, 4, 14);
fn doc_13(s:ints) -> ints = w(w(w(w(s, 0, 34), 1, 110), 2, 111), 3, 34);
fn sch_13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 99), 259, 111), 260, 110), 261, 115), 262, 116), 263, 34), 264, 58), 265, 34), 266, 111), 267, 107), 268, 34), 269, 125);
fn chk_13(s:ints) -> ints = record_check(sch_13(doc_13(s)), 13, 1, 4, 14);
fn doc_14(s:ints) -> ints = w(w(w(w(w(s, 0, 34), 1, 97), 2, 98), 3, 99), 4, 34);
fn sch_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 115), 266, 116), 267, 114), 268, 105), 269, 110), 270, 103), 271, 34), 272, 44), 273, 34), 274, 109), 275, 105), 276, 110), 277, 76), 278, 101), 279, 110), 280, 103), 281, 116), 282, 104), 283, 34), 284, 58), 285, 50), 286, 44), 287, 34), 288, 109), 289, 97), 290, 120), 291, 76), 292, 101), 293, 110), 294, 103), 295, 116), 296, 104), 297, 34), 298, 58), 299, 52), 300, 125);
fn chk_14(s:ints) -> ints = record_check(sch_14(doc_14(s)), 14, 0, 5, 45);
fn doc_15(s:ints) -> ints = w(w(w(s, 0, 34), 1, 97), 2, 34);
fn sch_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 115), 266, 116), 267, 114), 268, 105), 269, 110), 270, 103), 271, 34), 272, 44), 273, 34), 274, 109), 275, 105), 276, 110), 277, 76), 278, 101), 279, 110), 280, 103), 281, 116), 282, 104), 283, 34), 284, 58), 285, 50), 286, 125);
fn chk_15(s:ints) -> ints = record_check(sch_15(doc_15(s)), 15, 1, 3, 31);
fn doc_16(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 34), 1, 97), 2, 98), 3, 99), 4, 100), 5, 101), 6, 34);
fn sch_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 115), 266, 116), 267, 114), 268, 105), 269, 110), 270, 103), 271, 34), 272, 44), 273, 34), 274, 109), 275, 97), 276, 120), 277, 76), 278, 101), 279, 110), 280, 103), 281, 116), 282, 104), 283, 34), 284, 58), 285, 52), 286, 125);
fn chk_16(s:ints) -> ints = record_check(sch_16(doc_16(s)), 16, 1, 7, 31);
fn doc_17(s:ints) -> ints = w(s, 0, 53);
fn sch_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 109), 259, 105), 260, 110), 261, 105), 262, 109), 263, 117), 264, 109), 265, 34), 266, 58), 267, 53), 268, 44), 269, 34), 270, 109), 271, 97), 272, 120), 273, 105), 274, 109), 275, 117), 276, 109), 277, 34), 278, 58), 279, 49), 280, 48), 281, 125);
fn chk_17(s:ints) -> ints = record_check(sch_17(doc_17(s)), 17, 0, 1, 26);
fn doc_18(s:ints) -> ints = w(s, 0, 52);
fn sch_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 109), 259, 105), 260, 110), 261, 105), 262, 109), 263, 117), 264, 109), 265, 34), 266, 58), 267, 53), 268, 125);
fn chk_18(s:ints) -> ints = record_check(sch_18(doc_18(s)), 18, 1, 1, 13);
fn doc_19(s:ints) -> ints = w(s, 0, 53);
fn sch_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 101), 259, 120), 260, 99), 261, 108), 262, 117), 263, 115), 264, 105), 265, 118), 266, 101), 267, 77), 268, 105), 269, 110), 270, 105), 271, 109), 272, 117), 273, 109), 274, 34), 275, 58), 276, 53), 277, 125);
fn chk_19(s:ints) -> ints = record_check(sch_19(doc_19(s)), 19, 1, 1, 22);
fn doc_20(s:ints) -> ints = w(w(s, 0, 49), 1, 48);
fn sch_20(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 101), 259, 120), 260, 99), 261, 108), 262, 117), 263, 115), 264, 105), 265, 118), 266, 101), 267, 77), 268, 97), 269, 120), 270, 105), 271, 109), 272, 117), 273, 109), 274, 34), 275, 58), 276, 49), 277, 48), 278, 125);
fn chk_20(s:ints) -> ints = record_check(sch_20(doc_20(s)), 20, 1, 2, 23);
fn doc_21(s:ints) -> ints = w(w(s, 0, 49), 1, 50);
fn sch_21(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 105), 266, 110), 267, 116), 268, 101), 269, 103), 270, 101), 271, 114), 272, 34), 273, 44), 274, 34), 275, 109), 276, 117), 277, 108), 278, 116), 279, 105), 280, 112), 281, 108), 282, 101), 283, 79), 284, 102), 285, 34), 286, 58), 287, 52), 288, 125);
fn chk_21(s:ints) -> ints = record_check(sch_21(doc_21(s)), 21, 0, 2, 33);
fn doc_22(s:ints) -> ints = w(w(s, 0, 49), 1, 51);
fn sch_22(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 105), 266, 110), 267, 116), 268, 101), 269, 103), 270, 101), 271, 114), 272, 34), 273, 44), 274, 34), 275, 109), 276, 117), 277, 108), 278, 116), 279, 105), 280, 112), 281, 108), 282, 101), 283, 79), 284, 102), 285, 34), 286, 58), 287, 52), 288, 125);
fn chk_22(s:ints) -> ints = record_check(sch_22(doc_22(s)), 22, 1, 2, 33);
fn doc_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 44), 7, 34), 8, 98), 9, 34), 10, 58), 11, 34), 12, 120), 13, 34), 14, 125);
fn sch_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 111), 266, 98), 267, 106), 268, 101), 269, 99), 270, 116), 271, 34), 272, 44), 273, 34), 274, 114), 275, 101), 276, 113), 277, 117), 278, 105), 279, 114), 280, 101), 281, 100), 282, 34), 283, 58), 284, 91), 285, 34), 286, 97), 287, 34), 288, 44), 289, 34), 290, 98), 291, 34), 292, 93), 293, 44), 294, 34), 295, 112), 296, 114), 297, 111), 298, 112), 299, 101), 300, 114), 301, 116), 302, 105), 303, 101), 304, 115), 305, 34), 306, 58), 307, 123), 308, 34), 309, 97), 310, 34), 311, 58), 312, 123), 313, 34), 314, 116), 315, 121), 316, 112), 317, 101), 318, 34), 319, 58), 320, 34), 321, 105), 322, 110), 323, 116), 324, 101), 325, 103), 326, 101), 327, 114), 328, 34), 329, 125), 330, 44), 331, 34), 332, 98), 333, 34), 334, 58), 335, 123), 336, 34), 337, 116), 338, 121), 339, 112), 340, 101), 341, 34), 342, 58), 343, 34), 344, 115), 345, 116), 346, 114), 347, 105), 348, 110), 349, 103), 350, 34), 351, 125), 352, 125), 353, 125);
fn chk_23(s:ints) -> ints = record_check(sch_23(doc_23(s)), 23, 0, 15, 98);
fn doc_24(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 125);
fn sch_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 114), 259, 101), 260, 113), 261, 117), 262, 105), 263, 114), 264, 101), 265, 100), 266, 34), 267, 58), 268, 91), 269, 34), 270, 97), 271, 34), 272, 44), 273, 34), 274, 98), 275, 34), 276, 93), 277, 125);
fn chk_24(s:ints) -> ints = record_check(sch_24(doc_24(s)), 24, 1, 7, 22);
fn doc_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 44), 7, 34), 8, 99), 9, 34), 10, 58), 11, 50), 12, 125);
fn sch_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 112), 259, 114), 260, 111), 261, 112), 262, 101), 263, 114), 264, 116), 265, 105), 266, 101), 267, 115), 268, 34), 269, 58), 270, 123), 271, 34), 272, 97), 273, 34), 274, 58), 275, 123), 276, 34), 277, 116), 278, 121), 279, 112), 280, 101), 281, 34), 282, 58), 283, 34), 284, 105), 285, 110), 286, 116), 287, 101), 288, 103), 289, 101), 290, 114), 291, 34), 292, 125), 293, 125), 294, 44), 295, 34), 296, 97), 297, 100), 298, 100), 299, 105), 300, 116), 301, 105), 302, 111), 303, 110), 304, 97), 305, 108), 306, 80), 307, 114), 308, 111), 309, 112), 310, 101), 311, 114), 312, 116), 313, 105), 314, 101), 315, 115), 316, 34), 317, 58), 318, 102), 319, 97), 320, 108), 321, 115), 322, 101), 323, 125);
fn chk_25(s:ints) -> ints = record_check(sch_25(doc_25(s)), 25, 1, 13, 68);
fn doc_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 44), 7, 34), 8, 98), 9, 34), 10, 58), 11, 50), 12, 125);
fn sch_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 109), 259, 105), 260, 110), 261, 80), 262, 114), 263, 111), 264, 112), 265, 101), 266, 114), 267, 116), 268, 105), 269, 101), 270, 115), 271, 34), 272, 58), 273, 50), 274, 44), 275, 34), 276, 109), 277, 97), 278, 120), 279, 80), 280, 114), 281, 111), 282, 112), 283, 101), 284, 114), 285, 116), 286, 105), 287, 101), 288, 115), 289, 34), 290, 58), 291, 51), 292, 125);
fn chk_26(s:ints) -> ints = record_check(sch_26(doc_26(s)), 26, 0, 13, 37);
fn doc_27(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 125);
fn sch_27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 109), 259, 105), 260, 110), 261, 80), 262, 114), 263, 111), 264, 112), 265, 101), 266, 114), 267, 116), 268, 105), 269, 101), 270, 115), 271, 34), 272, 58), 273, 50), 274, 125);
fn chk_27(s:ints) -> ints = record_check(sch_27(doc_27(s)), 27, 1, 7, 19);
fn doc_28(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 91), 1, 49), 2, 44), 3, 50), 4, 44), 5, 51), 6, 93);
fn sch_28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 116), 259, 121), 260, 112), 261, 101), 262, 34), 263, 58), 264, 34), 265, 97), 266, 114), 267, 114), 268, 97), 269, 121), 270, 34), 271, 44), 272, 34), 273, 105), 274, 116), 275, 101), 276, 109), 277, 115), 278, 34), 279, 58), 280, 123), 281, 34), 282, 116), 283, 121), 284, 112), 285, 101), 286, 34), 287, 58), 288, 34), 289, 105), 290, 110), 291, 116), 292, 101), 293, 103), 294, 101), 295, 114), 296, 34), 297, 125), 298, 44), 299, 34), 300, 109), 301, 105), 302, 110), 303, 73), 304, 116), 305, 101), 306, 109), 307, 115), 308, 34), 309, 58), 310, 50), 311, 44), 312, 34), 313, 109), 314, 97), 315, 120), 316, 73), 317, 116), 318, 101), 319, 109), 320, 115), 321, 34), 322, 58), 323, 51), 324, 125);
fn chk_28(s:ints) -> ints = record_check(sch_28(doc_28(s)), 28, 0, 7, 69);
fn doc_29(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 91), 1, 49), 2, 44), 3, 34), 4, 120), 5, 34), 6, 93);
fn sch_29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 112), 259, 114), 260, 101), 261, 102), 262, 105), 263, 120), 264, 73), 265, 116), 266, 101), 267, 109), 268, 115), 269, 34), 270, 58), 271, 91), 272, 123), 273, 34), 274, 116), 275, 121), 276, 112), 277, 101), 278, 34), 279, 58), 280, 34), 281, 105), 282, 110), 283, 116), 284, 101), 285, 103), 286, 101), 287, 114), 288, 34), 289, 125), 290, 44), 291, 123), 292, 34), 293, 116), 294, 121), 295, 112), 296, 101), 297, 34), 298, 58), 299, 34), 300, 115), 301, 116), 302, 114), 303, 105), 304, 110), 305, 103), 306, 34), 307, 125), 308, 93), 309, 44), 310, 34), 311, 109), 312, 105), 313, 110), 314, 73), 315, 116), 316, 101), 317, 109), 318, 115), 319, 34), 320, 58), 321, 50), 322, 125);
fn chk_29(s:ints) -> ints = record_check(sch_29(doc_29(s)), 29, 0, 7, 67);
fn doc_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 91), 1, 123), 2, 34), 3, 97), 4, 34), 5, 58), 6, 49), 7, 125), 8, 44), 9, 123), 10, 34), 11, 97), 12, 34), 13, 58), 14, 50), 15, 125), 16, 93);
fn sch_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 117), 259, 110), 260, 105), 261, 113), 262, 117), 263, 101), 264, 73), 265, 116), 266, 101), 267, 109), 268, 115), 269, 34), 270, 58), 271, 116), 272, 114), 273, 117), 274, 101), 275, 125);
fn chk_30(s:ints) -> ints = record_check(sch_30(doc_30(s)), 30, 0, 17, 20);
fn doc_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 91), 1, 123), 2, 34), 3, 97), 4, 34), 5, 58), 6, 49), 7, 125), 8, 44), 9, 123), 10, 34), 11, 97), 12, 34), 13, 58), 14, 49), 15, 125), 16, 93);
fn sch_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 117), 259, 110), 260, 105), 261, 113), 262, 117), 263, 101), 264, 73), 265, 116), 266, 101), 267, 109), 268, 115), 269, 34), 270, 58), 271, 116), 272, 114), 273, 117), 274, 101), 275, 125);
fn chk_31(s:ints) -> ints = record_check(sch_31(doc_31(s)), 31, 1, 17, 20);
fn doc_32(s:ints) -> ints = w(s, 0, 54);
fn sch_32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 97), 259, 108), 260, 108), 261, 79), 262, 102), 263, 34), 264, 58), 265, 91), 266, 123), 267, 34), 268, 109), 269, 105), 270, 110), 271, 105), 272, 109), 273, 117), 274, 109), 275, 34), 276, 58), 277, 53), 278, 125), 279, 44), 280, 123), 281, 34), 282, 109), 283, 117), 284, 108), 285, 116), 286, 105), 287, 112), 288, 108), 289, 101), 290, 79), 291, 102), 292, 34), 293, 58), 294, 51), 295, 125), 296, 93), 297, 125);
fn chk_32(s:ints) -> ints = record_check(sch_32(doc_32(s)), 32, 0, 1, 42);
fn doc_33(s:ints) -> ints = w(s, 0, 51);
fn sch_33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 97), 259, 110), 260, 121), 261, 79), 262, 102), 263, 34), 264, 58), 265, 91), 266, 123), 267, 34), 268, 109), 269, 105), 270, 110), 271, 105), 272, 109), 273, 117), 274, 109), 275, 34), 276, 58), 277, 49), 278, 48), 279, 125), 280, 44), 281, 123), 282, 34), 283, 109), 284, 97), 285, 120), 286, 105), 287, 109), 288, 117), 289, 109), 290, 34), 291, 58), 292, 52), 293, 125), 294, 93), 295, 125);
fn chk_33(s:ints) -> ints = record_check(sch_33(doc_33(s)), 33, 0, 1, 40);
fn doc_34(s:ints) -> ints = w(s, 0, 54);
fn sch_34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 111), 259, 110), 260, 101), 261, 79), 262, 102), 263, 34), 264, 58), 265, 91), 266, 123), 267, 34), 268, 109), 269, 117), 270, 108), 271, 116), 272, 105), 273, 112), 274, 108), 275, 101), 276, 79), 277, 102), 278, 34), 279, 58), 280, 50), 281, 125), 282, 44), 283, 123), 284, 34), 285, 109), 286, 117), 287, 108), 288, 116), 289, 105), 290, 112), 291, 108), 292, 101), 293, 79), 294, 102), 295, 34), 296, 58), 297, 51), 298, 125), 299, 93), 300, 125);
fn chk_34(s:ints) -> ints = record_check(sch_34(doc_34(s)), 34, 1, 1, 45);
fn doc_35(s:ints) -> ints = w(w(w(w(s, 0, 34), 1, 111), 2, 107), 3, 34);
fn sch_35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 110), 259, 111), 260, 116), 261, 34), 262, 58), 263, 123), 264, 34), 265, 116), 266, 121), 267, 112), 268, 101), 269, 34), 270, 58), 271, 34), 272, 105), 273, 110), 274, 116), 275, 101), 276, 103), 277, 101), 278, 114), 279, 34), 280, 125), 281, 125);
fn chk_35(s:ints) -> ints = record_check(sch_35(doc_35(s)), 35, 0, 4, 26);
fn doc_36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 44), 7, 34), 8, 97), 9, 34), 10, 58), 11, 50), 12, 125);
fn sch_36(s:ints) -> ints = w(w(s, 256, 123), 257, 125);
fn chk_36(s:ints) -> ints = record_check(sch_36(doc_36(s)), 36, 2, 13, 2);
fn doc_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 91), 1, 91), 2, 91), 3, 91), 4, 91), 5, 91), 6, 91), 7, 91), 8, 91), 9, 91), 10, 91), 11, 91), 12, 91), 13, 91), 14, 91), 15, 91), 16, 91), 17, 49), 18, 93), 19, 93), 20, 93), 21, 93), 22, 93), 23, 93), 24, 93), 25, 93), 26, 93), 27, 93), 28, 93), 29, 93), 30, 93), 31, 93), 32, 93), 33, 93), 34, 93);
fn sch_37(s:ints) -> ints = w(w(s, 256, 123), 257, 125);
fn chk_37(s:ints) -> ints = record_check(sch_37(doc_37(s)), 37, 2, 35, 2);
fn doc_38(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 125);
fn sch_38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 123), 257, 34), 258, 36), 259, 114), 260, 101), 261, 102), 262, 34), 263, 58), 264, 34), 265, 104), 266, 116), 267, 116), 268, 112), 269, 115), 270, 58), 271, 47), 272, 47), 273, 101), 274, 118), 275, 105), 276, 108), 277, 46), 278, 101), 279, 120), 280, 97), 281, 109), 282, 112), 283, 108), 284, 101), 285, 47), 286, 115), 287, 46), 288, 106), 289, 115), 290, 111), 291, 110), 292, 34), 293, 125);
fn chk_38(s:ints) -> ints = record_check(sch_38(doc_38(s)), 38, 2, 7, 38);
fn doc_39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 123), 1, 34), 2, 97), 3, 34), 4, 58), 5, 49), 6, 125), 7, 32), 8, 116), 9, 114), 10, 97), 11, 105), 12, 108), 13, 105), 14, 110), 15, 103);
fn sch_39(s:ints) -> ints = w(w(s, 256, 123), 257, 125);
fn chk_39(s:ints) -> ints = record_check(sch_39(doc_39(s)), 39, 2, 16, 2);
fn doc_40(s:ints) -> ints = w(w(w(w(s, 0, 123), 1, 98), 2, 97), 3, 100);
fn sch_40(s:ints) -> ints = w(w(s, 256, 123), 257, 125);
fn chk_40(s:ints) -> ints = record_check(sch_40(doc_40(s)), 40, 2, 4, 2);

fn run_all(s:ints) -> ints = chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_9(chk_8(chk_7(chk_6(chk_5(chk_4(chk_3(chk_2(chk_1(w(w(w(w(s, 1051, 0), 1052, 0), 1053, 0), 1054, 0)))))))))))))))))))))))))))))))))))))))));

fn write_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 7936, 0), 7937, r(s, 1051)), 7938, r(s, 1052)), 7939, r(s, 1053)), 7940, r(s, 1054)), 7941, 1), 7942, 1246970696), 7943, (r(s, 1051) == r(s, 1052) && r(s, 1054) == 5) ? 1 : 0);

fn main(s:ints) -> ints = write_summary(run_all(s));
