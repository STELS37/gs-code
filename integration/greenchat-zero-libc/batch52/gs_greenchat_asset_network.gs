// Pure-GS zero-libc replacement of gs_greenchat_asset_network.c (batch52)
// is_gusd: 1=GUSD, 0=other (e.g. USDT); has_non_ws_legacy: 1 if legacy_chain has non-JS-ws char
fn wallet_legacy_chain_present(is_gusd: int, has_non_ws_legacy: int, has_legacy: int) -> int =
  (is_gusd != 0) ? 0 : ((has_legacy != 0 && has_non_ws_legacy != 0) ? 1 : 0);

fn is_internal_ledger_gusd(is_gusd: int, has_non_ws_legacy: int, has_legacy: int) -> int =
  (is_gusd != 0 && wallet_legacy_chain_present(is_gusd, has_non_ws_legacy, has_legacy) == 0) ? 1 : 0;

fn gs_greenchat_asset_network_main() -> int =
  let ok =
    ((wallet_legacy_chain_present(1, 1, 1) == 0) ? 1 : 0) +
    ((wallet_legacy_chain_present(0, 1, 1) == 1) ? 1 : 0) +
    ((wallet_legacy_chain_present(0, 0, 1) == 0) ? 1 : 0) +
    ((wallet_legacy_chain_present(0, 1, 0) == 0) ? 1 : 0) +
    ((is_internal_ledger_gusd(1, 1, 1) == 1) ? 1 : 0) +
    ((is_internal_ledger_gusd(0, 0, 0) == 0) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
