// mcp_region_input_verify_guards_pure.gs — src/mcp-stdio.mjs:10686-10785
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: backend_ok(is_undef, is_source) -> 1/0
// mode 2: source_opts_ok(has_extra, iso_req, has_iso) -> 1/0
// mode 3: lane_width(type_k) -> 1=int/bool, 8=ints, 2=text, 0=bad
// mode 4: region_max_cnt(type_k) -> 536870911(ints), 2147483647(text), 0=other
// mode 5: layout_ok(allow_sc, reg_len, lane_len) -> 1/0
// mode 6: verify_entry_ok(has_fn, res_int, byte_len) -> 1/0 (1..65536)
fn mcp_bend_ok(iu: int, isr: int) -> int =
  iu != 0 || isr != 0 ? 1 : 0;

fn mcp_sopt_ok(he: int, ir: int, hi: int) -> int =
  he == 0 && (ir == 0 || hi != 0) ? 1 : 0;

fn mcp_lwidth(tk: int) -> int =
  tk == 1 || tk == 2 ? 1
  : tk == 3 ? 8
  : tk == 4 ? 2
  : 0;

fn mcp_rmax(tk: int) -> int =
  tk == 3 ? 536870911
  : tk == 4 ? 2147483647
  : 0;

fn mcp_lay_ok(asc: int, rl: int, ll: int) -> int =
  (asc != 0 || rl > 0) && ll <= 6 ? 1 : 0;

fn mcp_vent_ok(hf: int, ri: int, bl: int) -> int =
  hf != 0 && ri != 0 && bl > 0 && bl <= 65536 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_bend_ok(a, b)
  : mode == 2 ? mcp_sopt_ok(a, b, c)
  : mode == 3 ? mcp_lwidth(a)
  : mode == 4 ? mcp_rmax(a)
  : mode == 5 ? mcp_lay_ok(a, b, c)
  : mode == 6 ? mcp_vent_ok(a, b, c)
  : 0;
