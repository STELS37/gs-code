// mcp_linux_output_span_receipt_guards_pure.gs — src/mcp-stdio.mjs:10586-10685
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: compact_byte_ok(val) -> 1/0 (<= 255)
// mode 2: output_span_ok(out_b, min_b, st_val, ok_val, start_b, len_b) -> 1/0
// mode 3: reloc_order_ok(prev_t, cur_t, name_match) -> 1/0
// mode 4: branch_targets_ok(io_ok, rej_ok, alloc_ok, frame_ok) -> 1/0
// mode 5: exit_code_map(kind) -> 0,2,3,4,5 or 255
// mode 6: receipt_kind(is_borrowed) -> 1=verified, 2=reproduced
fn mcp_cbyte(v: int) -> int =
  v <= 255 ? 1 : 0;

fn mcp_ospan(ob: int, mb: int, sv: int, ov: int, sb: int, lb: int) -> int =
  ob >= mb && sv == ov && sb <= ob && lb <= ob - sb ? 1 : 0;

fn mcp_reloc(pt: int, ct: int, nm: int) -> int =
  nm != 0 && ct > pt ? 1 : 0;

fn mcp_btarg(io: int, rj: int, al: int, fr: int) -> int =
  io != 0 && rj != 0 && al != 0 && fr != 0 ? 1 : 0;

fn mcp_ecode(k: int) -> int =
  k == 0 ? 0
  : k == 1 ? 2
  : k == 2 ? 3
  : k == 3 ? 4
  : k == 4 ? 5
  : 255;

fn mcp_rkind(br: int) -> int =
  br != 0 ? 1 : 2;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_cbyte(a)
  : mode == 2 ? mcp_ospan(a, b, c, d, e, f)
  : mode == 3 ? mcp_reloc(a, b, c)
  : mode == 4 ? mcp_btarg(a, b, c, d)
  : mode == 5 ? mcp_ecode(a)
  : mode == 6 ? mcp_rkind(a)
  : 0;
