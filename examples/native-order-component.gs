// An independent order booking component. Available funds are a named
// resource supplied by the composition, not an independently copied cache.
state available:int = 120000;
state booked:int = 0;
invariant before.available >= 0;
invariant before.booked >= 0;
view order_value:int = state.booked;
op book(amount:int)
  requires arg.amount >= 0
  set * ensures after.booked == before.booked + arg.amount;
