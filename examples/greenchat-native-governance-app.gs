// GreenChat DAO Treasury & Fee-Governance Multi-Sig App (Native GS Presentation + State)
state treasury:int;
state reserved:int;
state fee_bps:int;
state quorum_votes:int;
state active_proposals:int;
state executed_proposals:int;


invariant before.treasury >= 0;
invariant before.reserved >= 0;
invariant before.fee_bps >= 5 && before.fee_bps <= 200;
invariant before.quorum_votes >= 2 && before.quorum_votes <= 9;
invariant before.active_proposals >= 0 && before.executed_proposals >= 0;

view total_dao_funds:int = state.treasury + state.reserved;

op create_proposal(grant:int)
  requires arg.grant > 0 && before.treasury >= arg.grant
  set treasury = before.treasury - arg.grant
  set reserved = before.reserved + arg.grant
  set active_proposals = before.active_proposals + 1
  ensures after.treasury + after.reserved == before.treasury + before.reserved
  ensures after.active_proposals == before.active_proposals + 1;

op execute_proposal(grant:int, approvals:int)
  requires arg.grant > 0 && before.reserved >= arg.grant
  requires before.active_proposals >= 1 && arg.approvals >= before.quorum_votes
  set reserved = before.reserved - arg.grant
  set active_proposals = before.active_proposals - 1
  set executed_proposals = before.executed_proposals + 1
  ensures after.executed_proposals == before.executed_proposals + 1
  ensures after.reserved == before.reserved - arg.grant;

op cancel_proposal(grant:int)
  requires arg.grant > 0 && before.reserved >= arg.grant && before.active_proposals >= 1
  set treasury = before.treasury + arg.grant
  set reserved = before.reserved - arg.grant
  set active_proposals = before.active_proposals - 1
  ensures after.treasury + after.reserved == before.treasury + before.reserved;

op update_fee_bps(next_fee:int, approvals:int)
  requires arg.next_fee >= 5 && arg.next_fee <= 200
  requires arg.approvals >= before.quorum_votes
  set fee_bps = arg.next_fee
  ensures after.fee_bps == arg.next_fee;

op update_quorum(next_quorum:int, approvals:int)
  requires arg.next_quorum >= 2 && arg.next_quorum <= 9
  requires arg.approvals >= before.quorum_votes
  set quorum_votes = arg.next_quorum
  ensures after.quorum_votes == arg.next_quorum;

screen "GreenChat DAO Governance";
description "Mathematically verified multi-sig treasury, grant escrow, and fee governance console.";
accent "#0ea5e9";
grid treasury_grid "DAO Treasury" 3 min 180 gap 16;
  value total "Total DAO funds" view.total_dao_funds span 2 tone hero;
  value free "Available treasury" state.treasury;
  value locked "Reserved for proposals" state.reserved;
end;
grid params "Governance Parameters" 4;
  value fee "Protocol fee (bps)" state.fee_bps;
  value quorum "Quorum votes" state.quorum_votes;
  value active "Active proposals" state.active_proposals;
  value done "Executed proposals" state.executed_proposals;
end;
grid actions "Governance Actions" 3;
  action propose "Create grant proposal" create_proposal;
  action execute "Execute proposal" execute_proposal;
  action cancel "Cancel proposal" cancel_proposal;
  action set_fee "Update protocol fee" update_fee_bps;
  action set_quorum "Update quorum" update_quorum;
end;
end;
