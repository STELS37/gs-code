// GreenChat Atomic Channel Settlement Cell Kernel (Native GS Physical Sublanguage)
cell channel_balances: exclusive = 536870912 count 1024;
cell settlement_audit: exclusive = 536875008 count 1024;
physical apply_settlement(slot:index(1024), delta)->word32
  load prev=channel_balances(slot);
  store channel_balances(slot)=prev+delta;
  store settlement_audit(slot)=prev;
  return prev+delta;
