// Pure-GS zero-libc guard for test/helpers/mcp-elf-client.mjs
// buf[0]=mode (0=rpc_frame_guard, 1=selftest)
// buf[1]=jsonrpc_major (must be 2), buf[2]=id (>=1), buf[3]=payload_bytes (1..65536),
// buf[4]=transport_open (1), buf[5]=env_sanitized (1=default allowlist only)
fn mc_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn mc_eval(ver: int, id: int, sz: int, op: int, env_ok: int) -> int =
  op != 1 ? 201 :
  (env_ok != 1 ? 202 :
  (ver != 2 ? 203 :
  (id < 1 ? 204 :
  ((sz < 1 || sz > 65536) ? 205 : 0))));

fn test_mcp_client_env_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let id = ints_get(buf, 2, 0) in
     let fc = mc_eval(
       ints_get(buf, 1, 0), id, ints_get(buf, 3, 0),
       ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     fc == 0 ? mc_res(buf, 0, id) : mc_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (mc_eval(2, 1, 128, 1, 1) == 0 ? 1 : 0) +
              (mc_eval(1, 1, 128, 1, 1) == 203 ? 1 : 0) +
              (mc_eval(2, 1, 128, 0, 1) == 201 ? 1 : 0) in
     ok == 3 ? mc_res(buf, 0, 3) : mc_res(buf, 1, ok)) :
  mc_res(buf, 2, -1));
