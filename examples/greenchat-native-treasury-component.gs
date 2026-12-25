// GreenChat Independent Treasury Component (for native `compose;` applications)
state available:int = 500000;
state reserve:int = 100000;
invariant before.available >= 0;
invariant before.reserve >= 0;
view total_treasury:int = state.available + state.reserve;
view can_fund:bool = state.available > 0;
op allocate(amount:int)
  requires arg.amount >= 0 && before.available >= arg.amount
  set available = before.available - arg.amount
  set reserve = before.reserve + arg.amount
  ensures after.available + after.reserve == before.available + before.reserve;
