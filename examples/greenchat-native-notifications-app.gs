// GreenChat Notifications & Rate-Limited Delivery Queue (Native GS Presentation + State)
state queued:int;
state delivered:int;
state suppressed:int;
state unread_badges:int;
state quota_per_hour:int;
state sent_this_hour:int;

invariant before.queued >= 0;
invariant before.delivered >= 0;
invariant before.suppressed >= 0;
invariant before.unread_badges >= 0;
invariant before.quota_per_hour >= 10 && before.quota_per_hour <= 500;
invariant before.sent_this_hour >= 0 && before.sent_this_hour <= before.quota_per_hour;

view total_processed:int = state.delivered + state.suppressed;
view quota_remaining:int = state.quota_per_hour - state.sent_this_hour;

op enqueue_alert(count:int)
  requires arg.count > 0 && arg.count <= 20
  set queued = before.queued + arg.count
  ensures after.queued == before.queued + arg.count;

op deliver_batch(count:int)
  requires arg.count > 0 && before.queued >= arg.count
  requires before.sent_this_hour + arg.count <= before.quota_per_hour
  set queued = before.queued - arg.count
  set delivered = before.delivered + arg.count
  set unread_badges = before.unread_badges + arg.count
  set sent_this_hour = before.sent_this_hour + arg.count
  ensures after.queued + after.delivered == before.queued + before.delivered
  ensures after.sent_this_hour <= after.quota_per_hour;

op suppress_muted(count:int)
  requires arg.count > 0 && before.queued >= arg.count
  set queued = before.queued - arg.count
  set suppressed = before.suppressed + arg.count
  ensures after.queued + after.suppressed == before.queued + before.suppressed;

op mark_read(count:int)
  requires arg.count > 0 && before.unread_badges >= arg.count
  set unread_badges = before.unread_badges - arg.count
  ensures after.unread_badges >= 0;

op reset_hourly_window()
  set sent_this_hour = 0
  ensures after.sent_this_hour == 0 && after.sent_this_hour <= after.quota_per_hour;

screen "GreenChat Notifications";
description "Verified push delivery queue, mute suppression, unread badges, and hourly rate limits.";
accent "#10b981";
grid summary "Delivery Queue" 3 min 180 gap 16;
  value q "Queued alerts" state.queued span 2 tone hero;
  value badges "Unread badges" state.unread_badges;
  value total "Processed total" view.total_processed;
  value rem "Quota remaining" view.quota_remaining;
end;
grid metrics "Counters" 3;
  value ok "Delivered" state.delivered;
  value muted "Suppressed" state.suppressed;
  value limit "Hourly quota" state.quota_per_hour;
end;
grid actions "Queue Actions" 3;
  action enqueue "Enqueue alerts" enqueue_alert;
  action deliver "Deliver batch" deliver_batch;
  action suppress "Suppress muted" suppress_muted;
  action read "Mark read" mark_read;
  action reset "Reset window" reset_hourly_window;
end;
end;
