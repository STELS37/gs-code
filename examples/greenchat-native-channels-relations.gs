// GreenChat E2EE Channels, Memberships & Escrow Room Analytics (Native GS Relations)
relation channels(id:int, name:text, is_escrow:bool, active:bool) key(id);
relation memberships(id:int, channel_id:int, user_id:int, is_admin:bool, muted:bool) key(id);
relation messages(id:int, channel_id:int, sender_id:int, bytes:int, verified:bool) key(id);

group active_members from memberships where !row.muted by channel_id:int = row.channel_id aggregate members = count();

group admin_counts from memberships where row.is_admin && !row.muted by channel_id:int = row.channel_id aggregate admins = count();

group channel_traffic from messages where row.verified by channel_id:int = row.channel_id aggregate msg_count = count(), total_bytes = sum(row.bytes);

join escrow_channel_stats from channels, active_members on (left.id, right.channel_id) where left.is_escrow && left.active select channel_id:int = left.id, name:text = left.name, members:int = right.members;

join escrow_traffic from escrow_channel_stats, channel_traffic on (left.channel_id, right.channel_id) select channel_id:int = left.channel_id, name:text = left.name, members:int = left.members, msg_count:int = right.msg_count, total_bytes:int = right.total_bytes;

join governed_channels from channels, admin_counts on (left.id, right.channel_id) where left.active select channel_id:int = left.id, name:text = left.name, admins:int = right.admins;
