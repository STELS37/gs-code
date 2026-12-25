// Pure-GS Zero-Libc HTTP Wallet & Loopback Backend Gate (Wave 7, 16-scalar)
// Replaces invariants of examples/http-wallet/backend/{api,ledger}.py
// and integration/http/backend.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1141..1148:
//   1141: non-loopback bind host (must be 127.0.0.1)
//   1142: invalid ephemeral port (must be 1024..65535)
//   1143: invalid listen backlog (must be 1..4096)
//   1144: invalid HTTP method (must be GET)
//   1145: invalid route path (must match /wallet/balance)
//   1146: ledger/API balance calculation mismatch (default 100 - 30 = 70)
//   1147: server readiness / lifespan / access_log violation
//   1148: socket close or HTTP 200 status violation

fn gs_http_wallet_gate_w7_eval(
  is_loopback:int,
  port:int,
  backlog:int,
  method_is_get:int,
  route_match:int,
  ledger_init:int,
  ledger_delta:int,
  ledger_val:int,
  api_balance:int,
  started_ok:int,
  lifespan_off:int,
  access_log_off:int,
  sock_closed:int,
  http_status:int,
  json_ready_ok:int,
  no_warn_err:int
) -> int
  ensures result == 0 || (result >= 1141 && result <= 1148)
  = is_loopback != 1 ? 1141 :
    (port < 1024 || port > 65535 ? 1142 :
    (backlog < 1 || backlog > 4096 ? 1143 :
    (method_is_get != 1 ? 1144 :
    (route_match != 1 ? 1145 :
    (ledger_init < 0 || ledger_delta < 0 || ledger_val != ledger_init - ledger_delta || api_balance != ledger_val ? 1146 :
    (started_ok != 1 || lifespan_off != 1 || access_log_off != 1 || json_ready_ok != 1 ? 1147 :
    (sock_closed != 1 || http_status != 200 || no_warn_err != 1 ? 1148 : 0)))))));
