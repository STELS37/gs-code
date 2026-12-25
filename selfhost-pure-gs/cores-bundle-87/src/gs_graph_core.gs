fn graph_provider_count() -> int = 2;

fn graph_is_provider_supported(provider_code: int) -> int =
    (provider_code == 1) ? 1
    : (provider_code == 2) ? 1
    : 0;

fn graph_analyze_route(is_manifest_basename: int) -> int =
    (is_manifest_basename != 0) ? 1 : 2;

fn graph_default_provider() -> int = 1;

fn graph_has_impact_export() -> int = 1;

fn graph_dispatch_target(is_manifest_basename: int, provider_override: int) -> int =
    (is_manifest_basename != 0) ? 1
    : (provider_override == 1) ? 1
    : (provider_override == 2) ? 2
    : 1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? graph_provider_count()
    : (mode == 1) ? graph_is_provider_supported(a1)
    : (mode == 2) ? graph_analyze_route(a1)
    : (mode == 3) ? graph_default_provider()
    : (mode == 4) ? graph_has_impact_export()
    : (mode == 5) ? graph_dispatch_target(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
