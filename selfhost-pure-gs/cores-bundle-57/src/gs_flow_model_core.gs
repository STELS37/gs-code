fn at_valid(has_file:int, start:int, end:int, line:int, col:int) -> int =
  (has_file == 1 && start >= 0 && end >= start && line > 0 && col > 0) ? 1 : 0;

fn kind_valid(k:int) -> int =
  (k >= 1 && k <= 6) ? 1 : 0;

fn edge_kind_valid(k:int) -> int =
  (k >= 1 && k <= 7) ? 1 : 0;

fn cmp_val(a:int, b:int) -> int =
  a < b ? (0 - 1) : (a > b ? 1 : 0);

fn edge_add_allowed(from_id:int, to_id:int) -> int =
  (from_id != 0 && to_id != 0 && from_id != to_id) ? 1 : 0;

fn assert_flow_header(is_undef:int, schema_ok:int, has_ports:int, has_edges:int, has_bounds:int) -> int =
  is_undef == 1 ? 2 : ((schema_ok == 1 && has_ports == 1 && has_edges == 1 && has_bounds == 1) ? 1 : 0);

fn assert_port_ok(id_ok:int, dup:int, owner_ok:int, kind_id:int, name_ok:int, at_ok:int, hash_present:int, hash_valid:int) -> int =
  (id_ok == 1 && dup == 0 && owner_ok == 1 && kind_valid(kind_id) == 1 && name_ok == 1 && at_ok == 1 && (hash_present == 0 || hash_valid == 1)) ? 1 : 0;

fn assert_edge_ok(from_known:int, to_known:int, from_id:int, to_id:int, edge_kind_id:int, cert_ok:int, ev_len:int, ev_all_valid:int, dup:int) -> int =
  (from_known == 1 && to_known == 1 && from_id != to_id && edge_kind_valid(edge_kind_id) == 1 && cert_ok == 1 && ev_len > 0 && ev_all_valid == 1 && dup == 0) ? 1 : 0;

fn assert_boundary_ok(owner_ok:int, kind_ok:int, detail_ok:int, at_ok:int) -> int =
  (owner_ok == 1 && kind_ok == 1 && detail_ok == 1 && at_ok == 1) ? 1 : 0;

fn flow_impact_score(has_flow:int, affected_cnt:int, boundary_cnt:int) -> int =
  has_flow == 0 ? (0 - 1) : (affected_cnt * 1000 + boundary_cnt);

fn flow_changes_total(has_before:int, has_after:int, added_p:int, removed_p:int, mod_p:int, added_e:int, removed_e:int) -> int =
  (has_before == 0 || has_after == 0) ? (0 - 1) : (added_p + removed_p + mod_p + added_e + removed_e);

fn port_modified(has_old:int, name_eq:int, hash_eq:int) -> int =
  (has_old == 1 && (name_eq == 0 || hash_eq == 0)) ? 1 : 0;

fn dispatch(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int) -> int =
  op == 1 ? at_valid(s1, s2, s3, s4, s5) :
  op == 2 ? kind_valid(s1) :
  op == 3 ? edge_kind_valid(s1) :
  op == 4 ? cmp_val(s1, s2) :
  op == 5 ? edge_add_allowed(s1, s2) :
  op == 6 ? assert_flow_header(s1, s2, s3, s4, s5) :
  op == 7 ? assert_port_ok(s1, s2, s3, s4, s5, s6, s7, s8) :
  op == 8 ? assert_edge_ok(s1, s2, s3, s4, s5, s6, s7, s8, s9) :
  op == 9 ? assert_boundary_ok(s1, s2, s3, s4) :
  op == 10 ? flow_impact_score(s1, s2, s3) :
  op == 11 ? flow_changes_total(s1, s2, s3, s4, s5, s6, s7) :
  op == 12 ? port_modified(s1, s2, s3) :
  (0 - 99);
