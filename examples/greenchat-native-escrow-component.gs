// GreenChat Independent Escrow Component (for native `compose;` applications)
state funded:int = 500000;
state locked_deals:int = 0;
invariant before.funded >= 0;
invariant before.locked_deals >= 0;
view deal_volume:int = state.locked_deals;
op lock_deal(amount:int)
  requires arg.amount >= 0
  set * ensures after.locked_deals == before.locked_deals + arg.amount;
