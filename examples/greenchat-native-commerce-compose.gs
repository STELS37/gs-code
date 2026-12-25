// GreenChat Multi-Component Atomic Treasury & Escrow Composition (Native GS `compose;`)
compose;
use treasury "greenchat-native-treasury-component.gs";
use escrow "greenchat-native-escrow-component.gs";
share balance = treasury.available, escrow.funded;
view total_capital:int = view.treasury__total_treasury;
flow fund_deal(amount:int)
  call treasury.allocate
  call escrow.lock_deal
  ensures after.balance + after.treasury__reserve == before.balance + before.treasury__reserve
  ensures after.escrow__locked_deals == before.escrow__locked_deals + arg.amount;

screen "GreenChat Composed Treasury & Escrow";
grid overview "Capital Overview" 3 gap 12;
  value cash "Available balance" state.balance tone hero;
  value locked "Locked deals" view.escrow__deal_volume;
  value total "Total capital" view.total_capital;
end;
action fund "Fund escrow deal" fund_deal when view.treasury__can_fund;
end;
