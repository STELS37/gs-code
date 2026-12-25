// GreenChat 3-Component Full Atomic Stack: Wallet + Treasury + Escrow (Native GS `compose;`)
compose;
use wallet "greenchat-native-wallet-component.gs";
use treasury "greenchat-native-treasury-component.gs";
use escrow "greenchat-native-escrow-component.gs";
share balance = wallet.balance, treasury.available, escrow.funded;
view total_capital:int = state.balance + state.treasury__reserve;
view total_flow_out:int = state.wallet__withdrawn_total + state.escrow__locked_deals;
flow fund_deal(amount:int)
  call treasury.allocate
  call escrow.lock_deal
  ensures after.balance + after.treasury__reserve == before.balance + before.treasury__reserve
  ensures after.escrow__locked_deals == before.escrow__locked_deals + arg.amount;
flow top_up_and_fund(amount:int)
  call wallet.top_up
  call treasury.allocate
  call escrow.lock_deal
  ensures after.balance == before.balance
  ensures after.treasury__reserve == before.treasury__reserve + arg.amount
  ensures after.escrow__locked_deals == before.escrow__locked_deals + arg.amount;

screen "GreenChat Full Atomic Wallet, Treasury & Escrow";
grid overview "Unified Capital Overview" 4 gap 12;
  value cash "Shared Balance" state.balance tone hero;
  value reserve "Treasury Reserve" state.treasury__reserve;
  value locked "Locked Escrow" view.escrow__deal_volume;
  value withdrawn "Total Withdrawn" state.wallet__withdrawn_total;
end;
action fund "Fund escrow deal" fund_deal when view.treasury__can_fund;
action topup_fund "Top-up & fund deal" top_up_and_fund when view.wallet__can_withdraw;
end;
