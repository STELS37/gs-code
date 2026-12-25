// Pure-GS zero-libc replacement of gs_greenchat_green_assets.c (batch56)
// asset_id tags: 1=GCN, 2=GUSD, 3=GEUR, 4=USDT; db_kind tags: 1=gfiat, 0=other/external
fn asset_first_is_G(asset_tag: int) -> int =
  (asset_tag == 1 || asset_tag == 2 || asset_tag == 3) ? 1 : 0;

fn green_asset_issuance_mode(asset_tag: int, db_kind_tag: int) -> int =
  (asset_tag == 1) ? 1 :
  ((asset_tag == 2) ? 2 :
  ((asset_first_is_G(asset_tag) == 0) ? 0 :
  ((db_kind_tag == 1) ? 2 : 0)));

fn gs_greenchat_green_assets_main() -> int =
  let ok =
    ((green_asset_issuance_mode(1, 0) == 1) ? 1 : 0) +
    ((green_asset_issuance_mode(2, 0) == 2) ? 1 : 0) +
    ((green_asset_issuance_mode(3, 1) == 2) ? 1 : 0) +
    ((green_asset_issuance_mode(3, 0) == 0) ? 1 : 0) +
    ((green_asset_issuance_mode(4, 1) == 0) ? 1 : 0)
  in
  (ok == 5) ? 0 : 1;
