/// Static costs used by both arithmetic extraction and implementation sharing.
/// One unit for a simple operation or binding, three for a product or call.
fn arithmetic_cost(simple:int,products:int,bindings:int,calls:int) -> int
  ensures result == simple + products * 3 + bindings + calls * 3
  ensures simple < 0 || products < 0 || bindings < 0 || calls < 0 || result >= 0
  = simple + bindings + (products + calls) * 3;

/// On equal cost, prefer fewer operations. Keep the first exact tie.
fn prefer_implementation(cost:int,operations:int,best_cost:int,best_operations:int) -> bool
  ensures result == (cost < best_cost || (cost == best_cost && operations < best_operations))
  ensures !result || cost <= best_cost
  = cost < best_cost || (cost == best_cost && operations < best_operations);
