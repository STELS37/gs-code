fn op_escape_code(ch:int) -> int =
  (ch == 38) ? 1 :
  (ch == 60) ? 2 :
  (ch == 62) ? 3 :
  (ch == 124) ? 4 :
  (ch == 13) ? 5 :
  (ch == 10) ? 6 :
  (ch == 91) ? 7 :
  (ch == 93) ? 8 :
  (ch == 126) ? 9 :
  (ch == 42) ? 10 :
  (ch == 95) ? 11 :
  (ch == 96) ? 12 : 0;

fn op_escape_len(ch:int) -> int =
  (ch == 38) ? 5 :
  (ch == 60) ? 4 :
  (ch == 62) ? 4 :
  (ch == 124) ? 6 :
  (ch == 91) ? 5 :
  (ch == 93) ? 5 :
  (ch == 126) ? 6 :
  (ch == 42) ? 5 :
  (ch == 95) ? 5 :
  (ch == 96) ? 5 : 1;

fn op_table_lines(rows:int) -> int =
  2 + rows;

fn op_section_mask(has_flow:int, has_contracts:int, has_change:int, has_vf_obs:int) -> int =
  1 +
  ((has_flow == 1) ? 2 : 0) +
  ((has_contracts == 1) ? 4 : 0) +
  ((has_change == 1) ? 8 : 0) +
  ((has_change == 1) ? ((has_vf_obs == 1) ? 16 : 0) : 0);

fn op_prop_rows(has_flow:int) -> int =
  8 + ((has_flow == 1) ? 3 : 0);

fn op_graph_base_lines(has_flow:int, has_contracts:int, has_change:int, node_cnt:int, edge_cnt:int, eff_cnt:int, bnd_cnt:int) -> int =
  (2 + op_prop_rows(has_flow)) +
  (2 + node_cnt) +
  (2 + edge_cnt) +
  (2 + eff_cnt) +
  (2 + bnd_cnt) +
  ((has_flow == 1) ? 6 : 0) +
  ((has_contracts == 1) ? 4 : 0) +
  ((has_change == 1) ? 4 : 0);

fn op_provider_lines(desc_cnt:int, total_caps:int, total_lims:int) -> int =
  5 + (6 * desc_cnt) + total_caps + total_lims;

fn op_is_generated(hdr_ok:int, nl_ok:int, total_len:int, min_len:int) -> int =
  (hdr_ok == 1) ? ((nl_ok == 1) ? ((total_len >= min_len) ? 1 : 0) : 0) : 0;

fn op_index_lines(desc_cnt:int, ex_cnt:int) -> int =
  11 + desc_cnt + ex_cnt;

fn dispatch_lo(op:int, a:int, b:int, c:int, d:int) -> int =
  (op == 1) ? op_escape_code(a) :
  (op == 2) ? op_escape_len(a) :
  (op == 3) ? op_table_lines(a) :
  (op == 4) ? op_section_mask(a, b, c, d) :
  (op == 5) ? op_prop_rows(a) : 0;

fn dispatch_hi(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op == 6) ? op_graph_base_lines(a, b, c, d, e, f, g) :
  (op == 7) ? op_provider_lines(a, b, c) :
  (op == 8) ? op_is_generated(a, b, c, d) :
  (op == 9) ? op_index_lines(a, b) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 5) ? dispatch_lo(op, a, b, c, d) : dispatch_hi(op, a, b, c, d, e, f, g);
