fn om_is_bool(x:int) -> int = x == 0 || x == 1 ? 1 : 0;
fn om_gov_bad6(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=(a0<0||a0>120||a1<0||a1>100||a2<0||a2>30||a3<0||a3>100||om_is_bool(a4)==0||om_is_bool(a5)==0)?1:0;
fn om_gov_eval(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int,e0:int,e3:int,d0:int,d1:int,r0:int,r1:int,r2:int,r3:int)->int=om_gov_bad6(a0,a1,a2,a3,a4,a5)==1?-1:(a5==1||a0>=e0||a3>=e3?4:(a0>=d0||a1>=d1?2:(a0>=r0||a1>=r1||a2>=r2||a3>=r3||a4==0?1:0)));
fn om_gov_b701_e(b:int,t:int,a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,91+t,86+b+t,61+b+t,76+b+t,31+b+t,46+b+t,11+b+t,36+b+2*t);
fn om_gov_b701(d:int,a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=d>=1069?(d==1072?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(23,d-1069,a0,a1,a2,a3,a4,a5)):d>=1057?(d==1060||d==1064||d==1068?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(22,d>=1065?d-1059:(d>=1061?d-1058:d-1057),a0,a1,a2,a3,a4,a5)):d>=1045?(d==1048||d==1052||d==1056?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(21,d>=1053?d-1047:(d>=1049?d-1046:d-1045),a0,a1,a2,a3,a4,a5)):d>=1033?(d==1036||d==1040||d==1044?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(20,d>=1041?d-1035:(d>=1037?d-1034:d-1033),a0,a1,a2,a3,a4,a5)):d>=1021?(d==1024||d==1028||d==1032?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(19,d>=1029?d-1023:(d>=1025?d-1022:d-1021),a0,a1,a2,a3,a4,a5)):d>=1009?(d==1012||d==1016||d==1020?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(18,d>=1017?d-1011:(d>=1013?d-1010:d-1009),a0,a1,a2,a3,a4,a5)):d>=997?(d==1000||d==1004||d==1008?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(17,d>=1005?d-999:(d>=1001?d-998:d-997),a0,a1,a2,a3,a4,a5)):d>=985?(d==988||d==992||d==996?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(16,d>=993?d-987:(d>=989?d-986:d-985),a0,a1,a2,a3,a4,a5)):d>=973?(d==976||d==980||d==984?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(15,d>=981?d-975:(d>=977?d-974:d-973),a0,a1,a2,a3,a4,a5)):d>=961?(d==964||d==968||d==972?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(14,d>=969?d-963:(d>=965?d-962:d-961),a0,a1,a2,a3,a4,a5)):d>=949?(d==952||d==956||d==960?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(13,d>=957?d-951:(d>=953?d-950:d-949),a0,a1,a2,a3,a4,a5)):d>=937?(d==940||d==944||d==948?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(12,d>=945?d-939:(d>=941?d-938:d-937),a0,a1,a2,a3,a4,a5)):d>=925?(d==928||d==932||d==936?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(11,d>=933?d-927:(d>=929?d-926:d-925),a0,a1,a2,a3,a4,a5)):d>=913?(d==916||d==920||d==924?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(10,d>=921?d-915:(d>=917?d-914:d-913),a0,a1,a2,a3,a4,a5)):d>=901?(d==904||d==908||d==912?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(9,d>=909?d-903:(d>=905?d-902:d-901),a0,a1,a2,a3,a4,a5)):d>=897?(d==900?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(8,d-897,a0,a1,a2,a3,a4,a5)):d>=885?(d==888||d==892||d==896?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(7,d>=893?d-887:(d>=889?d-886:d-885),a0,a1,a2,a3,a4,a5)):d>=873?(d==876||d==880||d==884?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(6,d>=881?d-875:(d>=877?d-874:d-873),a0,a1,a2,a3,a4,a5)):d>=861?(d==864||d==868||d==872?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(5,d>=869?d-863:(d>=865?d-862:d-861),a0,a1,a2,a3,a4,a5)):d>=849?(d==852||d==856||d==860?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(4,d>=857?d-851:(d>=853?d-850:d-849),a0,a1,a2,a3,a4,a5)):d>=837?(d==840||d==844||d==848?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(3,d>=845?d-839:(d>=841?d-838:d-837),a0,a1,a2,a3,a4,a5)):d>=825?(d==828||d==832||d==836?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(2,d>=833?d-827:(d>=829?d-826:d-825),a0,a1,a2,a3,a4,a5)):d>=813?(d==816||d==820||d==824?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(1,d>=821?d-815:(d>=817?d-814:d-813),a0,a1,a2,a3,a4,a5)):d>=801?(d==804||d==808||d==812?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(0,d>=809?d-803:(d>=805?d-802:d-801),a0,a1,a2,a3,a4,a5)):d>=797?(d==800?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(8,d-797,a0,a1,a2,a3,a4,a5)):d>=785?(d-785==3||d-785==7||d-785==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(7,d>=793?d-787:(d>=789?d-786:d-785),a0,a1,a2,a3,a4,a5)):d>=773?(d-773==3||d-773==7||d-773==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(6,d>=781?d-775:(d>=777?d-774:d-773),a0,a1,a2,a3,a4,a5)):d>=761?(d-761==3||d-761==7||d-761==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(5,d>=769?d-763:(d>=765?d-762:d-761),a0,a1,a2,a3,a4,a5)):d>=749?(d-749==3||d-749==7||d-749==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(4,d>=757?d-751:(d>=753?d-750:d-749),a0,a1,a2,a3,a4,a5)):d>=737?(d-737==3||d-737==7||d-737==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(3,d>=745?d-739:(d>=741?d-738:d-737),a0,a1,a2,a3,a4,a5)):(d>=725?(d-725==3||d-725==7||d-725==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(2,d>=733?d-727:(d>=729?d-726:d-725),a0,a1,a2,a3,a4,a5)):(d>=713?(d-713==3||d-713==7||d-713==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(1,d>=721?d-715:(d>=717?d-714:d-713),a0,a1,a2,a3,a4,a5)):(d-701==3||d-701==7||d-701==11?om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35):om_gov_b701_e(0,d>=709?d-703:(d>=705?d-702:d-701),a0,a1,a2,a3,a4,a5))));
fn om_in_range(x:int, lo:int, hi:int) -> int = x >= lo && x <= hi ? 1 : 0;
fn om_host_is_de3(host_code:int) -> int = host_code == 1 ? 1 : 0;
fn om_role_can_act(role_id:int, required_level:int) -> int = role_id >= required_level ? 1 : 0;
fn om_is_terminal_state(state:int) -> int = state == 4 || state == 5 || state == 6 ? 1 : 0;
fn om_within_grace(elapsed_min:int, breach_min:int, grace_min:int) -> int =
elapsed_min <= breach_min + grace_min ? 1 : 0;
fn om_sec_fences_clear(live_opt_touch:int, secret_leak:int, path_traversal:int) -> int =
live_opt_touch == 0 && secret_leak == 0 && path_traversal == 0 ? 1 : 0;
fn om_gov_role_auth(role_id:int, required_level:int, active:int, attested:int, delegated:int, suspended:int) -> int =
om_in_range(role_id, 0, 10) == 0 || om_in_range(required_level, 0, 10) == 0 || om_is_bool(active) == 0 || om_is_bool(attested) == 0 || om_is_bool(delegated) == 0 || om_is_bool(suspended) == 0 ? -1 :
(suspended == 1 ? 0 :
(active == 0 ? 1 :
(attested == 0 && required_level >= 3 ? 2 :
(om_role_can_act(role_id, required_level) == 0 && delegated == 0 ? 3 : 4))));
fn om_gov_host_placement(host_code:int, root_ok:int, machine_ok:int, readonly_mode:int, target_locked:int, force_override:int) -> int =
om_in_range(host_code, 0, 3) == 0 || om_is_bool(root_ok) == 0 || om_is_bool(machine_ok) == 0 || om_is_bool(readonly_mode) == 0 || om_is_bool(target_locked) == 0 || om_is_bool(force_override) == 0 ? -1 :
(host_code == 2 ? 0 :
(om_host_is_de3(host_code) == 0 || machine_ok == 0 ? 1 :
(root_ok == 0 ? 2 :
(readonly_mode == 1 || (target_locked == 1 && force_override == 0) ? 3 : 4))));
fn om_gov_request_limits(payload_bytes:int, max_bytes:int, body_chars:int, max_body:int, token_chars:int, schema_ok:int) -> int =
payload_bytes < 0 || max_bytes <= 0 || body_chars < 0 || max_body <= 0 || token_chars < 0 || om_is_bool(schema_ok) == 0 ? -1 :
(schema_ok == 0 ? 0 :
(payload_bytes > max_bytes ? 1 :
(body_chars > max_body ? 2 :
(token_chars > 256 ? 3 : 4))));
fn om_gov_outreach_limits(sent_hour:int, hour_cap:int, sent_day:int, day_cap:int, cooldown_ok:int, opt_out:int) -> int =
sent_hour < 0 || hour_cap <= 0 || sent_day < 0 || day_cap <= 0 || om_is_bool(cooldown_ok) == 0 || om_is_bool(opt_out) == 0 ? -1 :
(opt_out == 1 ? 0 :
(sent_day >= day_cap ? 1 :
(sent_hour >= hour_cap ? 2 :
(cooldown_ok == 0 ? 3 : 4))));
fn om_gov_escalation_routing(severity:int, retries:int, max_retries:int, security_flag:int, finance_flag:int, owner_online:int) -> int =
om_in_range(severity, 0, 3) == 0 || retries < 0 || max_retries < 0 || om_is_bool(security_flag) == 0 || om_is_bool(finance_flag) == 0 || om_is_bool(owner_online) == 0 ? -1 :
(security_flag == 1 || severity == 3 ? 0 :
(finance_flag == 1 && severity >= 2 ? 1 :
(retries >= max_retries && max_retries > 0 ? 2 :
(owner_online == 0 ? 3 : 4))));
fn om_gov_cross_role_handoff(src_role:int, dst_role:int, signed:int, payload_ok:int, ack_pending:int, emergency_lane:int) -> int =
om_in_range(src_role, 0, 15) == 0 || om_in_range(dst_role, 0, 15) == 0 || om_is_bool(signed) == 0 || om_is_bool(payload_ok) == 0 || om_is_bool(ack_pending) == 0 || om_is_bool(emergency_lane) == 0 ? -1 :
(signed == 0 && emergency_lane == 0 ? 0 :
(payload_ok == 0 ? 1 :
(src_role == dst_role ? 2 :
(ack_pending == 1 && emergency_lane == 0 ? 3 : 4))));
fn om_gov_task_transition(cur_state:int, next_state:int, lock_owned:int, retries:int, max_retries:int, cancel_req:int) -> int =
om_in_range(cur_state, 0, 7) == 0 || om_in_range(next_state, 0, 7) == 0 || om_is_bool(lock_owned) == 0 || retries < 0 || max_retries < 0 || om_is_bool(cancel_req) == 0 ? -1 :
(om_is_terminal_state(cur_state) == 1 ? 0 :
(cancel_req == 1 && next_state == 6 ? 2 :
(cur_state == 2 && lock_owned == 0 ? 1 :
(next_state == 2 && retries > max_retries ? 3 : 4))));
fn om_gov_approval_gate(risk_level:int, amount_k:int, auto_limit_k:int, approved:int, dual_signed:int, expired:int) -> int =
om_in_range(risk_level, 0, 3) == 0 || amount_k < 0 || auto_limit_k < 0 || om_is_bool(approved) == 0 || om_is_bool(dual_signed) == 0 || om_is_bool(expired) == 0 ? -1 :
(expired == 1 ? 0 :
(risk_level >= 3 && dual_signed == 0 ? 1 :
(approved == 1 ? 4 :
(amount_k > auto_limit_k || risk_level >= 2 ? 2 : 3))));
fn om_gov_sla_budget(elapsed_min:int, warn_min:int, breach_min:int, paused:int, critical:int, grace_min:int) -> int =
elapsed_min < 0 || warn_min < 0 || breach_min <= 0 || warn_min > breach_min || grace_min < 0 || om_is_bool(paused) == 0 || om_is_bool(critical) == 0 ? -1 :
(paused == 1 && critical == 0 ? 3 :
(elapsed_min > breach_min && critical == 1 ? 0 :
(om_within_grace(elapsed_min, breach_min, grace_min) == 0 ? 1 :
(elapsed_min >= warn_min ? 2 : 4))));
fn om_gov_maintenance_window(in_window:int, approved_change:int, freeze_active:int, critical_job:int, backup_ok:int, dry_run:int) -> int =
om_is_bool(in_window) == 0 || om_is_bool(approved_change) == 0 || om_is_bool(freeze_active) == 0 || om_is_bool(critical_job) == 0 || om_is_bool(backup_ok) == 0 || om_is_bool(dry_run) == 0 ? -1 :
(dry_run == 1 ? 3 :
(freeze_active == 1 && critical_job == 0 ? 0 :
(backup_ok == 0 ? 1 :
(in_window == 0 || approved_change == 0 ? 2 : 4))));
fn om_gov_error_policy(err_kind:int, attempt:int, max_attempts:int, idempotent:int, dep_down:int, fatal_flag:int) -> int =
om_in_range(err_kind, 0, 4) == 0 || attempt < 0 || max_attempts < 0 || om_is_bool(idempotent) == 0 || om_is_bool(dep_down) == 0 || om_is_bool(fatal_flag) == 0 ? -1 :
(fatal_flag == 1 || err_kind == 4 ? 0 :
(err_kind == 0 || err_kind == 1 ? 1 :
(attempt >= max_attempts ? 2 :
((err_kind == 2 || err_kind == 3 || dep_down == 1) && idempotent == 1 ? 3 : 2))));
fn om_gov_circuit_breaker(state:int, failures:int, open_threshold:int, half_open_ok:int, cooldown_done:int, manual_reset:int) -> int =
om_in_range(state, 0, 2) == 0 || failures < 0 || open_threshold <= 0 || om_is_bool(half_open_ok) == 0 || om_is_bool(cooldown_done) == 0 || om_is_bool(manual_reset) == 0 ? -1 :
(manual_reset == 1 ? 3 :
(state == 1 && cooldown_done == 1 ? 2 :
(state == 1 ? 1 :
(state == 2 && half_open_ok == 1 ? 3 :
(state == 2 && half_open_ok == 0 ? 0 :
(failures >= open_threshold ? 0 : 4))))));
fn om_gov_security_boundary(live_opt_touch:int, secret_leak:int, path_traversal:int, inside_root:int, chattr_touch:int, isolated_tmp:int) -> int =
om_is_bool(live_opt_touch) == 0 || om_is_bool(secret_leak) == 0 || om_is_bool(path_traversal) == 0 || om_is_bool(inside_root) == 0 || om_is_bool(chattr_touch) == 0 || om_is_bool(isolated_tmp) == 0 ? -1 :
(live_opt_touch == 1 || chattr_touch == 1 ? 0 :
(secret_leak == 1 ? 1 :
(path_traversal == 1 ? 2 :
(om_sec_fences_clear(live_opt_touch, secret_leak, path_traversal) == 1 && inside_root == 0 && isolated_tmp == 0 ? 3 : 4))));
fn om_gov_release_guard(digest_ok:int, attested:int, clean_tree:int, rollback_ready:int, smoke_ok:int, canary_mode:int) -> int =
om_is_bool(digest_ok) == 0 || om_is_bool(attested) == 0 || om_is_bool(clean_tree) == 0 || om_is_bool(rollback_ready) == 0 || om_is_bool(smoke_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(digest_ok == 0 ? 0 :
(attested == 0 ? 1 :
(clean_tree == 0 && canary_mode == 0 ? 2 :
(rollback_ready == 0 || smoke_ok == 0 ? 3 : 4))));
fn om_gov_role_budget_window(role_id:int, spent_units:int, soft_cap:int, hard_cap:int, window_active:int, override_ok:int) -> int =
om_in_range(role_id, 0, 15) == 0 || spent_units < 0 || soft_cap < 0 || hard_cap <= 0 || soft_cap > hard_cap || om_is_bool(window_active) == 0 || om_is_bool(override_ok) == 0 ? -1 :
(spent_units >= hard_cap && override_ok == 0 ? 0 :
(window_active == 0 && override_ok == 0 ? 1 :
(spent_units >= hard_cap && override_ok == 1 ? 2 :
(spent_units >= soft_cap ? 3 : 4))));
fn om_gov_resource_quota(active_jobs:int, max_jobs:int, mem_mb:int, max_mem_mb:int, api_calls_min:int, priority_bypass:int) -> int =
active_jobs < 0 || max_jobs <= 0 || mem_mb < 0 || max_mem_mb <= 0 || api_calls_min < 0 || om_is_bool(priority_bypass) == 0 ? -1 :
(active_jobs >= max_jobs && priority_bypass == 0 ? 0 :
(mem_mb > max_mem_mb ? 1 :
(api_calls_min > 120 && priority_bypass == 0 ? 2 :
(priority_bypass == 1 && (active_jobs >= max_jobs || api_calls_min > 120) ? 3 : 4))));
fn om_gov_lock_arbitration(holder_prio:int, req_prio:int, lock_mode:int, lease_expired:int, owner_same:int, preempt_allowed:int) -> int =
om_in_range(holder_prio, 0, 10) == 0 || om_in_range(req_prio, 0, 10) == 0 || om_is_bool(lock_mode) == 0 || om_is_bool(lease_expired) == 0 || om_is_bool(owner_same) == 0 || om_is_bool(preempt_allowed) == 0 ? -1 :
(owner_same == 1 ? (lock_mode == 0 ? 3 : 4) :
(lease_expired == 1 ? 2 :
(lock_mode == 0 ? 3 :
(preempt_allowed == 1 && req_prio > holder_prio ? 1 : 0))));
fn om_gov_cross_domain_conflict(dom_a:int, dom_b:int, code_a:int, code_b:int, freeze_active:int, quorum_ok:int) -> int =
om_in_range(dom_a, 1, 14) == 0 || om_in_range(dom_b, 1, 14) == 0 || om_in_range(code_a, 0, 4) == 0 || om_in_range(code_b, 0, 4) == 0 || om_is_bool(freeze_active) == 0 || om_is_bool(quorum_ok) == 0 ? -1 :
(((dom_a == 2 || dom_a == 13 || dom_a == 14) && code_a <= 2) || ((dom_b == 2 || dom_b == 13 || dom_b == 14) && code_b <= 2) ? 0 :
(freeze_active == 1 && (code_a == 4 || code_b == 4) ? 1 :
(code_a == code_b && quorum_ok == 0 ? 2 :
(dom_a >= dom_b ? 3 : 4))));
fn om_gov_queue_priority(severity:int, sla_left_min:int, wait_min:int, role_tier:int, queue_pct:int, starvation_boost:int) -> int =
om_in_range(severity, 0, 3) == 0 || sla_left_min < 0 || wait_min < 0 || om_in_range(role_tier, 0, 5) == 0 || om_in_range(queue_pct, 0, 100) == 0 || om_is_bool(starvation_boost) == 0 ? -1 :
(severity == 3 || sla_left_min <= 5 ? 0 :
(starvation_boost == 1 || wait_min >= 60 || (severity == 2 && role_tier >= 3) ? 1 :
(queue_pct >= 95 && severity == 0 ? 4 :
(severity == 2 || sla_left_min <= 30 || role_tier >= 4 ? 2 : 3))));
fn om_gov_dispatch_admission(queue_depth:int, max_depth:int, role_in_flight:int, role_cap:int, maint_hold:int, critical_lane:int) -> int =
queue_depth < 0 || max_depth <= 0 || role_in_flight < 0 || role_cap <= 0 || om_is_bool(maint_hold) == 0 || om_is_bool(critical_lane) == 0 ? -1 :
(critical_lane == 1 ? 3 :
(maint_hold == 1 ? 1 :
(queue_depth >= max_depth ? 0 :
(role_in_flight >= role_cap ? 2 : 4))));
fn om_audit_tier_lo(dom_eff:int) -> int =
(dom_eff == 2 || dom_eff == 13 || dom_eff == 14 ? 1 : (dom_eff == 1 || dom_eff == 5 || dom_eff == 6 ? 2 : (dom_eff >= 15 && dom_eff <= 20 ? 4 : (dom_eff >= 21 && dom_eff <= 24 ? 5 : (dom_eff >= 25 && dom_eff <= 28 ? 6 : (dom_eff >= 29 && dom_eff <= 32 ? 7 : (dom_eff >= 33 && dom_eff <= 36 ? 8 : (dom_eff >= 37 && dom_eff <= 40 ? 9 : (dom_eff >= 41 && dom_eff <= 44 ? 10 : (dom_eff >= 45 && dom_eff <= 48 ? 11 : (dom_eff >= 49 && dom_eff <= 52 ? 12 : (dom_eff >= 53 && dom_eff <= 56 ? 13 : (dom_eff >= 57 && dom_eff <= 60 ? 14 : (dom_eff >= 61 && dom_eff <= 64 ? 15 : (dom_eff >= 65 && dom_eff <= 68 ? 16 : (dom_eff >= 69 && dom_eff <= 72 ? 17 : (dom_eff >= 73 && dom_eff <= 76 ? 18 : (dom_eff >= 77 && dom_eff <= 80 ? 19 : (dom_eff >= 81 && dom_eff <= 84 ? 20 : (dom_eff >= 85 && dom_eff <= 88 ? 21 : (dom_eff >= 89 && dom_eff <= 92 ? 22 : (dom_eff >= 93 && dom_eff <= 96 ? 23 : (dom_eff >= 97 && dom_eff <= 100 ? 24 : 3)))))))))))))))))))))));
fn om_audit_tier(dom_eff:int) -> int =
(dom_eff <= 100 ? om_audit_tier_lo(dom_eff) : (dom_eff >= 101 && dom_eff <= 104 ? 25 : (dom_eff >= 105 && dom_eff <= 108 ? 26 : (dom_eff >= 109 && dom_eff <= 112 ? 27 : (dom_eff >= 113 && dom_eff <= 116 ? 28 : (dom_eff >= 117 && dom_eff <= 120 ? 29 : (dom_eff >= 121 && dom_eff <= 124 ? 30 : (dom_eff >= 125 && dom_eff <= 128 ? 31 : (dom_eff >= 129 && dom_eff <= 132 ? 32 : (dom_eff >= 133 && dom_eff <= 136 ? 33 : (dom_eff >= 137 && dom_eff <= 140 ? 34 : (dom_eff >= 141 && dom_eff <= 144 ? 35 : (dom_eff >= 145 && dom_eff <= 148 ? 36 : (dom_eff >= 149 && dom_eff <= 152 ? 37 : (dom_eff >= 153 && dom_eff <= 156 ? 38 : (dom_eff >= 157 && dom_eff <= 160 ? 39 : (dom_eff >= 161 && dom_eff <= 164 ? 40 : (dom_eff >= 165 && dom_eff <= 168 ? 41 : (dom_eff >= 169 && dom_eff <= 172 ? 42 : (dom_eff >= 173 && dom_eff <= 176 ? 43 : (dom_eff >= 177 && dom_eff <= 180 ? 44 : (dom_eff >= 181 && dom_eff <= 184 ? 45 : (dom_eff >= 185 && dom_eff <= 188 ? 46 : (dom_eff >= 189 && dom_eff <= 192 ? 47 : (dom_eff >= 193 && dom_eff <= 196 ? 48 : (dom_eff >= 197 && dom_eff <= 200 ? 49 : (dom_eff >= 201 && dom_eff <= 204 ? 50 : (dom_eff >= 205 && dom_eff <= 208 ? 51 : (dom_eff >= 209 && dom_eff <= 212 ? 52 : (dom_eff >= 213 && dom_eff <= 216 ? 53 : (dom_eff >= 217 && dom_eff <= 220 ? 54 : (dom_eff >= 221 && dom_eff <= 224 ? 55 : (dom_eff >= 225 && dom_eff <= 228 ? 56 : (dom_eff >= 229 && dom_eff <= 232 ? 57 : (dom_eff >= 233 && dom_eff <= 236 ? 58 : (dom_eff >= 237 && dom_eff <= 240 ? 59 : (dom_eff >= 241 && dom_eff <= 244 ? 60 : (dom_eff >= 245 && dom_eff <= 248 ? 61 : (dom_eff >= 249 && dom_eff <= 252 ? 62 : (dom_eff >= 253 && dom_eff <= 256 ? 63 : (dom_eff >= 257 && dom_eff <= 260 ? 64 : (dom_eff >= 261 && dom_eff <= 264 ? 65 : (dom_eff >= 265 && dom_eff <= 268 ? 66 : (dom_eff >= 269 && dom_eff <= 272 ? 67 : (dom_eff >= 273 && dom_eff <= 276 ? 68 : (dom_eff >= 277 && dom_eff <= 280 ? 69 : (dom_eff >= 281 && dom_eff <= 284 ? 70 : (dom_eff >= 285 && dom_eff <= 288 ? 71 : (dom_eff >= 289 && dom_eff <= 292 ? 72 : (dom_eff >= 293 && dom_eff <= 296 ? 73 : (dom_eff >= 297 && dom_eff <= 300 ? 74 : (dom_eff >= 301 && dom_eff <= 304 ? 75 : (dom_eff >= 305 && dom_eff <= 308 ? 76 : (dom_eff >= 309 && dom_eff <= 312 ? 77 : (dom_eff >= 313 && dom_eff <= 316 ? 78 : (dom_eff >= 317 && dom_eff <= 320 ? 79 : (dom_eff >= 321 && dom_eff <= 324 ? 80 : (dom_eff >= 325 && dom_eff <= 328 ? 81 : (dom_eff >= 329 && dom_eff <= 332 ? 82 : (dom_eff >= 333 && dom_eff <= 336 ? 83 : (dom_eff >= 337 && dom_eff <= 340 ? 84 : (dom_eff >= 341 && dom_eff <= 344 ? 85 : (dom_eff >= 345 && dom_eff <= 348 ? 86 : (dom_eff >= 349 && dom_eff <= 352 ? 87 : (dom_eff >= 353 && dom_eff <= 356 ? 88 : (dom_eff >= 357 && dom_eff <= 360 ? 89 : (dom_eff >= 361 && dom_eff <= 364 ? 90 : (dom_eff >= 365 && dom_eff <= 368 ? 91 : (dom_eff >= 369 && dom_eff <= 372 ? 92 : (dom_eff >= 373 && dom_eff <= 376 ? 93 : (dom_eff >= 377 && dom_eff <= 380 ? 94 : (dom_eff >= 381 && dom_eff <= 384 ? 95 : (dom_eff >= 385 && dom_eff <= 388 ? 96 : (dom_eff >= 389 && dom_eff <= 392 ? 97 : (dom_eff >= 393 && dom_eff <= 396 ? 98 : (dom_eff >= 397 && dom_eff <= 400 ? 99 : (dom_eff >= 401 && dom_eff <= 404 ? 100 : (dom_eff >= 405 && dom_eff <= 408 ? 101 : (dom_eff >= 409 && dom_eff <= 412 ? 102 : (dom_eff >= 413 && dom_eff <= 416 ? 103 : (dom_eff >= 417 && dom_eff <= 420 ? 104 : (dom_eff >= 421 && dom_eff <= 424 ? 105 : (dom_eff >= 425 && dom_eff <= 428 ? 106 : (dom_eff >= 429 && dom_eff <= 432 ? 107 : (dom_eff >= 433 && dom_eff <= 436 ? 108 : (dom_eff >= 437 && dom_eff <= 440 ? 109 : (dom_eff >= 441 && dom_eff <= 444 ? 110 : (dom_eff >= 445 && dom_eff <= 448 ? 111 : (dom_eff >= 449 && dom_eff <= 452 ? 112 : (dom_eff >= 453 && dom_eff <= 456 ? 113 : (dom_eff >= 457 && dom_eff <= 460 ? 114 : (dom_eff >= 461 && dom_eff <= 464 ? 115 : (dom_eff >= 465 && dom_eff <= 468 ? 116 : (dom_eff >= 469 && dom_eff <= 472 ? 117 : (dom_eff >= 473 && dom_eff <= 476 ? 118 : (dom_eff >= 477 && dom_eff <= 480 ? 119 : (dom_eff >= 481 && dom_eff <= 484 ? 120 : (dom_eff >= 485 && dom_eff <= 488 ? 121 : (dom_eff >= 489 && dom_eff <= 492 ? 122 : (dom_eff >= 493 && dom_eff <= 496 ? 123 : (dom_eff >= 497 && dom_eff <= 500 ? 124 : (dom_eff >= 501 && dom_eff <= 504 ? 125 : (dom_eff >= 505 && dom_eff <= 508 ? 126 : (dom_eff >= 509 && dom_eff <= 512 ? 127 : (dom_eff >= 513 && dom_eff <= 516 ? 128 : (dom_eff >= 517 && dom_eff <= 520 ? 129 : (dom_eff >= 521 && dom_eff <= 524 ? 130 : (dom_eff >= 525 && dom_eff <= 528 ? 131 : (dom_eff >= 529 && dom_eff <= 532 ? 132 : (dom_eff >= 533 && dom_eff <= 536 ? 133 : (dom_eff >= 537 && dom_eff <= 540 ? 134 : (dom_eff >= 541 && dom_eff <= 544 ? 135 : (dom_eff >= 545 && dom_eff <= 548 ? 136 : (dom_eff >= 549 && dom_eff <= 552 ? 137 : (dom_eff >= 553 && dom_eff <= 556 ? 138 : (dom_eff >= 557 && dom_eff <= 560 ? 139 : (dom_eff >= 561 && dom_eff <= 564 ? 140 : (dom_eff >= 565 && dom_eff <= 568 ? 141 : (dom_eff >= 569 && dom_eff <= 572 ? 142 : (dom_eff >= 573 && dom_eff <= 576 ? 143 : (dom_eff >= 577 && dom_eff <= 580 ? 144 : (dom_eff >= 581 && dom_eff <= 584 ? 145 : (dom_eff >= 585 && dom_eff <= 588 ? 146 : (dom_eff >= 589 && dom_eff <= 592 ? 147 : (dom_eff >= 593 && dom_eff <= 596 ? 148 : (dom_eff >= 597 && dom_eff <= 600 ? 149 : (dom_eff >= 601 && dom_eff <= 604 ? 150 : (dom_eff >= 605 && dom_eff <= 608 ? 151 : (dom_eff >= 609 && dom_eff <= 612 ? 152 : (dom_eff >= 613 && dom_eff <= 616 ? 153 : (dom_eff >= 617 && dom_eff <= 620 ? 154 : (dom_eff >= 621 && dom_eff <= 624 ? 155 : (dom_eff >= 625 && dom_eff <= 628 ? 156 : (dom_eff >= 629 && dom_eff <= 632 ? 157 : (dom_eff >= 633 && dom_eff <= 636 ? 158 : (dom_eff >= 637 && dom_eff <= 640 ? 159 : (dom_eff >= 641 && dom_eff <= 644 ? 160 : (dom_eff >= 645 && dom_eff <= 648 ? 161 : (dom_eff >= 649 && dom_eff <= 652 ? 162 : (dom_eff >= 653 && dom_eff <= 656 ? 163 : (dom_eff >= 657 && dom_eff <= 660 ? 164 : (dom_eff >= 661 && dom_eff <= 664 ? 165 : (dom_eff >= 665 && dom_eff <= 668 ? 166 : (dom_eff >= 669 && dom_eff <= 672 ? 167 : (dom_eff >= 673 && dom_eff <= 676 ? 168 : (dom_eff >= 677 && dom_eff <= 680 ? 169 : (dom_eff >= 681 && dom_eff <= 684 ? 170 : (dom_eff >= 685 && dom_eff <= 688 ? 171 : (dom_eff >= 689 && dom_eff <= 692 ? 172 : (dom_eff >= 693 && dom_eff <= 696 ? 173 : (dom_eff >= 697 && dom_eff <= 700 ? 174 : (dom_eff >= 801 && dom_eff <= 1072 ? (dom_eff >= 1069 ? 267 : (dom_eff >= 1065 ? 266 : (dom_eff >= 1061 ? 265 : (dom_eff >= 1057 ? 264 : (dom_eff >= 1053 ? 263 : (dom_eff >= 1049 ? 262 : (dom_eff >= 1045 ? 261 : (dom_eff >= 1041 ? 260 : (dom_eff >= 1037 ? 259 : (dom_eff >= 1033 ? 258 : (dom_eff >= 1029 ? 257 : (dom_eff >= 1025 ? 256 : (dom_eff >= 1021 ? 255 : (dom_eff >= 1017 ? 254 : (dom_eff >= 1013 ? 253 : (dom_eff >= 1009 ? 252 : (dom_eff >= 1005 ? 251 : (dom_eff >= 1001 ? 250 : (dom_eff >= 997 ? 249 : (dom_eff >= 993 ? 248 : (dom_eff >= 989 ? 247 : (dom_eff >= 985 ? 246 : (dom_eff >= 981 ? 245 : (dom_eff >= 977 ? 244 : (dom_eff >= 973 ? 243 : (dom_eff >= 969 ? 242 : (dom_eff >= 965 ? 241 : (dom_eff >= 961 ? 240 : (dom_eff >= 957 ? 239 : (dom_eff >= 953 ? 238 : (dom_eff >= 949 ? 237 : (dom_eff >= 945 ? 236 : (dom_eff >= 941 ? 235 : (dom_eff >= 937 ? 234 : (dom_eff >= 933 ? 233 : (dom_eff >= 929 ? 232 : (dom_eff >= 925 ? 231 : (dom_eff >= 921 ? 230 : (dom_eff >= 917 ? 229 : (dom_eff >= 913 ? 228 : (dom_eff >= 909 ? 227 : (dom_eff >= 905 ? 226 : (dom_eff >= 901 ? 225 : (dom_eff >= 897 ? 224 : (dom_eff >= 893 ? 223 : (dom_eff >= 889 ? 222 : (dom_eff >= 885 ? 221 : (dom_eff >= 881 ? 220 : (dom_eff >= 877 ? 219 : (dom_eff >= 873 ? 218 : (dom_eff >= 869 ? 217 : (dom_eff >= 865 ? 216 : (dom_eff >= 861 ? 215 : (dom_eff >= 857 ? 214 : (dom_eff >= 853 ? 213 : (dom_eff >= 849 ? 212 : (dom_eff >= 845 ? 211 : (dom_eff >= 841 ? 210 : (dom_eff >= 837 ? 209 : (dom_eff >= 833 ? 208 : (dom_eff >= 829 ? 207 : (dom_eff >= 825 ? 206 : (dom_eff >= 821 ? 205 : (dom_eff >= 817 ? 204 : (dom_eff >= 813 ? 203 : (dom_eff >= 809 ? 202 : (dom_eff >= 805 ? 201 : 200))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))) : (dom_eff >= 701 && dom_eff <= 800 ? (dom_eff >= 797 ? 199 : (dom_eff >= 793 ? 198 : (dom_eff >= 789 ? 197 : (dom_eff >= 785 ? 196 : (dom_eff >= 781 ? 195 : (dom_eff >= 777 ? 194 : (dom_eff >= 773 ? 193 : (dom_eff >= 769 ? 192 : (dom_eff >= 765 ? 191 : (dom_eff >= 761 ? 190 : (dom_eff >= 757 ? 189 : (dom_eff >= 753 ? 188 : (dom_eff >= 749 ? 187 : (dom_eff >= 745 ? 186 : (dom_eff >= 741 ? 185 : (dom_eff >= 737 ? 184 : (dom_eff >= 733 ? 183 : (dom_eff >= 729 ? 182 : (dom_eff >= 725 ? 181 : (dom_eff >= 721 ? 180 : (dom_eff >= 717 ? 179 : (dom_eff >= 713 ? 178 : (dom_eff >= 709 ? 177 : (dom_eff >= 705 ? 176 : 175)))))))))))))))))))))))) : 3)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn om_audit_seal(dom_eff:int, raw_code:int) -> int =
raw_code < 0 ? -1 :
om_audit_tier(dom_eff) * 100000 + dom_eff * 1000 + raw_code * 10 + (raw_code == 4 ? 1 : 0);
fn om_audit_emergency_seal(dom_eff:int) -> int =
990000 + dom_eff;
fn om_gov_quota_fallback(provider_status:int, quota_pct:int, fallback_ready:int, critical_biz:int, degrade_level:int, allow_cached:int) -> int =
om_in_range(provider_status, 0, 2) == 0 || om_in_range(quota_pct, 0, 100) == 0 || om_is_bool(fallback_ready) == 0 || om_is_bool(critical_biz) == 0 || om_in_range(degrade_level, 0, 3) == 0 || om_is_bool(allow_cached) == 0 ? -1 :
(provider_status == 2 && quota_pct > 10 && degrade_level == 0 ? 4 :
(fallback_ready == 1 && (provider_status <= 1 || quota_pct <= 10) ? 1 :
(critical_biz == 1 && provider_status == 1 && degrade_level <= 2 ? 3 :
(allow_cached == 1 && (provider_status == 0 || quota_pct <= 5) ? 2 :
(provider_status == 2 && quota_pct > 0 ? 4 : 0)))));
fn om_gov_worker_circuit_breaker(worker_state:int, consec_fails:int, fail_thresh:int, healthy_peers:int, probe_ok:int, biz_critical:int) -> int =
om_in_range(worker_state, 0, 2) == 0 || consec_fails < 0 || fail_thresh <= 0 || healthy_peers < 0 || om_is_bool(probe_ok) == 0 || om_is_bool(biz_critical) == 0 ? -1 :
(worker_state == 2 && probe_ok == 1 ? 2 :
((worker_state == 2 || consec_fails >= fail_thresh) && healthy_peers > 0 ? 3 :
(worker_state == 2 || consec_fails >= fail_thresh ? 0 :
(worker_state == 1 && biz_critical == 0 ? 1 : 4))));
fn om_gov_safe_rollback(err_rate_pct:int, rollback_thresh_pct:int, canary_only:int, prev_good_ready:int, state_migrated:int, manual_hold:int) -> int =
om_in_range(err_rate_pct, 0, 100) == 0 || om_in_range(rollback_thresh_pct, 1, 100) == 0 || om_is_bool(canary_only) == 0 || om_is_bool(prev_good_ready) == 0 || om_is_bool(state_migrated) == 0 || om_is_bool(manual_hold) == 0 ? -1 :
(manual_hold == 1 ? 0 :
(err_rate_pct >= rollback_thresh_pct ?
(state_migrated == 1 ? 2 :
(prev_good_ready == 1 && canary_only == 0 ? 1 :
(canary_only == 1 ? 3 : 0))) :
4));
fn om_gov_critical_priority_guard(degrade_tier:int, biz_tier:int, revenue_impact:int, sec_override:int, sla_breach_risk:int, budget_left_ok:int) -> int =
om_in_range(degrade_tier, 0, 3) == 0 || om_in_range(biz_tier, 0, 3) == 0 || om_is_bool(revenue_impact) == 0 || om_is_bool(sec_override) == 0 || om_is_bool(sla_breach_risk) == 0 || om_is_bool(budget_left_ok) == 0 ? -1 :
(sec_override == 1 ? 0 :
(degrade_tier == 0 && budget_left_ok == 1 ? 4 :
(biz_tier == 3 || (revenue_impact == 1 && sla_breach_risk == 1) ? 1 :
(biz_tier == 2 && degrade_tier <= 2 ? 2 : 3))));
fn om_gov_adaptive_sla_extend(elapsed_min:int, sla_min:int, ext_used:int, ext_max:int, dep_incident:int, critical_biz:int) -> int =
elapsed_min < 0 || sla_min <= 0 || ext_used < 0 || ext_max < 0 || om_is_bool(dep_incident) == 0 || om_is_bool(critical_biz) == 0 ? -1 :
(elapsed_min <= sla_min ? 4 :
(dep_incident == 1 && ext_used < ext_max ? 2 :
(critical_biz == 1 && ext_used < ext_max ? 3 :
(ext_used >= ext_max && ext_max > 0 ? 1 : 0))));
fn om_gov_release_window_freeze(in_crit_window:int, sec_hotfix:int, biz_peak_pct:int, freeze_override:int, rollback_verified:int, change_approved:int) -> int =
om_is_bool(in_crit_window) == 0 || om_is_bool(sec_hotfix) == 0 || om_in_range(biz_peak_pct, 0, 100) == 0 || om_is_bool(freeze_override) == 0 || om_is_bool(rollback_verified) == 0 || om_is_bool(change_approved) == 0 ? -1 :
(sec_hotfix == 1 ?
(rollback_verified == 1 ? 3 : 1) :
(in_crit_window == 1 && freeze_override == 0 ? 0 :
(biz_peak_pct >= 80 && freeze_override == 0 ? 0 :
(change_approved == 0 ? 2 : 4))));
fn om_gov_worker_pool_balance(pool_a_pct:int, pool_b_pct:int, max_pct:int, affinity_a:int, pool_b_healthy:int, spill_allowed:int) -> int =
om_in_range(pool_a_pct, 0, 100) == 0 || om_in_range(pool_b_pct, 0, 100) == 0 || om_in_range(max_pct, 1, 100) == 0 || om_is_bool(affinity_a) == 0 || om_is_bool(pool_b_healthy) == 0 || om_is_bool(spill_allowed) == 0 ? -1 :
(pool_a_pct >= max_pct && (pool_b_healthy == 0 || pool_b_pct >= max_pct || spill_allowed == 0) ?
(affinity_a == 1 && spill_allowed == 0 ? 2 : 0) :
(pool_a_pct >= max_pct && pool_b_healthy == 1 && spill_allowed == 1 ? 1 :
(affinity_a == 1 ? 4 :
(pool_b_healthy == 1 && pool_b_pct < pool_a_pct ? 3 : 4))));
fn om_gov_p0_p1_preemption(req_prio:int, bg_running:int, headroom_pct:int, can_preempt_bg:int, starve_bg_flag:int, queue_crit:int) -> int =
om_in_range(req_prio, 0, 3) == 0 || bg_running < 0 || om_in_range(headroom_pct, 0, 100) == 0 || om_is_bool(can_preempt_bg) == 0 || om_is_bool(starve_bg_flag) == 0 || om_is_bool(queue_crit) == 0 ? -1 :
(req_prio == 0 && headroom_pct < 15 && bg_running > 0 && can_preempt_bg == 1 ? 1 :
(req_prio == 1 && headroom_pct < 15 && bg_running > 0 && can_preempt_bg == 1 && starve_bg_flag == 0 ? 2 :
(req_prio >= 2 && queue_crit == 1 ? 3 :
(headroom_pct == 0 ? 0 : 4))));
fn om_gov_tenant_isolation_quota(tenant_tier:int, tenant_used_pct:int, cross_tenant_req:int, noisy_neighbor:int, isolated_ns_ok:int, burst_credit:int) -> int =
om_in_range(tenant_tier, 0, 3) == 0 || om_in_range(tenant_used_pct, 0, 100) == 0 || om_is_bool(cross_tenant_req) == 0 || om_is_bool(noisy_neighbor) == 0 || om_is_bool(isolated_ns_ok) == 0 || om_is_bool(burst_credit) == 0 ? -1 :
(cross_tenant_req == 1 && tenant_tier < 3 ? 0 :
(isolated_ns_ok == 0 ? 1 :
(noisy_neighbor == 1 && tenant_tier < 2 ? 2 :
(tenant_used_pct >= 90 ?
(burst_credit == 1 ? 3 : 2) :
4))));
fn om_gov_burst_rate_shed(rps_pct:int, burst_pct:int, req_class:int, shed_active:int, queue_wait_ms:int, allow_grace:int) -> int =
om_in_range(rps_pct, 0, 150) == 0 || om_in_range(burst_pct, 0, 150) == 0 || om_in_range(req_class, 0, 3) == 0 || om_is_bool(shed_active) == 0 || queue_wait_ms < 0 || om_is_bool(allow_grace) == 0 ? -1 :
(req_class == 3 ? (rps_pct > 130 && allow_grace == 0 ? 1 : 4) :
(shed_active == 1 && req_class == 0 ? 0 :
(burst_pct > 100 && allow_grace == 1 && req_class >= 1 ? 3 :
(rps_pct >= 100 ? (req_class == 1 ? 2 : (req_class == 0 ? 0 : 1)) :
(queue_wait_ms > 500 && req_class == 0 ? 1 : 4)))));
fn om_gov_incident_escalation(sev:int, age_min:int, ack_done:int, oncall_online:int, repeat_count:int, auto_remed_ok:int) -> int =
om_in_range(sev, 0, 3) == 0 || age_min < 0 || om_is_bool(ack_done) == 0 || om_is_bool(oncall_online) == 0 || repeat_count < 0 || om_is_bool(auto_remed_ok) == 0 ? -1 :
(sev == 3 && (ack_done == 0 || age_min >= 10 || repeat_count >= 3) ? 0 :
(auto_remed_ok == 1 && sev <= 1 ? 1 :
(oncall_online == 0 ? 2 :
(ack_done == 0 && (age_min >= 15 || repeat_count >= 2) ? 3 : 4))));
fn om_gov_dlq_recovery(dlq_attempts:int, max_dlq_attempts:int, poison_msg:int, schema_valid:int, idempotent:int, dep_healthy:int) -> int =
dlq_attempts < 0 || max_dlq_attempts <= 0 || om_is_bool(poison_msg) == 0 || om_is_bool(schema_valid) == 0 || om_is_bool(idempotent) == 0 || om_is_bool(dep_healthy) == 0 ? -1 :
(poison_msg == 1 ? 0 :
(schema_valid == 0 ? 1 :
(dlq_attempts >= max_dlq_attempts ? 2 :
(dep_healthy == 0 ? 4 :
(idempotent == 1 ? 3 : 0)))));
fn om_gov_pool_autoscale(cpu_pct:int, mem_pct:int, cur_nodes:int, max_nodes:int, cooldown_active:int, scale_down_ok:int) -> int =
om_in_range(cpu_pct, 0, 100) == 0 || om_in_range(mem_pct, 0, 100) == 0 ||
cur_nodes < 1 || max_nodes < 1 || cur_nodes > max_nodes ||
om_is_bool(cooldown_active) == 0 || om_is_bool(scale_down_ok) == 0 ? -1 :
((cpu_pct >= 90 || mem_pct >= 92) ?
(cur_nodes >= max_nodes ? 1 : (cooldown_active == 0 ? 0 : 2)) :
((cpu_pct >= 75 || mem_pct >= 80) ?
(cooldown_active == 0 && cur_nodes < max_nodes ? 3 : 2) :
(cpu_pct <= 25 && mem_pct <= 35 && cur_nodes > 1 && scale_down_ok == 1 ? 3 : 4)));
fn om_gov_canary_gate(err_rate_bp:int, p95_ratio_pct:int, traffic_pct:int, min_bake_ok:int, rollback_ready:int, freeze_active:int) -> int =
om_in_range(err_rate_bp, 0, 10000) == 0 || om_in_range(p95_ratio_pct, 50, 500) == 0 ||
om_in_range(traffic_pct, 1, 100) == 0 || om_is_bool(min_bake_ok) == 0 ||
om_is_bool(rollback_ready) == 0 || om_is_bool(freeze_active) == 0 ? -1 :
(err_rate_bp >= 200 || p95_ratio_pct >= 180 ? 0 :
(freeze_active == 1 || rollback_ready == 0 ? 1 :
(min_bake_ok == 0 ? 2 :
(err_rate_bp >= 50 || p95_ratio_pct >= 130 ? 3 : 4))));
fn om_gov_backup_rpo(age_min:int, max_rpo_min:int, checksum_ok:int, offhost_synced:int, restore_tested:int, critical_db:int) -> int =
age_min < 0 || max_rpo_min <= 0 || om_is_bool(checksum_ok) == 0 ||
om_is_bool(offhost_synced) == 0 || om_is_bool(restore_tested) == 0 || om_is_bool(critical_db) == 0 ? -1 :
(checksum_ok == 0 || (critical_db == 1 && age_min > max_rpo_min) ? 0 :
(age_min > max_rpo_min ? 1 :
(offhost_synced == 0 ? 2 :
(restore_tested == 0 && critical_db == 1 ? 3 : 4))));
fn om_gov_storage_retention(used_pct:int, age_days:int, min_ret_days:int, legal_hold:int, archive_ready:int, compress_ok:int) -> int =
om_in_range(used_pct, 0, 100) == 0 || age_days < 0 || min_ret_days < 0 ||
om_is_bool(legal_hold) == 0 || om_is_bool(archive_ready) == 0 || om_is_bool(compress_ok) == 0 ? -1 :
(legal_hold == 1 ? 0 :
(used_pct >= 95 && age_days < min_ret_days ? 1 :
(used_pct >= 85 && age_days >= min_ret_days && archive_ready == 1 ? 2 :
(used_pct >= 85 && compress_ok == 0 ? 3 : 4))));
fn om_gov_secret_ttl_rotate(age_hours:int, max_ttl_hours:int, compromised:int, dual_key_ready:int, grace_active:int, crit_service:int) -> int =
age_hours < 0 || max_ttl_hours <= 0 || om_is_bool(compromised) == 0 ||
om_is_bool(dual_key_ready) == 0 || om_is_bool(grace_active) == 0 || om_is_bool(crit_service) == 0 ? -1 :
(compromised == 1 || (age_hours > max_ttl_hours && dual_key_ready == 0) ? 0 :
(age_hours >= max_ttl_hours ? 1 :
(age_hours * 4 >= max_ttl_hours * 3 && dual_key_ready == 0 ? 2 :
(age_hours * 4 >= max_ttl_hours * 3 || (grace_active == 1 && crit_service == 1) ? 3 : 4))));
fn om_gov_slo_burn_rate(short_burn_x10:int, long_burn_x10:int, budget_rem_pct:int, crit_tier:int, freeze_ok:int, auto_page_ok:int) -> int =
short_burn_x10 < 0 || long_burn_x10 < 0 || om_in_range(budget_rem_pct, 0, 100) == 0 ||
om_is_bool(crit_tier) == 0 || om_is_bool(freeze_ok) == 0 || om_is_bool(auto_page_ok) == 0 ? -1 :
(budget_rem_pct == 0 || (short_burn_x10 >= 144 && long_burn_x10 >= 60) ? 0 :
(short_burn_x10 >= 60 && long_burn_x10 >= 30 && (crit_tier == 1 || auto_page_ok == 1) ? 1 :
(budget_rem_pct <= 15 && freeze_ok == 1 ? 2 :
(long_burn_x10 >= 10 || budget_rem_pct <= 30 ? 3 : 4))));
fn om_gov_ext_dep_breaker(err_pct:int, p99_ms:int, timeout_ms:int, consec_fail:int, fallback_ready:int, hard_dep:int) -> int =
om_in_range(err_pct, 0, 100) == 0 || p99_ms < 0 || timeout_ms <= 0 || consec_fail < 0 ||
om_is_bool(fallback_ready) == 0 || om_is_bool(hard_dep) == 0 ? -1 :
(hard_dep == 1 && fallback_ready == 0 && (err_pct >= 50 || consec_fail >= 5) ? 0 :
(fallback_ready == 1 && (err_pct >= 40 || consec_fail >= 4 || p99_ms >= timeout_ms) ? 1 :
(consec_fail >= 2 || err_pct >= 20 ? 2 :
(p99_ms * 2 >= timeout_ms ? 3 : 4))));
fn om_gov_config_drift_audit(hash_match:int, drift_keys:int, sig_valid:int, prod_env:int, auto_reconcile:int, freeze_override:int) -> int =
om_is_bool(hash_match) == 0 || drift_keys < 0 || om_is_bool(sig_valid) == 0 ||
om_is_bool(prod_env) == 0 || om_is_bool(auto_reconcile) == 0 || om_is_bool(freeze_override) == 0 ? -1 :
(sig_valid == 0 || (prod_env == 1 && hash_match == 0 && drift_keys >= 5) ? 0 :
(prod_env == 1 && hash_match == 0 && auto_reconcile == 0 ? 1 :
(hash_match == 0 && auto_reconcile == 1 && freeze_override == 0 ? 2 :
(drift_keys > 0 || freeze_override == 1 ? 3 : 4))));
fn om_gov_maint_freeze(in_window:int, change_risk:int, emergency_fix:int, approval_ok:int, quorum_ok:int, rollback_ok:int) -> int =
om_is_bool(in_window) == 0 || om_in_range(change_risk, 0, 3) == 0 ||
om_is_bool(emergency_fix) == 0 || om_is_bool(approval_ok) == 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(rollback_ok) == 0 ? -1 :
(in_window == 1 && emergency_fix == 0 && change_risk >= 2 ? 0 :
(change_risk >= 2 && (rollback_ok == 0 || quorum_ok == 0) ? 1 :
(in_window == 1 && approval_ok == 0 ? 2 :
(emergency_fix == 1 || change_risk == 1 ? 3 : 4))));
fn om_gov_queue_backpressure(depth:int, max_depth:int, producer_prio:int, drop_ok:int, lag_ms:int, max_lag_ms:int) -> int =
depth < 0 || max_depth <= 0 || om_in_range(producer_prio, 0, 3) == 0 ||
om_is_bool(drop_ok) == 0 || lag_ms < 0 || max_lag_ms <= 0 ? -1 :
(depth >= max_depth && producer_prio <= 1 && drop_ok == 1 ? 0 :
(depth >= max_depth || (lag_ms > max_lag_ms && producer_prio == 0) ? 1 :
(depth * 4 >= max_depth * 3 || lag_ms >= max_lag_ms ? 2 :
(depth * 2 >= max_depth ? 3 : 4))));
fn om_gov_artifact_provenance(sig_ok:int, sbom_ok:int, det_match:int, slsa_level:int, revoked:int, prod_target:int) -> int =
om_is_bool(sig_ok) == 0 || om_is_bool(sbom_ok) == 0 || om_is_bool(det_match) == 0 ||
om_in_range(slsa_level, 0, 4) == 0 || om_is_bool(revoked) == 0 || om_is_bool(prod_target) == 0 ? -1 :
(revoked == 1 || sig_ok == 0 ? 0 :
(prod_target == 1 && (det_match == 0 || sbom_ok == 0) ? 1 :
(prod_target == 1 && slsa_level < 2 ? 2 :
(sbom_ok == 0 || det_match == 0 || slsa_level < 2 ? 3 : 4))));
fn om_gov_auto_rollback_trigger(err_spike_bp:int, crash_loop:int, soak_min:int, min_soak_min:int, prev_ver_ok:int, manual_hold:int) -> int =
om_in_range(err_spike_bp, 0, 10000) == 0 || crash_loop < 0 || soak_min < 0 ||
min_soak_min <= 0 || om_is_bool(prev_ver_ok) == 0 || om_is_bool(manual_hold) == 0 ? -1 :
(manual_hold == 0 && prev_ver_ok == 1 && (crash_loop >= 3 || err_spike_bp >= 300) ? 0 :
(crash_loop >= 3 || err_spike_bp >= 300 ? 1 :
(soak_min < min_soak_min && err_spike_bp >= 100 ? 2 :
(err_spike_bp >= 50 || crash_loop >= 1 ? 3 : 4))));
fn om_gov_op_fin_limit(op_cost:int, spent:int, cap:int, approval_ok:int, critical_op:int, override_ok:int) -> int =
op_cost < 0 || spent < 0 || cap <= 0 || om_is_bool(approval_ok) == 0 ||
om_is_bool(critical_op) == 0 || om_is_bool(override_ok) == 0 ? -1 :
(spent + op_cost > cap && override_ok == 0 ? 0 :
(spent + op_cost > cap || (op_cost * 5 > cap && approval_ok == 0) ? 1 :
(spent * 10 >= cap * 9 && critical_op == 0 ? 2 :
(spent * 4 >= cap * 3 || override_ok == 1 ? 3 : 4))));
fn om_gov_retry_storm_guard(retry_pct:int, fanout:int, idempotent:int, jitter_ok:int, budget_pct:int, circuit_open:int) -> int =
om_in_range(retry_pct, 0, 100) == 0 || fanout < 1 || om_is_bool(idempotent) == 0 ||
om_is_bool(jitter_ok) == 0 || om_in_range(budget_pct, 0, 100) == 0 || om_is_bool(circuit_open) == 0 ? -1 :
(circuit_open == 1 || (idempotent == 0 && retry_pct >= 10) ? 0 :
(retry_pct >= 40 || (fanout >= 5 && jitter_ok == 0) ? 1 :
(retry_pct >= 20 || budget_pct >= 80 ? 2 :
(jitter_ok == 0 || fanout >= 3 ? 3 : 4))));
fn om_gov_rbac_scope(role_lvl:int, req_lvl:int, scope_match:int, mfa_ok:int, prod_write:int, breakglass:int) -> int =
om_in_range(role_lvl, 0, 4) == 0 || om_in_range(req_lvl, 0, 4) == 0 ||
om_is_bool(scope_match) == 0 || om_is_bool(mfa_ok) == 0 ||
om_is_bool(prod_write) == 0 || om_is_bool(breakglass) == 0 ? -1 :
(scope_match == 0 || (prod_write == 1 && mfa_ok == 0) ? 0 :
(role_lvl < req_lvl && breakglass == 0 ? 1 :
(role_lvl < req_lvl && breakglass == 1 ? 2 :
(prod_write == 1 || breakglass == 1 ? 3 : 4))));
fn om_gov_sla_window_audit(elapsed_min:int, target_min:int, breach_count:int, waiver_ok:int, crit_cust:int, escalated:int) -> int =
elapsed_min < 0 || target_min <= 0 || breach_count < 0 ||
om_is_bool(waiver_ok) == 0 || om_is_bool(crit_cust) == 0 || om_is_bool(escalated) == 0 ? -1 :
(elapsed_min > target_min && crit_cust == 1 && escalated == 0 ? 0 :
(elapsed_min > target_min && waiver_ok == 0 ? 1 :
(breach_count >= 3 || (elapsed_min > target_min && waiver_ok == 1) ? 2 :
(elapsed_min * 5 >= target_min * 4 || breach_count >= 1 ? 3 : 4))));
fn om_gov_idemp_dedup(key_seen:int, payload_match:int, age_sec:int, ttl_sec:int, in_flight:int, force_replay:int) -> int =
om_is_bool(key_seen) == 0 || om_is_bool(payload_match) == 0 || age_sec < 0 ||
ttl_sec <= 0 || om_is_bool(in_flight) == 0 || om_is_bool(force_replay) == 0 ? -1 :
(key_seen == 1 && payload_match == 0 && age_sec <= ttl_sec ? 0 :
(key_seen == 1 && in_flight == 1 ? 1 :
(key_seen == 1 && payload_match == 1 && age_sec <= ttl_sec && force_replay == 0 ? 2 :
(key_seen == 1 ? 3 : 4))));
fn om_gov_saga_compensate(step_idx:int, failed_step:int, comp_ready:int, retries_left:int, irreversible:int, audit_ok:int) -> int =
step_idx < 0 || failed_step < 0 || om_is_bool(comp_ready) == 0 ||
retries_left < 0 || om_is_bool(irreversible) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(failed_step > 0 && (irreversible == 1 || comp_ready == 0) ? 0 :
(failed_step > 0 && retries_left == 0 ? 1 :
(failed_step > 0 && retries_left > 0 ? 2 :
(audit_ok == 0 || step_idx > 0 ? 3 : 4))));
fn om_gov_quorum_confirm(acks:int, needed:int, total:int, self_approved:int, veto_cast:int, crit_op:int) -> int =
acks < 0 || needed < 1 || total < 1 || om_is_bool(self_approved) == 0 ||
om_is_bool(veto_cast) == 0 || om_is_bool(crit_op) == 0 ? -1 :
(veto_cast == 1 || (crit_op == 1 && self_approved == 1) ? 0 :
(acks < needed && total < needed ? 1 :
(acks < needed ? 2 :
(self_approved == 1 ? 3 : 4))));
fn om_gov_adaptive_timeout(elapsed_ms:int, budget_ms:int, hops_left:int, p95_ms:int, deadline_strict:int, reserve_ok:int) -> int =
elapsed_ms < 0 || budget_ms <= 0 || hops_left < 0 || p95_ms < 0 ||
om_is_bool(deadline_strict) == 0 || om_is_bool(reserve_ok) == 0 ? -1 :
(elapsed_ms >= budget_ms ? 0 :
(deadline_strict == 1 && elapsed_ms + hops_left * p95_ms > budget_ms ? 1 :
(elapsed_ms * 4 >= budget_ms * 3 && reserve_ok == 0 ? 2 :
(elapsed_ms * 4 >= budget_ms * 3 || hops_left * p95_ms >= budget_ms ? 3 : 4))));
fn om_gov_cache_tier_policy(hit_pct:int, hot_used_pct:int, age_sec:int, access_cnt:int, ttl_sec:int, pinned:int) -> int =
hit_pct < 0 || hit_pct > 100 || hot_used_pct < 0 || hot_used_pct > 100 ||
age_sec < 0 || access_cnt < 0 || ttl_sec <= 0 || om_is_bool(pinned) == 0 ? -1 :
(pinned == 1 ? 4 :
(age_sec >= ttl_sec ? 0 :
(hot_used_pct >= 90 && access_cnt < 3 ? 1 :
(hot_used_pct >= 75 && hit_pct < 40 ? 2 :
(access_cnt >= 10 || (hit_pct >= 70 && hot_used_pct < 85) ? 4 :
(age_sec * 2 >= ttl_sec ? 3 : 4))))));
fn om_gov_priority_evict(queue_pct:int, task_prio:int, wait_sec:int, retries:int, is_preemptible:int, active_p0:int) -> int =
queue_pct < 0 || queue_pct > 100 || task_prio < 0 || task_prio > 3 ||
wait_sec < 0 || retries < 0 || om_is_bool(is_preemptible) == 0 || active_p0 < 0 ? -1 :
(task_prio == 0 && is_preemptible == 0 ? 4 :
(queue_pct >= 95 && task_prio >= 2 && is_preemptible == 1 ? 0 :
(active_p0 > 0 && task_prio == 3 && is_preemptible == 1 ? 1 :
(queue_pct >= 85 && retries >= 3 && task_prio >= 1 && is_preemptible == 1 ? 2 :
(queue_pct >= 80 && wait_sec >= 300 && task_prio >= 2 ? 3 : 4)))));
fn om_gov_clock_skew_guard(skew_ms:int, max_skew_ms:int, drift_rate_ppm:int, quorum_synced:int, lease_rem_ms:int, write_critical:int) -> int =
skew_ms < 0 || max_skew_ms <= 0 || drift_rate_ppm < 0 ||
om_is_bool(quorum_synced) == 0 || lease_rem_ms < 0 || om_is_bool(write_critical) == 0 ? -1 :
(quorum_synced == 0 && write_critical == 1 ? 0 :
(skew_ms >= max_skew_ms * 2 ? 0 :
(skew_ms >= max_skew_ms ? 1 :
(write_critical == 1 && lease_rem_ms <= skew_ms ? 1 :
(drift_rate_ppm >= 500 ? 2 :
(skew_ms * 4 >= max_skew_ms * 3 ? 3 : 4))))));
fn om_gov_artifact_checkpoint_audit(hash_ok:int, sig_ok:int, det_ok:int, size_delta_pct:int, age_sec:int, max_age_sec:int) -> int =
om_is_bool(hash_ok) == 0 || om_is_bool(sig_ok) == 0 || om_is_bool(det_ok) == 0 ||
size_delta_pct < 0 || size_delta_pct > 1000 || age_sec < 0 || max_age_sec <= 0 ? -1 :
(hash_ok == 0 || sig_ok == 0 ? 0 :
(det_ok == 0 ? 1 :
(age_sec > max_age_sec ? 2 :
(size_delta_pct > 25 ? 3 : 4))));
fn om_gov_notify_channel_quota(sent_cnt:int, quota_limit:int, severity:int, channel_healthy:int, burst_window_sec:int, override_p0:int) -> int =
sent_cnt < 0 || quota_limit <= 0 || severity < 0 || severity > 3 ||
om_is_bool(channel_healthy) == 0 || burst_window_sec < 0 || om_is_bool(override_p0) == 0 ? -1 :
(channel_healthy == 0 && severity > 0 ? 0 :
(override_p0 == 1 && severity == 0 ? 4 :
(sent_cnt >= quota_limit && severity >= 2 ? 0 :
(sent_cnt >= quota_limit && severity == 1 ? 1 :
(sent_cnt * 10 >= quota_limit * 9 && burst_window_sec < 60 ? 2 :
(sent_cnt * 5 >= quota_limit * 4 ? 3 : 4))))));
fn om_gov_event_fingerprint_dedup(fp_match:int, age_sec:int, dedup_ttl_sec:int, repeat_cnt:int, max_repeats:int, severity:int) -> int =
om_is_bool(fp_match) == 0 || age_sec < 0 || dedup_ttl_sec <= 0 ||
repeat_cnt < 0 || max_repeats <= 0 || severity < 0 || severity > 3 ? -1 :
(fp_match == 0 ? 4 :
(age_sec > dedup_ttl_sec ? 4 :
(severity == 0 && repeat_cnt >= max_repeats ? 3 :
(repeat_cnt >= max_repeats ? 0 :
(age_sec * 4 <= dedup_ttl_sec ? 1 : 2)))));
fn om_gov_queue_graceful_degrade(depth_pct:int, err_pct:int, lag_sec:int, max_lag_sec:int, has_fallback:int, is_critical:int) -> int =
depth_pct < 0 || depth_pct > 100 || err_pct < 0 || err_pct > 100 ||
lag_sec < 0 || max_lag_sec <= 0 || om_is_bool(has_fallback) == 0 || om_is_bool(is_critical) == 0 ? -1 :
(depth_pct >= 95 && is_critical == 0 ? 0 :
(err_pct >= 50 && has_fallback == 1 ? 1 :
(err_pct >= 50 && is_critical == 0 ? 0 :
(lag_sec >= max_lag_sec * 2 ? 1 :
(depth_pct >= 80 || lag_sec >= max_lag_sec ? 2 :
(depth_pct >= 65 || err_pct >= 15 ? 3 : 4))))));
fn om_gov_backup_window_audit(in_window:int, last_ok_age_min:int, rpo_min:int, verify_ok:int, size_ok:int, locked_ok:int) -> int =
om_is_bool(in_window) == 0 || last_ok_age_min < 0 || rpo_min <= 0 ||
om_is_bool(verify_ok) == 0 || om_is_bool(size_ok) == 0 || om_is_bool(locked_ok) == 0 ? -1 :
(verify_ok == 0 || size_ok == 0 ? 0 :
(locked_ok == 0 ? 1 :
(last_ok_age_min > rpo_min * 2 ? 1 :
(in_window == 0 && last_ok_age_min > rpo_min ? 2 :
(in_window == 0 ? 3 : 4)))));
fn om_gov_task_recursion_limit(depth:int, max_depth:int, fanout:int, max_fanout:int, cycle_detected:int, is_critical:int) -> int =
depth < 0 || max_depth <= 0 || fanout < 0 || max_fanout <= 0 ||
om_is_bool(cycle_detected) == 0 || om_is_bool(is_critical) == 0 ? -1 :
(cycle_detected == 1 ? 0 :
(depth > max_depth ? 0 :
(depth == max_depth && is_critical == 0 ? 1 :
(fanout > max_fanout ? 2 :
(depth * 5 >= max_depth * 4 ? 3 : 4)))));
fn om_gov_safe_export_mask(has_secret:int, pii_level:int, mask_applied:int, dest_external:int, approval_ok:int, size_mb:int) -> int =
om_is_bool(has_secret) == 0 || pii_level < 0 || pii_level > 3 ||
om_is_bool(mask_applied) == 0 || om_is_bool(dest_external) == 0 ||
om_is_bool(approval_ok) == 0 || size_mb < 0 ? -1 :
(has_secret == 1 ? 0 :
(pii_level == 3 && dest_external == 1 && mask_applied == 0 ? 0 :
(pii_level >= 2 && mask_applied == 0 ? 1 :
(dest_external == 1 && approval_ok == 0 && pii_level >= 1 ? 1 :
(size_mb > 500 && dest_external == 1 ? 2 :
(dest_external == 1 && pii_level >= 1 ? 3 : 4))))));
fn om_gov_role_quorum_rotate(approvals:int, required:int, active_sessions:int, target_priv_level:int, overlap_sec:int, revoked_old:int) -> int =
approvals < 0 || required <= 0 || active_sessions < 0 ||
target_priv_level < 0 || target_priv_level > 3 || overlap_sec < 0 || om_is_bool(revoked_old) == 0 ? -1 :
(approvals < required ? 0 :
(target_priv_level == 3 && active_sessions > 0 && overlap_sec == 0 ? 1 :
(revoked_old == 0 && overlap_sec > 3600 ? 2 :
(revoked_old == 0 ? 3 : 4))));
fn om_gov_log_integrity_audit(chain_ok:int, seq_gap:int, clock_mono_ok:int, sig_ok:int, age_min:int, max_age_min:int) -> int =
om_is_bool(chain_ok) == 0 || seq_gap < 0 || om_is_bool(clock_mono_ok) == 0 ||
om_is_bool(sig_ok) == 0 || age_min < 0 || max_age_min <= 0 ? -1 :
(chain_ok == 0 || sig_ok == 0 ? 0 :
(seq_gap > 0 ? 1 :
(clock_mono_ok == 0 ? 1 :
(age_min > max_age_min * 2 ? 2 :
(age_min > max_age_min ? 3 : 4)))));
fn om_gov_nested_tx_rollback(tx_depth:int, max_tx_depth:int, savepoints:int, rollback_req:int, lock_wait_ms:int, max_lock_ms:int) -> int =
tx_depth < 0 || max_tx_depth <= 0 || savepoints < 0 ||
om_is_bool(rollback_req) == 0 || lock_wait_ms < 0 || max_lock_ms <= 0 ? -1 :
(tx_depth > max_tx_depth ? 0 :
(rollback_req == 1 && savepoints == 0 ? 0 :
(rollback_req == 1 && savepoints > 0 ? 1 :
(lock_wait_ms >= max_lock_ms * 2 ? 1 :
(lock_wait_ms >= max_lock_ms ? 2 :
(tx_depth * 5 >= max_tx_depth * 4 ? 3 : 4))))));
fn om_gov_maint_freeze_v2(in_freeze:int, op_class:int, has_breakglass:int, quorum_ok:int, remaining_min:int, rollback_ready:int) -> int =
om_is_bool(in_freeze) == 0 || op_class < 0 || op_class > 3 ||
om_is_bool(has_breakglass) == 0 || om_is_bool(quorum_ok) == 0 ||
remaining_min < 0 || om_is_bool(rollback_ready) == 0 ? -1 :
(in_freeze == 0 ? 4 :
(op_class == 0 && has_breakglass == 1 && quorum_ok == 1 && rollback_ready == 1 ? 3 :
(op_class >= 2 ? 0 :
(rollback_ready == 0 ? 0 :
(has_breakglass == 1 && quorum_ok == 0 ? 1 : 2)))));
fn om_gov_access_policy_sig(sig_valid:int, key_revoked:int, policy_age_min:int, max_age_min:int, epoch_match:int, quorum_signed:int) -> int =
om_is_bool(sig_valid) == 0 || om_is_bool(key_revoked) == 0 ||
policy_age_min < 0 || max_age_min <= 0 || om_is_bool(epoch_match) == 0 || om_is_bool(quorum_signed) == 0 ? -1 :
(sig_valid == 0 || key_revoked == 1 ? 0 :
(epoch_match == 0 ? 1 :
(policy_age_min > max_age_min * 2 ? 1 :
(policy_age_min > max_age_min ? 2 :
(quorum_signed == 0 ? 3 : 4)))));
fn om_gov_response_sla_audit(p95_ms:int, sla_ms:int, err_pct:int, max_err_pct:int, timeout_cnt:int, sample_cnt:int) -> int =
p95_ms < 0 || sla_ms <= 0 || err_pct < 0 || err_pct > 100 ||
max_err_pct < 0 || max_err_pct > 100 || timeout_cnt < 0 || sample_cnt <= 0 ? -1 :
(sample_cnt < 10 ? 3 :
(p95_ms > sla_ms * 2 || err_pct > max_err_pct * 2 ? 0 :
(p95_ms > sla_ms || err_pct > max_err_pct ? 1 :
(timeout_cnt * 20 >= sample_cnt ? 2 :
(p95_ms * 5 >= sla_ms * 4 ? 3 : 4)))));
fn om_gov_worker_parallel_quota(active_cnt:int, max_workers:int, tenant_cnt:int, tenant_cap:int, prio:int, burst_ok:int) -> int =
active_cnt < 0 || max_workers <= 0 || tenant_cnt < 0 || tenant_cap <= 0 ||
prio < 0 || prio > 3 || om_is_bool(burst_ok) == 0 ? -1 :
(active_cnt >= max_workers && prio > 0 ? 0 :
(active_cnt >= max_workers && burst_ok == 0 ? 0 :
(tenant_cnt >= tenant_cap && prio >= 2 ? 0 :
(tenant_cnt >= tenant_cap ? 1 :
(active_cnt * 10 >= max_workers * 9 ? 2 :
(active_cnt * 5 >= max_workers * 4 ? 3 : 4))))));
fn om_gov_task_dep_cycle_guard(has_self_loop:int, back_edge_cnt:int, visited_pct:int, dag_depth:int, max_depth:int, override_ok:int) -> int =
om_is_bool(has_self_loop) == 0 || back_edge_cnt < 0 || visited_pct < 0 || visited_pct > 100 ||
dag_depth < 0 || max_depth <= 0 || om_is_bool(override_ok) == 0 ? -1 :
(has_self_loop == 1 ? 0 :
(back_edge_cnt > 0 ? 0 :
(visited_pct < 100 && override_ok == 0 ? 1 :
(dag_depth > max_depth ? 2 :
(dag_depth * 5 >= max_depth * 4 ? 3 : 4)))));
fn om_gov_artifact_ttl_policy(age_days:int, ttl_days:int, pinned:int, legal_hold:int, size_gb:int, max_gb:int) -> int =
age_days < 0 || ttl_days <= 0 || om_is_bool(pinned) == 0 ||
om_is_bool(legal_hold) == 0 || size_gb < 0 || max_gb <= 0 ? -1 :
(legal_hold == 1 ? 4 :
(pinned == 1 ? 4 :
(age_days >= ttl_days ? 0 :
(size_gb > max_gb && age_days * 2 >= ttl_days ? 1 :
(size_gb > max_gb ? 2 :
(age_days * 5 >= ttl_days * 4 ? 3 : 4))))));
fn om_gov_decision_trace_audit(has_parent:int, has_actor:int, has_reason:int, has_ts:int, clock_ok:int, sig_ok:int) -> int =
om_is_bool(has_parent) == 0 || om_is_bool(has_actor) == 0 || om_is_bool(has_reason) == 0 ||
om_is_bool(has_ts) == 0 || om_is_bool(clock_ok) == 0 || om_is_bool(sig_ok) == 0 ? -1 :
(has_actor == 0 || sig_ok == 0 ? 0 :
(has_reason == 0 || has_ts == 0 ? 1 :
(clock_ok == 0 ? 2 :
(has_parent == 0 ? 3 : 4))));
fn om_gov_cascade_retry_guard(retry_pct:int, hop_depth:int, max_hops:int, err_pct:int, breaker_open:int, jitter_ok:int) -> int =
retry_pct < 0 || retry_pct > 100 || hop_depth < 0 || max_hops <= 0 ||
err_pct < 0 || err_pct > 100 || om_is_bool(breaker_open) == 0 || om_is_bool(jitter_ok) == 0 ? -1 :
(breaker_open == 1 ? 0 :
(hop_depth > max_hops ? 0 :
(retry_pct >= 50 && err_pct >= 30 ? 0 :
(jitter_ok == 0 && retry_pct >= 25 ? 1 :
(retry_pct >= 30 || err_pct >= 20 ? 2 :
(retry_pct >= 15 ? 3 : 4))))));
fn om_gov_api_budget_window(used_calls:int, budget_limit:int, elapsed_pct:int, prio:int, burst_ok:int, cached_avail:int) -> int =
used_calls < 0 || budget_limit <= 0 || elapsed_pct < 0 || elapsed_pct > 100 ||
prio < 0 || prio > 3 || om_is_bool(burst_ok) == 0 || om_is_bool(cached_avail) == 0 ? -1 :
(used_calls >= budget_limit && prio >= 2 ? 0 :
(used_calls >= budget_limit && cached_avail == 1 ? 1 :
(used_calls >= budget_limit && burst_ok == 0 ? 0 :
(used_calls * 100 > budget_limit * (elapsed_pct + 20) && prio >= 2 ? 1 :
(used_calls * 10 >= budget_limit * 9 ? 2 :
(used_calls * 5 >= budget_limit * 4 ? 3 : 4))))));
fn om_gov_state_snapshot_audit(checksum_ok:int, version_match:int, age_min:int, max_age_min:int, wal_gap:int, replicas_ok:int) -> int =
om_is_bool(checksum_ok) == 0 || om_is_bool(version_match) == 0 ||
age_min < 0 || max_age_min <= 0 || wal_gap < 0 || om_is_bool(replicas_ok) == 0 ? -1 :
(checksum_ok == 0 ? 0 :
(version_match == 0 ? 0 :
(wal_gap > 0 ? 1 :
(age_min > max_age_min * 2 ? 1 :
(replicas_ok == 0 ? 2 :
(age_min > max_age_min ? 3 : 4))))));
fn om_gov_queue_prio_sla_audit(p0_wait_s:int, p0_sla_s:int, p1_wait_s:int, p1_sla_s:int, inversion_cnt:int, starved_cnt:int) -> int =
p0_wait_s < 0 || p0_sla_s <= 0 || p1_wait_s < 0 || p1_sla_s <= 0 ||
inversion_cnt < 0 || starved_cnt < 0 ? -1 :
(p0_wait_s > p0_sla_s * 2 ? 0 :
(p0_wait_s > p0_sla_s ? 1 :
(inversion_cnt > 0 ? 1 :
(p1_wait_s > p1_sla_s ? 2 :
(starved_cnt > 0 ? 3 : 4)))));
fn om_gov_policy_drift_guard(hash_match:int, drift_count:int, max_drift:int, age_min:int, max_age_min:int, auto_heal:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(hash_match) == 0 || drift_count < 0 || max_drift <= 0 ||
age_min < 0 || max_age_min <= 0 || om_is_bool(auto_heal) == 0 ? -1 :
(hash_match == 0 && auto_heal == 0 ? 0 :
(drift_count > max_drift ? 0 :
(hash_match == 0 && auto_heal == 1 ? 1 :
(age_min > max_age_min * 2 ? 1 :
(drift_count * 2 >= max_drift ? 2 :
(age_min > max_age_min ? 3 : 4))))));
fn om_gov_webhook_rate_guard(sent_rpm:int, limit_rpm:int, err_pct:int, prio:int, endpoint_ok:int, burst_ok:int) -> int
ensures (result >= -1 && result <= 4) =
sent_rpm < 0 || limit_rpm <= 0 || err_pct < 0 || err_pct > 100 ||
prio < 0 || prio > 3 || om_is_bool(endpoint_ok) == 0 || om_is_bool(burst_ok) == 0 ? -1 :
(endpoint_ok == 0 && prio > 0 ? 0 :
(sent_rpm >= limit_rpm && prio >= 2 ? 0 :
(sent_rpm >= limit_rpm && burst_ok == 0 ? 1 :
(err_pct >= 25 ? 1 :
(sent_rpm * 10 >= limit_rpm * 9 ? 2 :
(sent_rpm * 5 >= limit_rpm * 4 ? 3 : 4))))));
fn om_gov_worker_quorum_drain(healthy_cnt:int, min_quorum:int, inflight_cnt:int, drain_req:int, max_wait_s:int, elapsed_s:int) -> int
ensures (result >= -1 && result <= 4) =
healthy_cnt < 0 || min_quorum <= 0 || inflight_cnt < 0 ||
om_is_bool(drain_req) == 0 || max_wait_s <= 0 || elapsed_s < 0 ? -1 :
(drain_req == 0 ? 4 :
(healthy_cnt <= min_quorum ? 0 :
(inflight_cnt > 0 && elapsed_s < max_wait_s ? 1 :
(inflight_cnt > 0 && elapsed_s >= max_wait_s ? 2 :
(healthy_cnt == min_quorum + 1 ? 3 : 4)))));
fn om_gov_signing_key_freshness_audit(age_days:int, max_days:int, revoked:int, alg_ok:int, backup_ready:int, overlap_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_days < 0 || max_days <= 0 || om_is_bool(revoked) == 0 ||
om_is_bool(alg_ok) == 0 || om_is_bool(backup_ready) == 0 || om_is_bool(overlap_ok) == 0 ? -1 :
(revoked == 1 || alg_ok == 0 ? 0 :
(age_days > max_days ? 0 :
(backup_ready == 0 ? 1 :
(age_days * 10 >= max_days * 9 ? 1 :
(overlap_ok == 0 ? 2 :
(age_days * 5 >= max_days * 4 ? 3 : 4))))));
fn om_gov_tenant_quota_burst(used_pct:int, burst_pct:int, grace_ok:int, tenant_prio:int, queue_depth:int, max_queue:int) -> int
ensures (result >= -1 && result <= 4) =
used_pct < 0 || used_pct > 200 || burst_pct <= 0 || burst_pct > 200 ||
om_is_bool(grace_ok) == 0 || tenant_prio < 0 || tenant_prio > 3 ||
queue_depth < 0 || max_queue <= 0 ? -1 :
(used_pct > burst_pct && grace_ok == 0 ? 0 :
(queue_depth > max_queue && tenant_prio >= 2 ? 0 :
(used_pct > burst_pct && grace_ok == 1 ? 1 :
(queue_depth > max_queue ? 1 :
(used_pct >= 100 ? 2 :
(used_pct * 5 >= burst_pct * 4 ? 3 : 4))))));
fn om_gov_artifact_compaction_guard(frag_cnt:int, max_frag:int, dead_pct:int, free_pct:int, io_busy:int, window_ok:int) -> int
ensures (result >= -1 && result <= 4) =
frag_cnt < 0 || max_frag <= 0 || dead_pct < 0 || dead_pct > 100 ||
free_pct < 0 || free_pct > 100 || om_is_bool(io_busy) == 0 || om_is_bool(window_ok) == 0 ? -1 :
(free_pct < 10 && io_busy == 1 ? 0 :
(frag_cnt > max_frag && dead_pct >= 50 ? 1 :
(free_pct < 20 && window_ok == 1 ? 1 :
(frag_cnt > max_frag || dead_pct >= 30 ? 2 :
(free_pct < 30 ? 3 : 4)))));
fn om_gov_incident_escalation_gate(sev:int, ack_min:int, sla_min:int, responders:int, min_resp:int, auto_page:int) -> int
ensures (result >= -1 && result <= 4) =
sev < 1 || sev > 4 || ack_min < 0 || sla_min <= 0 ||
responders < 0 || min_resp <= 0 || om_is_bool(auto_page) == 0 ? -1 :
(sev == 1 && ack_min > sla_min ? 0 :
(sev == 1 && responders < min_resp ? 0 :
(sev <= 2 && ack_min > sla_min && auto_page == 1 ? 1 :
(responders < min_resp ? 1 :
(ack_min * 2 >= sla_min && sev <= 2 ? 2 :
(ack_min * 5 >= sla_min * 4 ? 3 : 4))))));
fn om_gov_config_rollback_audit(chk_ok:int, canary_ok:int, revert_depth:int, max_depth:int, approvals:int, freeze_on:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(chk_ok) == 0 || om_is_bool(canary_ok) == 0 || revert_depth < 0 ||
max_depth <= 0 || approvals < 0 || om_is_bool(freeze_on) == 0 ? -1 :
(chk_ok == 0 || canary_ok == 0 ? 0 :
(revert_depth > max_depth ? 0 :
(freeze_on == 1 && approvals < 2 ? 1 :
(approvals == 0 ? 1 :
(revert_depth * 2 >= max_depth ? 2 :
(approvals < 2 ? 3 : 4))))));
fn om_gov_secret_lease_ttl(ttl_min:int, max_ttl:int, renew_fails:int, scope_ok:int, lease_cnt:int, revoked:int) -> int
ensures (result >= -1 && result <= 4) =
ttl_min < 0 || max_ttl <= 0 || renew_fails < 0 ||
om_is_bool(scope_ok) == 0 || lease_cnt < 0 || om_is_bool(revoked) == 0 ? -1 :
(revoked == 1 || scope_ok == 0 ? 0 :
(ttl_min > max_ttl ? 0 :
(renew_fails >= 3 ? 1 :
(ttl_min * 10 >= max_ttl * 9 ? 1 :
(lease_cnt >= 5 ? 2 :
(ttl_min * 5 >= max_ttl * 4 || renew_fails > 0 ? 3 : 4))))));
fn om_gov_canary_traffic_gate(err_pct:int, max_err:int, lat_ms:int, sla_ms:int, samples:int, auto_promote:int) -> int
ensures (result >= -1 && result <= 4) =
err_pct < 0 || err_pct > 100 || max_err <= 0 || max_err > 100 ||
lat_ms < 0 || sla_ms <= 0 || samples < 0 || om_is_bool(auto_promote) == 0 ? -1 :
(err_pct > max_err * 2 ? 0 :
(lat_ms > sla_ms * 2 && samples >= 20 ? 0 :
(err_pct > max_err ? 1 :
(samples < 10 && auto_promote == 1 ? 1 :
(lat_ms > sla_ms ? 2 :
(err_pct * 5 >= max_err * 4 ? 3 : 4))))));
fn om_gov_queue_dlq_replay_guard(dlq_cnt:int, max_dlq:int, retry_cnt:int, lag_pct:int, poison_flag:int, window_ok:int) -> int
ensures (result >= -1 && result <= 4) =
dlq_cnt < 0 || max_dlq <= 0 || retry_cnt < 0 || lag_pct < 0 || lag_pct > 100 ||
om_is_bool(poison_flag) == 0 || om_is_bool(window_ok) == 0 ? -1 :
(poison_flag == 1 ? 0 :
(dlq_cnt > max_dlq && retry_cnt >= 5 ? 0 :
(window_ok == 0 && dlq_cnt > 0 ? 1 :
(lag_pct >= 80 ? 1 :
(dlq_cnt > max_dlq || retry_cnt >= 3 ? 2 :
(lag_pct >= 50 ? 3 : 4))))));
fn om_gov_audit_chain_seal_check(prev_ok:int, seq_gap:int, drift_s:int, max_drift_s:int, sig_cnt:int, archived:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(prev_ok) == 0 || seq_gap < 0 || drift_s < 0 ||
max_drift_s <= 0 || sig_cnt < 0 || om_is_bool(archived) == 0 ? -1 :
(prev_ok == 0 ? 0 :
(seq_gap > 1 ? 0 :
(drift_s > max_drift_s && archived == 0 ? 1 :
(sig_cnt == 0 ? 1 :
(seq_gap == 1 ? 2 :
(drift_s * 5 >= max_drift_s * 4 || sig_cnt < 2 ? 3 : 4))))));
fn om_gov_node_drain_cordoning(healthy:int, min_healthy:int, pdb_ok:int, stateful_cnt:int, drain_s:int, max_drain_s:int) -> int
ensures (result >= -1 && result <= 4) =
healthy < 0 || min_healthy <= 0 || om_is_bool(pdb_ok) == 0 ||
stateful_cnt < 0 || drain_s < 0 || max_drain_s <= 0 ? -1 :
(healthy <= min_healthy || pdb_ok == 0 ? 0 :
(drain_s > max_drain_s && stateful_cnt > 0 ? 1 :
(drain_s > max_drain_s ? 2 :
(stateful_cnt >= 3 ? 2 :
(healthy == min_healthy + 1 ? 3 : 4)))));
fn om_gov_feature_flag_killswitch(err_delta:int, max_delta:int, rollout_pct:int, approved:int, is_canary:int, freeze_on:int) -> int
ensures (result >= -1 && result <= 4) =
err_delta < 0 || max_delta <= 0 || rollout_pct < 0 || rollout_pct > 100 ||
om_is_bool(approved) == 0 || om_is_bool(is_canary) == 0 || om_is_bool(freeze_on) == 0 ? -1 :
(err_delta > max_delta * 2 ? 0 :
(approved == 0 && rollout_pct >= 50 ? 0 :
(freeze_on == 1 && is_canary == 0 ? 1 :
(err_delta > max_delta ? 1 :
(rollout_pct > 50 && is_canary == 1 ? 2 :
(err_delta * 5 >= max_delta * 4 ? 3 : 4))))));
fn om_gov_backup_restore_drill(chk_ok:int, rto_min:int, max_rto:int, rpo_min:int, max_rpo:int, enc_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(chk_ok) == 0 || rto_min < 0 || max_rto <= 0 ||
rpo_min < 0 || max_rpo <= 0 || om_is_bool(enc_ok) == 0 ? -1 :
(chk_ok == 0 || enc_ok == 0 ? 0 :
(rto_min > max_rto * 2 || rpo_min > max_rpo * 2 ? 0 :
(rto_min > max_rto || rpo_min > max_rpo ? 1 :
(rto_min * 10 >= max_rto * 9 ? 2 :
(rpo_min * 5 >= max_rpo * 4 ? 3 : 4)))));
fn om_gov_rate_burst_fairness(top_share_pct:int, max_share_pct:int, global_pct:int, starved_cnt:int, burst_ok:int, prio:int) -> int
ensures (result >= -1 && result <= 4) =
top_share_pct < 0 || top_share_pct > 100 || max_share_pct <= 0 || max_share_pct > 100 ||
global_pct < 0 || global_pct > 100 || starved_cnt < 0 || om_is_bool(burst_ok) == 0 ||
prio < 0 || prio > 3 ? -1 :
(starved_cnt >= 3 && global_pct >= 90 ? 0 :
(top_share_pct > max_share_pct && burst_ok == 0 ? 0 :
(top_share_pct > max_share_pct && prio >= 2 ? 1 :
(starved_cnt > 0 ? 1 :
(global_pct >= 85 ? 2 :
(top_share_pct * 5 >= max_share_pct * 4 ? 3 : 4))))));
fn om_gov_schema_migration_lock(lock_wait_s:int, max_wait_s:int, backward_ok:int, lag_s:int, backup_ok:int, window_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lock_wait_s < 0 || max_wait_s <= 0 || om_is_bool(backward_ok) == 0 ||
lag_s < 0 || om_is_bool(backup_ok) == 0 || om_is_bool(window_ok) == 0 ? -1 :
(backup_ok == 0 || backward_ok == 0 ? 0 :
(lock_wait_s > max_wait_s ? 1 :
(window_ok == 0 ? 1 :
(lag_s >= 30 ? 2 :
(lock_wait_s * 5 >= max_wait_s * 4 ? 3 : 4)))));
fn om_gov_cert_rotation_quorum(days_left:int, min_days:int, stage_ok:int, approvals:int, rollback_ok:int, is_wildcard:int) -> int
ensures (result >= -1 && result <= 4) =
days_left < 0 || min_days <= 0 || om_is_bool(stage_ok) == 0 ||
approvals < 0 || om_is_bool(rollback_ok) == 0 || om_is_bool(is_wildcard) == 0 ? -1 :
(days_left == 0 || rollback_ok == 0 ? 0 :
(stage_ok == 0 ? 0 :
(days_left <= min_days ? 1 :
(is_wildcard == 1 && approvals < 2 ? 1 :
(approvals == 0 ? 2 :
(days_left <= min_days * 2 ? 3 : 4))))));
fn om_gov_egress_firewall_audit(unknown_dst:int, port_blocked:int, rate_mbps:int, max_mbps:int, tls_ok:int, allowlisted:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(unknown_dst) == 0 || om_is_bool(port_blocked) == 0 || rate_mbps < 0 ||
max_mbps <= 0 || om_is_bool(tls_ok) == 0 || om_is_bool(allowlisted) == 0 ? -1 :
(port_blocked == 1 ? 0 :
(unknown_dst == 1 && allowlisted == 0 ? 0 :
(tls_ok == 0 ? 1 :
(rate_mbps > max_mbps ? 1 :
(rate_mbps * 10 >= max_mbps * 9 ? 2 :
(rate_mbps * 5 >= max_mbps * 4 ? 3 : 4))))));
fn om_gov_worker_memory_pressure(rss_pct:int, swap_pct:int, oom_cnt:int, gc_ms:int, max_gc_ms:int, spill_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rss_pct < 0 || rss_pct > 100 || swap_pct < 0 || swap_pct > 100 ||
oom_cnt < 0 || gc_ms < 0 || max_gc_ms <= 0 || om_is_bool(spill_ok) == 0 ? -1 :
(oom_cnt > 0 || rss_pct >= 95 ? 0 :
(rss_pct >= 85 && spill_ok == 0 ? 1 :
(swap_pct >= 50 ? 1 :
(gc_ms > max_gc_ms ? 2 :
(rss_pct >= 75 ? 3 : 4)))));
fn om_gov_replica_split_brain_guard(votes:int, quorum:int, epoch_lag:int, lease_ok:int, fenced:int, partitioned:int) -> int
ensures (result >= -1 && result <= 4) =
votes < 0 || quorum <= 0 || epoch_lag < 0 || om_is_bool(lease_ok) == 0 ||
om_is_bool(fenced) == 0 || om_is_bool(partitioned) == 0 ? -1 :
(fenced == 1 || lease_ok == 0 ? 0 :
(votes < quorum ? 0 :
(partitioned == 1 && epoch_lag > 0 ? 1 :
(epoch_lag >= 3 ? 2 :
(votes == quorum || partitioned == 1 ? 3 : 4)))));
fn om_gov_sla_error_budget_gate(budget_used_pct:int, burn_rate:int, max_burn:int, inc_cnt:int, freeze_on:int, override_ok:int) -> int
ensures (result >= -1 && result <= 4) =
budget_used_pct < 0 || budget_used_pct > 100 || burn_rate < 0 || max_burn <= 0 ||
inc_cnt < 0 || om_is_bool(freeze_on) == 0 || om_is_bool(override_ok) == 0 ? -1 :
(budget_used_pct >= 100 && override_ok == 0 ? 0 :
(burn_rate > max_burn * 2 && override_ok == 0 ? 0 :
(freeze_on == 1 && override_ok == 0 ? 1 :
(burn_rate > max_burn || inc_cnt >= 3 ? 1 :
(budget_used_pct >= 80 ? 2 :
(budget_used_pct >= 60 || inc_cnt > 0 ? 3 : 4))))));
fn om_gov_cold_archive_retention(age_days:int, min_days:int, legal_hold:int, chk_ok:int, replicated:int, tier_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_days < 0 || min_days <= 0 || om_is_bool(legal_hold) == 0 ||
om_is_bool(chk_ok) == 0 || om_is_bool(replicated) == 0 || om_is_bool(tier_ok) == 0 ? -1 :
(legal_hold == 1 || chk_ok == 0 ? 0 :
(age_days < min_days ? 0 :
(replicated == 0 ? 1 :
(tier_ok == 0 ? 2 :
(age_days < min_days * 2 ? 3 : 4)))));
fn om_gov_release_cutover_century_gate(smoke_ok:int, canary_ok:int, rollback_ok:int, approvals:int, freeze_on:int, seal_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(smoke_ok) == 0 || om_is_bool(canary_ok) == 0 || om_is_bool(rollback_ok) == 0 ||
approvals < 0 || om_is_bool(freeze_on) == 0 || om_is_bool(seal_ok) == 0 ? -1 :
(seal_ok == 0 || rollback_ok == 0 ? 0 :
(smoke_ok == 0 || canary_ok == 0 ? 0 :
(freeze_on == 1 ? 1 :
(approvals == 0 ? 1 :
(approvals == 1 ? 2 :
(approvals == 2 ? 3 : 4))))));
fn om_gov_multi_region_failover(pri_ok:int, sec_ok:int, lag_s:int, max_lag_s:int, quorum_ok:int, auto_fo:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(pri_ok) == 0 || om_is_bool(sec_ok) == 0 || lag_s < 0 ||
max_lag_s <= 0 || om_is_bool(quorum_ok) == 0 || om_is_bool(auto_fo) == 0 ? -1 :
(sec_ok == 0 || quorum_ok == 0 ? 0 :
(pri_ok == 0 && auto_fo == 0 ? 1 :
(lag_s > max_lag_s ? 1 :
(pri_ok == 0 && auto_fo == 1 ? 2 :
(lag_s * 5 >= max_lag_s * 4 ? 3 : 4)))));
fn om_gov_secret_escrow_quorum(shares:int, threshold:int, hsm_ok:int, audit_ok:int, expired:int, emerg_flag:int) -> int
ensures (result >= -1 && result <= 4) =
shares < 0 || threshold <= 0 || om_is_bool(hsm_ok) == 0 ||
om_is_bool(audit_ok) == 0 || om_is_bool(expired) == 0 || om_is_bool(emerg_flag) == 0 ? -1 :
(expired == 1 || hsm_ok == 0 ? 0 :
(shares < threshold ? 0 :
(audit_ok == 0 ? 1 :
(emerg_flag == 1 ? 2 :
(shares == threshold ? 3 : 4)))));
fn om_gov_telemetry_cardinality_cap(series_k:int, max_series_k:int, drop_pct:int, buf_pct:int, hiprio:int, sampling_on:int) -> int
ensures (result >= -1 && result <= 4) =
series_k < 0 || max_series_k <= 0 || drop_pct < 0 || drop_pct > 100 ||
buf_pct < 0 || buf_pct > 100 || om_is_bool(hiprio) == 0 || om_is_bool(sampling_on) == 0 ? -1 :
(series_k > max_series_k && hiprio == 0 ? 0 :
(drop_pct >= 25 ? 0 :
(series_k > max_series_k && sampling_on == 0 ? 1 :
(buf_pct >= 90 ? 1 :
(buf_pct >= 75 ? 2 :
(series_k * 5 >= max_series_k * 4 || drop_pct >= 10 ? 3 : 4))))));
fn om_gov_compliance_evidence_seal(signed_cnt:int, min_signed:int, hash_ok:int, time_ok:int, ret_ok:int, auditor_ok:int) -> int
ensures (result >= -1 && result <= 4) =
signed_cnt < 0 || min_signed <= 0 || om_is_bool(hash_ok) == 0 ||
om_is_bool(time_ok) == 0 || om_is_bool(ret_ok) == 0 || om_is_bool(auditor_ok) == 0 ? -1 :
(hash_ok == 0 || ret_ok == 0 ? 0 :
(signed_cnt < min_signed ? 0 :
(time_ok == 0 ? 1 :
(auditor_ok == 0 ? 2 :
(signed_cnt == min_signed ? 3 : 4)))));
fn om_gov_audit_ledger_anchor(anchored:int, lag_s:int, max_lag_s:int, sig_ok:int, drift:int, force_seal:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(anchored) == 0 || lag_s < 0 || max_lag_s <= 0 ||
om_is_bool(sig_ok) == 0 || drift < 0 || om_is_bool(force_seal) == 0 ? -1 :
(sig_ok == 0 || anchored == 0 ? 0 :
(lag_s > max_lag_s || drift > 0 ? 1 :
(force_seal == 1 ? 2 :
(lag_s * 5 >= max_lag_s * 4 ? 3 : 4))));
fn om_gov_tenant_sandbox_escape_guard(confined:int, syscall_ok:int, violations:int, max_viol:int, net_iso:int, quarantine:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(confined) == 0 || om_is_bool(syscall_ok) == 0 || violations < 0 ||
max_viol <= 0 || om_is_bool(net_iso) == 0 || om_is_bool(quarantine) == 0 ? -1 :
(confined == 0 || syscall_ok == 0 || violations > max_viol ? 0 :
(quarantine == 1 ? 1 :
(net_iso == 0 ? 2 :
(violations == max_viol ? 3 : 4))));
fn om_gov_webhook_replay_dedup(sig_ok:int, age_s:int, max_age_s:int, seen_dup:int, nonce_ok:int, strict_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(sig_ok) == 0 || age_s < 0 || max_age_s <= 0 ||
om_is_bool(seen_dup) == 0 || om_is_bool(nonce_ok) == 0 || om_is_bool(strict_mode) == 0 ? -1 :
(sig_ok == 0 || seen_dup == 1 || nonce_ok == 0 ? 0 :
(age_s > max_age_s ? 1 :
(strict_mode == 1 && age_s * 2 > max_age_s ? 2 :
(age_s * 5 >= max_age_s * 4 ? 3 : 4))));
fn om_gov_db_schema_canary_gate(mig_ok:int, locks_held:int, max_locks:int, backup_ok:int, rollback_ready:int, bypass_req:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(mig_ok) == 0 || locks_held < 0 || max_locks <= 0 ||
om_is_bool(backup_ok) == 0 || om_is_bool(rollback_ready) == 0 || om_is_bool(bypass_req) == 0 ? -1 :
(mig_ok == 0 || backup_ok == 0 || locks_held > max_locks ? 0 :
(rollback_ready == 0 ? 1 :
(bypass_req == 1 ? 2 :
(locks_held * 5 >= max_locks * 4 ? 3 : 4))));
fn om_gov_dns_failover_ttl_guard(dns_ok:int, ttl_s:int, max_ttl_s:int, health_ok:int, flap_cnt:int, pin_override:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(dns_ok) == 0 || ttl_s <= 0 || max_ttl_s <= 0 ||
om_is_bool(health_ok) == 0 || flap_cnt < 0 || om_is_bool(pin_override) == 0 ? -1 :
(dns_ok == 0 || health_ok == 0 ? 0 :
(ttl_s > max_ttl_s || flap_cnt >= 3 ? 1 :
(pin_override == 1 ? 2 :
(ttl_s * 5 >= max_ttl_s * 4 || flap_cnt > 0 ? 3 : 4))));
fn om_gov_api_tenant_quota_seal(used:int, limit:int, burst_ok:int, bill_ok:int, soft_only:int, emerg_throttle:int) -> int
ensures (result >= -1 && result <= 4) =
used < 0 || limit <= 0 || om_is_bool(burst_ok) == 0 ||
om_is_bool(bill_ok) == 0 || om_is_bool(soft_only) == 0 || om_is_bool(emerg_throttle) == 0 ? -1 :
(bill_ok == 0 ? 0 :
(used > limit && burst_ok == 0 && soft_only == 0 ? 0 :
(emerg_throttle == 1 ? 1 :
(used > limit ? 2 :
(used * 5 >= limit * 4 ? 3 : 4)))));
fn om_gov_tls_cipher_downgrade_guard(tls_min:int, req_min:int, pfs_ok:int, ocsp_ok:int, legacy_exc:int, hsts_ok:int) -> int
ensures (result >= -1 && result <= 4) =
tls_min < 0 || req_min <= 0 || om_is_bool(pfs_ok) == 0 ||
om_is_bool(ocsp_ok) == 0 || om_is_bool(legacy_exc) == 0 || om_is_bool(hsts_ok) == 0 ? -1 :
(pfs_ok == 0 ? 0 :
(tls_min < req_min && legacy_exc == 0 ? 0 :
(ocsp_ok == 0 ? 1 :
(tls_min < req_min && legacy_exc == 1 ? 2 :
(hsts_ok == 0 ? 3 : 4)))));
fn om_gov_queue_partition_rebalance_gate(balanced:int, lag:int, max_lag:int, quorum_ok:int, freeze_flag:int, auto_rebal:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(balanced) == 0 || lag < 0 || max_lag <= 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(freeze_flag) == 0 || om_is_bool(auto_rebal) == 0 ? -1 :
(quorum_ok == 0 ? 0 :
(freeze_flag == 1 || lag > max_lag ? 1 :
(balanced == 0 && auto_rebal == 1 ? 2 :
(balanced == 0 || lag * 5 >= max_lag * 4 ? 3 : 4))));
fn om_gov_kms_key_rotation_window(key_age:int, max_age:int, dual_read:int, hsm_ok:int, freeze_rot:int, emerg_rot:int) -> int
ensures (result >= -1 && result <= 4) =
key_age < 0 || max_age <= 0 || om_is_bool(dual_read) == 0 ||
om_is_bool(hsm_ok) == 0 || om_is_bool(freeze_rot) == 0 || om_is_bool(emerg_rot) == 0 ? -1 :
(hsm_ok == 0 ? 0 :
(dual_read == 0 && key_age > max_age ? 0 :
(freeze_rot == 1 || key_age > max_age ? 1 :
(emerg_rot == 1 ? 2 :
(key_age * 5 >= max_age * 4 ? 3 : 4)))));
fn om_gov_audit_stream_backpressure(queued:int, cap:int, sink_ok:int, drop_mode:int, seal_ok:int, flush_req:int) -> int
ensures (result >= -1 && result <= 4) =
queued < 0 || cap <= 0 || om_is_bool(sink_ok) == 0 ||
om_is_bool(drop_mode) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(flush_req) == 0 ? -1 :
(sink_ok == 0 || seal_ok == 0 || drop_mode == 1 ? 0 :
(queued > cap ? 1 :
(flush_req == 1 ? 2 :
(queued * 5 >= cap * 4 ? 3 : 4))));
fn om_gov_iam_session_revocation_sync(synced:int, lag_s:int, max_lag_s:int, revoked_cnt:int, strict_ok:int, manual_ovr:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(synced) == 0 || lag_s < 0 || max_lag_s <= 0 ||
revoked_cnt < 0 || om_is_bool(strict_ok) == 0 || om_is_bool(manual_ovr) == 0 ? -1 :
(synced == 0 && strict_ok == 1 ? 0 :
(lag_s > max_lag_s ? 1 :
(manual_ovr == 1 ? 2 :
(synced == 0 || lag_s * 5 >= max_lag_s * 4 ? 3 : 4))));
fn om_gov_cache_poison_integrity_guard(sig_ok:int, ttl_ok:int, hit_rate:int, min_hit:int, purge_req:int, bypass_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(sig_ok) == 0 || om_is_bool(ttl_ok) == 0 || hit_rate < 0 ||
min_hit < 0 || om_is_bool(purge_req) == 0 || om_is_bool(bypass_ok) == 0 ? -1 :
(sig_ok == 0 || ttl_ok == 0 ? 0 :
(purge_req == 1 ? 1 :
(bypass_ok == 1 ? 2 :
(hit_rate < min_hit ? 3 : 4))));
fn om_gov_service_mesh_mtls_strict(mtls_on:int, cert_days:int, min_days:int, peer_ok:int, allow_plain:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(mtls_on) == 0 || cert_days < 0 || min_days <= 0 ||
om_is_bool(peer_ok) == 0 || om_is_bool(allow_plain) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(peer_ok == 0 || audit_ok == 0 ? 0 :
(mtls_on == 0 && allow_plain == 0 ? 0 :
(cert_days == 0 ? 1 :
(mtls_on == 0 && allow_plain == 1 ? 2 :
(cert_days < min_days ? 3 : 4)))));
fn om_gov_config_drift_reconcile_gate(in_sync:int, drift_cnt:int, max_drift:int, auto_heal:int, freeze_flag:int, sign_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(in_sync) == 0 || drift_cnt < 0 || max_drift <= 0 ||
om_is_bool(auto_heal) == 0 || om_is_bool(freeze_flag) == 0 || om_is_bool(sign_ok) == 0 ? -1 :
(sign_ok == 0 || drift_cnt > max_drift ? 0 :
(freeze_flag == 1 ? 1 :
(in_sync == 0 && auto_heal == 1 ? 2 :
(in_sync == 0 || drift_cnt > 0 ? 3 : 4))));
fn om_gov_billing_meter_watermark_guard(lag_s:int, max_lag_s:int, checksum_ok:int, backlog:int, cap:int, seal_req:int) -> int
ensures (result >= -1 && result <= 4) =
lag_s < 0 || max_lag_s <= 0 || om_is_bool(checksum_ok) == 0 ||
backlog < 0 || cap <= 0 || om_is_bool(seal_req) == 0 ? -1 :
(checksum_ok == 0 || backlog > cap ? 0 :
(lag_s > max_lag_s ? 1 :
(seal_req == 1 ? 2 :
(lag_s * 5 >= max_lag_s * 4 || backlog * 5 >= cap * 4 ? 3 : 4))));
fn om_gov_governance_milestone_120_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, rollback_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(rollback_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(rollback_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_artifact_sbom_attest_gate(sbom_ok:int, sig_ok:int, crit_cve:int, max_cve:int, wave_exc:int, freeze_rel:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(sbom_ok) == 0 || om_is_bool(sig_ok) == 0 || crit_cve < 0 ||
max_cve < 0 || om_is_bool(wave_exc) == 0 || om_is_bool(freeze_rel) == 0 ? -1 :
(sbom_ok == 0 || sig_ok == 0 ? 0 :
(crit_cve > max_cve && wave_exc == 0 ? 0 :
(freeze_rel == 1 ? 1 :
(crit_cve > max_cve && wave_exc == 1 ? 2 :
(crit_cve > 0 ? 3 : 4)))));
fn om_gov_egress_dlp_token_guard(dlp_ok:int, leak_score:int, max_score:int, masked_ok:int, override_ok:int, emerg_block:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(dlp_ok) == 0 || leak_score < 0 || max_score <= 0 ||
om_is_bool(masked_ok) == 0 || om_is_bool(override_ok) == 0 || om_is_bool(emerg_block) == 0 ? -1 :
(dlp_ok == 0 || emerg_block == 1 || masked_ok == 0 ? 0 :
(leak_score > max_score && override_ok == 0 ? 0 :
(leak_score > max_score && override_ok == 1 ? 2 :
(leak_score * 5 >= max_score * 4 ? 3 : 4))));
fn om_gov_chaos_fault_budget_gate(slo_ok:int, active_exp:int, max_exp:int, abort_ready:int, freeze_flag:int, canary_only:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(slo_ok) == 0 || active_exp < 0 || max_exp <= 0 ||
om_is_bool(abort_ready) == 0 || om_is_bool(freeze_flag) == 0 || om_is_bool(canary_only) == 0 ? -1 :
(slo_ok == 0 || abort_ready == 0 || active_exp > max_exp ? 0 :
(freeze_flag == 1 ? 1 :
(canary_only == 1 ? 2 :
(active_exp == max_exp ? 3 : 4))));
fn om_gov_finops_anomaly_cap_guard(spend:int, budget:int, spike_ok:int, ack_flag:int, hard_cap:int, freeze_flag:int) -> int
ensures (result >= -1 && result <= 4) =
spend < 0 || budget <= 0 || om_is_bool(spike_ok) == 0 ||
om_is_bool(ack_flag) == 0 || om_is_bool(hard_cap) == 0 || om_is_bool(freeze_flag) == 0 ? -1 :
(spend > budget && hard_cap == 1 ? 0 :
(freeze_flag == 1 ? 1 :
(spend > budget && ack_flag == 0 ? 1 :
(spike_ok == 0 && ack_flag == 1 ? 2 :
(spend * 5 >= budget * 4 ? 3 : 4)))));
fn om_gov_waf_bot_challenge_gate(bot_score:int, max_score:int, chall_ok:int, allow_list:int, panic_mode:int, log_ok:int) -> int
ensures (result >= -1 && result <= 4) =
bot_score < 0 || max_score <= 0 || om_is_bool(chall_ok) == 0 ||
om_is_bool(allow_list) == 0 || om_is_bool(panic_mode) == 0 || om_is_bool(log_ok) == 0 ? -1 :
(log_ok == 0 || panic_mode == 1 ? 0 :
(bot_score > max_score && allow_list == 0 ? 0 :
(chall_ok == 0 ? 1 :
(bot_score > max_score && allow_list == 1 ? 2 :
(bot_score * 5 >= max_score * 4 ? 3 : 4)))));
fn om_gov_dr_runbook_freshness_gate(age_days:int, max_days:int, drill_ok:int, owner_ok:int, waive_flag:int, freeze_rel:int) -> int
ensures (result >= -1 && result <= 4) =
age_days < 0 || max_days <= 0 || om_is_bool(drill_ok) == 0 ||
om_is_bool(owner_ok) == 0 || om_is_bool(waive_flag) == 0 || om_is_bool(freeze_rel) == 0 ? -1 :
(owner_ok == 0 ? 0 :
(drill_ok == 0 && waive_flag == 0 ? 0 :
(freeze_rel == 1 || age_days > max_days ? 1 :
(drill_ok == 0 && waive_flag == 1 ? 2 :
(age_days * 5 >= max_days * 4 ? 3 : 4)))));
fn om_gov_event_bus_schema_compat_gate(compat_ok:int, break_cnt:int, max_break:int, dual_write:int, force_push:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(compat_ok) == 0 || break_cnt < 0 || max_break < 0 ||
om_is_bool(dual_write) == 0 || om_is_bool(force_push) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 ? 0 :
(compat_ok == 0 && dual_write == 0 ? 0 :
(break_cnt > max_break ? 0 :
(force_push == 1 ? 1 :
(compat_ok == 0 && dual_write == 1 ? 2 :
(break_cnt > 0 ? 3 : 4))))));
fn om_gov_governance_milestone_128_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_slo_burn_rate_alert_gate(burn_x10:int, max_burn:int, err_budget_ok:int, multi_window_ok:int, page_muted:int, maint_ok:int) -> int
ensures (result >= -1 && result <= 4) =
burn_x10 < 0 || max_burn < 0 ||
om_is_bool(err_budget_ok) == 0 || om_is_bool(multi_window_ok) == 0 ||
om_is_bool(page_muted) == 0 || om_is_bool(maint_ok) == 0 ? -1 :
(err_budget_ok == 0 ? 0 :
(burn_x10 > max_burn ? 0 :
(multi_window_ok == 0 ? 1 :
(page_muted == 1 ? 2 :
(maint_ok == 0 ? 3 :
(burn_x10 > 0 ? 3 : 4))))));
fn om_gov_cold_start_warmup_gate(warm_pct:int, min_warm:int, p99_ms:int, max_p99:int, prewarm_ok:int, bypass_ok:int) -> int
ensures (result >= -1 && result <= 4) =
warm_pct < 0 || warm_pct > 100 || min_warm < 0 || min_warm > 100 ||
p99_ms < 0 || max_p99 < 0 ||
om_is_bool(prewarm_ok) == 0 || om_is_bool(bypass_ok) == 0 ? -1 :
(warm_pct < min_warm && bypass_ok == 0 ? 0 :
(p99_ms > max_p99 ? 0 :
(prewarm_ok == 0 ? 1 :
(warm_pct < min_warm && bypass_ok == 1 ? 2 :
(p99_ms > 0 ? 3 : 4)))));
fn om_gov_rbac_abac_conflict_guard(policy_ok:int, conflict_cnt:int, max_conflict:int, deny_wins_ok:int, break_glass:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(policy_ok) == 0 || conflict_cnt < 0 || max_conflict < 0 ||
om_is_bool(deny_wins_ok) == 0 || om_is_bool(break_glass) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 ? 0 :
(policy_ok == 0 || deny_wins_ok == 0 ? 0 :
(conflict_cnt > max_conflict ? 0 :
(break_glass == 1 ? 1 :
(conflict_cnt > 0 ? 2 : 4)))));
fn om_gov_cross_cluster_sync_gate(lag_ms:int, max_lag:int, quorum_ok:int, drift_cnt:int, max_drift:int, fence_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_ms < 0 || max_lag < 0 || om_is_bool(quorum_ok) == 0 ||
drift_cnt < 0 || max_drift < 0 || om_is_bool(fence_ok) == 0 ? -1 :
(quorum_ok == 0 || fence_ok == 0 ? 0 :
(lag_ms > max_lag || drift_cnt > max_drift ? 0 :
(drift_cnt > 0 ? 2 :
(lag_ms > 0 ? 3 : 4))));
fn om_gov_canary_rollback_score_gate(err_rate:int, max_err:int, p99_ms:int, max_p99:int, auto_rb_ok:int, hold_flag:int) -> int
ensures (result >= -1 && result <= 4) =
err_rate < 0 || max_err < 0 || p99_ms < 0 || max_p99 < 0 ||
om_is_bool(auto_rb_ok) == 0 || om_is_bool(hold_flag) == 0 ? -1 :
(auto_rb_ok == 0 ? 0 :
(err_rate > max_err || p99_ms > max_p99 ? 0 :
(hold_flag == 1 ? 1 :
(err_rate > 0 ? 2 :
(p99_ms > 0 ? 3 : 4)))));
fn om_gov_egress_cost_spike_guard(spend_x10:int, max_spend:int, cap_ok:int, burst_ok:int, waiver_ok:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
spend_x10 < 0 || max_spend < 0 ||
om_is_bool(cap_ok) == 0 || om_is_bool(burst_ok) == 0 ||
om_is_bool(waiver_ok) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || cap_ok == 0 ? 0 :
(spend_x10 > max_spend && waiver_ok == 0 ? 0 :
(spend_x10 > max_spend && waiver_ok == 1 ? 2 :
(burst_ok == 0 ? 1 :
(spend_x10 > 0 ? 3 : 4)))));
fn om_gov_build_provenance_slsa_gate(slsa_lvl:int, min_lvl:int, sig_ok:int, repro_ok:int, exempt_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
slsa_lvl < 0 || slsa_lvl > 4 || min_lvl < 0 || min_lvl > 4 ||
om_is_bool(sig_ok) == 0 || om_is_bool(repro_ok) == 0 ||
om_is_bool(exempt_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || sig_ok == 0 ? 0 :
(slsa_lvl < min_lvl && exempt_flag == 0 ? 0 :
(repro_ok == 0 ? 1 :
(slsa_lvl < min_lvl && exempt_flag == 1 ? 2 :
(slsa_lvl < 4 ? 3 : 4)))));
fn om_gov_runtime_heap_limit_guard(heap_pct:int, max_heap:int, gc_ok:int, oom_cnt:int, drain_ok:int, force_ok:int) -> int
ensures (result >= -1 && result <= 4) =
heap_pct < 0 || heap_pct > 100 || max_heap < 0 || max_heap > 100 ||
om_is_bool(gc_ok) == 0 || oom_cnt < 0 ||
om_is_bool(drain_ok) == 0 || om_is_bool(force_ok) == 0 ? -1 :
(oom_cnt > 0 && force_ok == 0 ? 0 :
(heap_pct > max_heap && drain_ok == 0 ? 0 :
(gc_ok == 0 ? 1 :
(oom_cnt > 0 && force_ok == 1 ? 2 :
(heap_pct > max_heap && drain_ok == 1 ? 2 :
(heap_pct > 0 ? 3 : 4))))));
fn om_gov_dnssec_expiry_gate(days_left:int, min_days:int, ds_sync_ok:int, rollover_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
days_left < 0 || min_days < 0 ||
om_is_bool(ds_sync_ok) == 0 || om_is_bool(rollover_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || ds_sync_ok == 0 ? 0 :
(days_left < min_days && grace_flag == 0 ? 0 :
(rollover_ok == 0 ? 1 :
(days_left < min_days && grace_flag == 1 ? 2 :
(days_left < min_days * 2 ? 3 : 4)))));
fn om_gov_queue_lag_autoscale_guard(lag_sec:int, max_lag:int, scale_ok:int, max_rep_hit:int, cooldown_ok:int, bypass_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(scale_ok) == 0 || om_is_bool(max_rep_hit) == 0 ||
om_is_bool(cooldown_ok) == 0 || om_is_bool(bypass_ok) == 0 ? -1 :
(scale_ok == 0 && bypass_ok == 0 ? 0 :
(lag_sec > max_lag && max_rep_hit == 1 ? 0 :
(cooldown_ok == 0 ? 1 :
(scale_ok == 0 && bypass_ok == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_log_retention_worm_gate(worm_ok:int, age_days:int, min_days:int, legal_hold:int, tamper_cnt:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(worm_ok) == 0 || age_days < 0 || min_days < 0 ||
om_is_bool(legal_hold) == 0 || tamper_cnt < 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || worm_ok == 0 || tamper_cnt > 0 ? 0 :
(legal_hold == 1 ? 1 :
(age_days < min_days ? 2 :
(age_days == min_days ? 3 : 4))));
fn om_gov_governance_milestone_140_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_ingress_rate_burst_gate(rps:int, max_rps:int, burst_ok:int, ddos_flag:int, allow_list:int, log_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rps < 0 || max_rps <= 0 ||
om_is_bool(burst_ok) == 0 || om_is_bool(ddos_flag) == 0 ||
om_is_bool(allow_list) == 0 || om_is_bool(log_ok) == 0 ? -1 :
(log_ok == 0 || ddos_flag == 1 ? 0 :
(rps > max_rps && allow_list == 0 ? 0 :
(burst_ok == 0 ? 1 :
(rps > max_rps && allow_list == 1 ? 2 :
(rps * 5 >= max_rps * 4 ? 3 : 4)))));
fn om_gov_secret_drift_rotation_gate(age_hrs:int, max_hrs:int, drift_cnt:int, dual_key_ok:int, force_rot:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_hrs < 0 || max_hrs <= 0 || drift_cnt < 0 ||
om_is_bool(dual_key_ok) == 0 || om_is_bool(force_rot) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 ? 0 :
(drift_cnt > 0 && dual_key_ok == 0 ? 0 :
(force_rot == 1 || age_hrs > max_hrs ? 1 :
(drift_cnt > 0 && dual_key_ok == 1 ? 2 :
(age_hrs * 5 >= max_hrs * 4 ? 3 : 4)))));
fn om_gov_db_conn_pool_saturation_guard(used_pct:int, max_pct:int, queue_cnt:int, replica_ok:int, drain_ok:int, bypass_ok:int) -> int
ensures (result >= -1 && result <= 4) =
used_pct < 0 || used_pct > 100 || max_pct < 0 || max_pct > 100 ||
queue_cnt < 0 || om_is_bool(replica_ok) == 0 ||
om_is_bool(drain_ok) == 0 || om_is_bool(bypass_ok) == 0 ? -1 :
(replica_ok == 0 && bypass_ok == 0 ? 0 :
(used_pct > max_pct && drain_ok == 0 ? 0 :
(queue_cnt > 0 ? 1 :
(used_pct > max_pct && drain_ok == 1 ? 2 :
(used_pct > 0 ? 3 : 4)))));
fn om_gov_telemetry_sampling_budget_gate(sample_pct:int, min_pct:int, drop_cnt:int, max_drop:int, cost_ok:int, force_full:int) -> int
ensures (result >= -1 && result <= 4) =
sample_pct < 0 || sample_pct > 100 || min_pct < 0 || min_pct > 100 ||
drop_cnt < 0 || max_drop < 0 ||
om_is_bool(cost_ok) == 0 || om_is_bool(force_full) == 0 ? -1 :
(cost_ok == 0 && force_full == 0 ? 0 :
(drop_cnt > max_drop ? 0 :
(force_full == 1 ? 1 :
(sample_pct < min_pct ? 2 :
(drop_cnt > 0 ? 3 : 4)))));
fn om_gov_edge_cache_invalidation_gate(stale_cnt:int, max_stale:int, purge_ok:int, origin_ok:int, force_purge:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
stale_cnt < 0 || max_stale < 0 ||
om_is_bool(purge_ok) == 0 || om_is_bool(origin_ok) == 0 ||
om_is_bool(force_purge) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || origin_ok == 0 ? 0 :
(stale_cnt > max_stale && force_purge == 0 ? 0 :
(purge_ok == 0 ? 1 :
(stale_cnt > max_stale && force_purge == 1 ? 2 :
(stale_cnt > 0 ? 3 : 4)))));
fn om_gov_replica_read_lag_guard(lag_ms:int, max_lag:int, quorum_ok:int, fallback_ok:int, read_only:int, bypass_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_ms < 0 || max_lag < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(fallback_ok) == 0 ||
om_is_bool(read_only) == 0 || om_is_bool(bypass_ok) == 0 ? -1 :
(quorum_ok == 0 && bypass_ok == 0 ? 0 :
(lag_ms > max_lag && fallback_ok == 0 ? 0 :
(read_only == 1 ? 1 :
(lag_ms > max_lag && fallback_ok == 1 ? 2 :
(lag_ms > 0 ? 3 : 4)))));
fn om_gov_audit_export_encryption_gate(enc_ok:int, kms_ok:int, sig_ok:int, dlp_cnt:int, exempt_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(enc_ok) == 0 || om_is_bool(kms_ok) == 0 || om_is_bool(sig_ok) == 0 ||
dlp_cnt < 0 || om_is_bool(exempt_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || enc_ok == 0 || kms_ok == 0 ? 0 :
(dlp_cnt > 0 && exempt_flag == 0 ? 0 :
(sig_ok == 0 ? 1 :
(dlp_cnt > 0 && exempt_flag == 1 ? 2 : 4))));
fn om_gov_governance_milestone_148_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_webhook_sig_skew_guard(skew_sec:int, max_skew:int, sig_ok:int, replay_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
skew_sec < 0 || max_skew < 0 ||
om_is_bool(sig_ok) == 0 || om_is_bool(replay_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || sig_ok == 0 || replay_ok == 0 ? 0 :
(skew_sec > max_skew && grace_flag == 0 ? 0 :
(skew_sec > max_skew && grace_flag == 1 ? 2 :
(skew_sec > 0 ? 3 : 4))));
fn om_gov_api_deprecated_version_gate(ver_num:int, min_ver:int, sunset_hit:int, allow_legacy:int, warn_sent:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
ver_num < 0 || min_ver < 0 ||
om_is_bool(sunset_hit) == 0 || om_is_bool(allow_legacy) == 0 ||
om_is_bool(warn_sent) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 ? 0 :
(ver_num < min_ver && allow_legacy == 0 ? 0 :
(sunset_hit == 1 && allow_legacy == 0 ? 0 :
(sunset_hit == 1 && allow_legacy == 1 ? 1 :
(ver_num < min_ver && allow_legacy == 1 ? 2 :
(warn_sent == 0 ? 3 : 4))))));
fn om_gov_gpu_spot_eviction_guard(spot_pct:int, max_spot:int, fallback_ok:int, drain_ok:int, force_spot:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
spot_pct < 0 || spot_pct > 100 || max_spot < 0 || max_spot > 100 ||
om_is_bool(fallback_ok) == 0 || om_is_bool(drain_ok) == 0 ||
om_is_bool(force_spot) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 ? 0 :
(spot_pct > max_spot && fallback_ok == 0 ? 0 :
(drain_ok == 0 ? 1 :
(force_spot == 1 && spot_pct > max_spot ? 2 :
(spot_pct > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_152_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_tls_ocsp_staple_guard(age_hrs:int, max_age:int, staple_ok:int, fallback_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_hrs < 0 || max_age < 0 ||
om_is_bool(staple_ok) == 0 || om_is_bool(fallback_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 ? 0 :
(staple_ok == 0 && fallback_ok == 0 ? 0 :
(age_hrs > max_age && grace_flag == 0 ? 0 :
(staple_ok == 0 && fallback_ok == 1 ? 1 :
(age_hrs > max_age && grace_flag == 1 ? 2 :
(age_hrs > 0 ? 3 : 4))))));
fn om_gov_ingress_waf_rule_sync_gate(lag_sec:int, max_lag:int, sig_ok:int, quorum_ok:int, allow_stale:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(sig_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(allow_stale) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || sig_ok == 0 || quorum_ok == 0 ? 0 :
(lag_sec > max_lag && allow_stale == 0 ? 0 :
(lag_sec > max_lag && allow_stale == 1 ? 2 :
(lag_sec > 0 ? 3 : 4))));
fn om_gov_backup_verify_restore_gate(rpo_min:int, max_rpo:int, hash_ok:int, drill_ok:int, exempt_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rpo_min < 0 || max_rpo < 0 ||
om_is_bool(hash_ok) == 0 || om_is_bool(drill_ok) == 0 ||
om_is_bool(exempt_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || hash_ok == 0 ? 0 :
(rpo_min > max_rpo && exempt_flag == 0 ? 0 :
(drill_ok == 0 ? 1 :
(rpo_min > max_rpo && exempt_flag == 1 ? 2 :
(rpo_min > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_156_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_cdn_origin_shield_guard(err_rate_bp:int, max_bp:int, shield_ok:int, origin_ok:int, fallback_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
err_rate_bp < 0 || max_bp < 0 ||
om_is_bool(shield_ok) == 0 || om_is_bool(origin_ok) == 0 ||
om_is_bool(fallback_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || (shield_ok == 0 && origin_ok == 0) ? 0 :
(err_rate_bp > max_bp && fallback_flag == 0 ? 0 :
(shield_ok == 0 || origin_ok == 0 ? 1 :
(err_rate_bp > max_bp && fallback_flag == 1 ? 2 :
(err_rate_bp > 0 ? 3 : 4)))));
fn om_gov_cert_pin_rotation_gate(skew_hrs:int, max_skew:int, pin_valid:int, dual_pin:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
skew_hrs < 0 || max_skew < 0 ||
om_is_bool(pin_valid) == 0 || om_is_bool(dual_pin) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pin_valid == 0 ? 0 :
(skew_hrs > max_skew && grace_flag == 0 ? 0 :
(dual_pin == 0 ? 1 :
(skew_hrs > max_skew && grace_flag == 1 ? 2 :
(skew_hrs > 0 ? 3 : 4)))));
fn om_gov_log_integrity_merkle_guard(lag_sec:int, max_lag:int, root_ok:int, quorum_ok:int, replay_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(root_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(replay_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || root_ok == 0 ? 0 :
(lag_sec > max_lag && replay_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(lag_sec > max_lag && replay_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_160_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_rate_limit_adaptive_guard(rps_pct:int, max_pct:int, burst_ok:int, ddosed_flag:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rps_pct < 0 || max_pct < 0 ||
om_is_bool(burst_ok) == 0 || om_is_bool(ddosed_flag) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || ddosed_flag == 1 ? 0 :
(rps_pct > max_pct && grace_flag == 0 ? 0 :
(burst_ok == 0 ? 1 :
(rps_pct > max_pct && grace_flag == 1 ? 2 :
(rps_pct > 0 ? 3 : 4)))));
fn om_gov_oidc_jwks_rotation_gate(age_hrs:int, max_age:int, jwks_ok:int, dual_key:int, allow_stale:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_hrs < 0 || max_age < 0 ||
om_is_bool(jwks_ok) == 0 || om_is_bool(dual_key) == 0 ||
om_is_bool(allow_stale) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || jwks_ok == 0 ? 0 :
(age_hrs > max_age && allow_stale == 0 ? 0 :
(dual_key == 0 ? 1 :
(age_hrs > max_age && allow_stale == 1 ? 2 :
(age_hrs > 0 ? 3 : 4)))));
fn om_gov_object_worm_lock_guard(drift_sec:int, max_drift:int, lock_ok:int, quorum_ok:int, exempt_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
drift_sec < 0 || max_drift < 0 ||
om_is_bool(lock_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(exempt_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || lock_ok == 0 ? 0 :
(drift_sec > max_drift && exempt_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(drift_sec > max_drift && exempt_flag == 1 ? 2 :
(drift_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_164_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_egress_mtls_pin_guard(age_hrs:int, max_age:int, pin_ok:int, quorum_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_hrs < 0 || max_age < 0 ||
om_is_bool(pin_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pin_ok == 0 ? 0 :
(age_hrs > max_age && grace_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(age_hrs > max_age && grace_flag == 1 ? 2 :
(age_hrs > 0 ? 3 : 4)))));
fn om_gov_tenant_cpu_throttle_gate(util_pct:int, max_pct:int, burst_ok:int, noisy_flag:int, exempt_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
util_pct < 0 || max_pct < 0 ||
om_is_bool(burst_ok) == 0 || om_is_bool(noisy_flag) == 0 ||
om_is_bool(exempt_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || noisy_flag == 1 ? 0 :
(util_pct > max_pct && exempt_flag == 0 ? 0 :
(burst_ok == 0 ? 1 :
(util_pct > max_pct && exempt_flag == 1 ? 2 :
(util_pct > 0 ? 3 : 4)))));
fn om_gov_siem_pipeline_lag_guard(lag_sec:int, max_lag:int, schema_ok:int, replay_ok:int, allow_stale:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(schema_ok) == 0 || om_is_bool(replay_ok) == 0 ||
om_is_bool(allow_stale) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || schema_ok == 0 ? 0 :
(lag_sec > max_lag && allow_stale == 0 ? 0 :
(replay_ok == 0 ? 1 :
(lag_sec > max_lag && allow_stale == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_168_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_bgp_anycast_flap_guard(flaps_min:int, max_flaps:int, route_ok:int, quorum_ok:int, dampen_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
flaps_min < 0 || max_flaps < 0 ||
om_is_bool(route_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(dampen_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || route_ok == 0 ? 0 :
(flaps_min > max_flaps && dampen_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(flaps_min > max_flaps && dampen_flag == 1 ? 2 :
(flaps_min > 0 ? 3 : 4)))));
fn om_gov_scim_sync_drift_gate(drift_cnt:int, max_drift:int, schema_ok:int, lock_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
drift_cnt < 0 || max_drift < 0 ||
om_is_bool(schema_ok) == 0 || om_is_bool(lock_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || schema_ok == 0 ? 0 :
(drift_cnt > max_drift && grace_flag == 0 ? 0 :
(lock_ok == 0 ? 1 :
(drift_cnt > max_drift && grace_flag == 1 ? 2 :
(drift_cnt > 0 ? 3 : 4)))));
fn om_gov_hsm_slot_health_guard(err_cnt:int, max_err:int, slot_ok:int, backup_ok:int, bypass_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
err_cnt < 0 || max_err < 0 ||
om_is_bool(slot_ok) == 0 || om_is_bool(backup_ok) == 0 ||
om_is_bool(bypass_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || slot_ok == 0 ? 0 :
(err_cnt > max_err && bypass_flag == 0 ? 0 :
(backup_ok == 0 ? 1 :
(err_cnt > max_err && bypass_flag == 1 ? 2 :
(err_cnt > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_172_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_zero_trust_session_guard(risk_score:int, max_risk:int, mfa_ok:int, device_ok:int, stepup_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
risk_score < 0 || max_risk < 0 ||
om_is_bool(mfa_ok) == 0 || om_is_bool(device_ok) == 0 ||
om_is_bool(stepup_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || mfa_ok == 0 ? 0 :
(risk_score > max_risk && stepup_flag == 0 ? 0 :
(device_ok == 0 ? 1 :
(risk_score > max_risk && stepup_flag == 1 ? 2 :
(risk_score > 0 ? 3 : 4)))));
fn om_gov_secrets_lease_ttl_gate(age_sec:int, max_age:int, lease_ok:int, revok_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_sec < 0 || max_age < 0 ||
om_is_bool(lease_ok) == 0 || om_is_bool(revok_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || lease_ok == 0 ? 0 :
(age_sec > max_age && grace_flag == 0 ? 0 :
(revok_ok == 0 ? 1 :
(age_sec > max_age && grace_flag == 1 ? 2 :
(age_sec > 0 ? 3 : 4)))));
fn om_gov_dr_region_failover_guard(rpo_lag:int, max_rpo:int, quorum_ok:int, dns_ok:int, drill_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rpo_lag < 0 || max_rpo < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(dns_ok) == 0 ||
om_is_bool(drill_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || quorum_ok == 0 ? 0 :
(rpo_lag > max_rpo && drill_flag == 0 ? 0 :
(dns_ok == 0 ? 1 :
(rpo_lag > max_rpo && drill_flag == 1 ? 2 :
(rpo_lag > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_176_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_spiffe_svid_expiry_guard(age_min:int, max_age:int, trust_ok:int, chain_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_min < 0 || max_age < 0 ||
om_is_bool(trust_ok) == 0 || om_is_bool(chain_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || trust_ok == 0 ? 0 :
(age_min > max_age && grace_flag == 0 ? 0 :
(chain_ok == 0 ? 1 :
(age_min > max_age && grace_flag == 1 ? 2 :
(age_min > 0 ? 3 : 4)))));
fn om_gov_mesh_retry_budget_gate(retry_pct:int, max_pct:int, circuit_ok:int, quorum_ok:int, burst_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
retry_pct < 0 || max_pct < 0 ||
om_is_bool(circuit_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(burst_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || circuit_ok == 0 ? 0 :
(retry_pct > max_pct && burst_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(retry_pct > max_pct && burst_flag == 1 ? 2 :
(retry_pct > 0 ? 3 : 4)))));
fn om_gov_kms_dek_rotation_guard(days_old:int, max_days:int, key_ok:int, hsm_ok:int, defer_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
days_old < 0 || max_days < 0 ||
om_is_bool(key_ok) == 0 || om_is_bool(hsm_ok) == 0 ||
om_is_bool(defer_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || key_ok == 0 ? 0 :
(days_old > max_days && defer_flag == 0 ? 0 :
(hsm_ok == 0 ? 1 :
(days_old > max_days && defer_flag == 1 ? 2 :
(days_old > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_180_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_sbom_signature_guard(unsigned_cnt:int, max_unsigned:int, sig_ok:int, prov_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
unsigned_cnt < 0 || max_unsigned < 0 ||
om_is_bool(sig_ok) == 0 || om_is_bool(prov_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || sig_ok == 0 ? 0 :
(unsigned_cnt > max_unsigned && waiver_flag == 0 ? 0 :
(prov_ok == 0 ? 1 :
(unsigned_cnt > max_unsigned && waiver_flag == 1 ? 2 :
(unsigned_cnt > 0 ? 3 : 4)))));
fn om_gov_dnssec_ds_rollover_gate(ttl_skew:int, max_skew:int, chain_ok:int, quorum_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
ttl_skew < 0 || max_skew < 0 ||
om_is_bool(chain_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || chain_ok == 0 ? 0 :
(ttl_skew > max_skew && grace_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(ttl_skew > max_skew && grace_flag == 1 ? 2 :
(ttl_skew > 0 ? 3 : 4)))));
fn om_gov_otel_drop_rate_guard(drop_pct:int, max_drop:int, sink_ok:int, buffer_ok:int, sample_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
drop_pct < 0 || max_drop < 0 ||
om_is_bool(sink_ok) == 0 || om_is_bool(buffer_ok) == 0 ||
om_is_bool(sample_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || sink_ok == 0 ? 0 :
(drop_pct > max_drop && sample_flag == 0 ? 0 :
(buffer_ok == 0 ? 1 :
(drop_pct > max_drop && sample_flag == 1 ? 2 :
(drop_pct > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_184_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_pod_seccomp_guard(unconfined_cnt:int, max_unconfined:int, profile_ok:int, adm_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
unconfined_cnt < 0 || max_unconfined < 0 ||
om_is_bool(profile_ok) == 0 || om_is_bool(adm_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || profile_ok == 0 ? 0 :
(unconfined_cnt > max_unconfined && waiver_flag == 0 ? 0 :
(adm_ok == 0 ? 1 :
(unconfined_cnt > max_unconfined && waiver_flag == 1 ? 2 :
(unconfined_cnt > 0 ? 3 : 4)))));
fn om_gov_api_rate_burst_gate(burst_pct:int, max_burst:int, quota_ok:int, edge_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
burst_pct < 0 || max_burst < 0 ||
om_is_bool(quota_ok) == 0 || om_is_bool(edge_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || quota_ok == 0 ? 0 :
(burst_pct > max_burst && grace_flag == 0 ? 0 :
(edge_ok == 0 ? 1 :
(burst_pct > max_burst && grace_flag == 1 ? 2 :
(burst_pct > 0 ? 3 : 4)))));
fn om_gov_snapshot_chain_guard(gap_cnt:int, max_gap:int, hash_ok:int, replica_ok:int, defer_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
gap_cnt < 0 || max_gap < 0 ||
om_is_bool(hash_ok) == 0 || om_is_bool(replica_ok) == 0 ||
om_is_bool(defer_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || hash_ok == 0 ? 0 :
(gap_cnt > max_gap && defer_flag == 0 ? 0 :
(replica_ok == 0 ? 1 :
(gap_cnt > max_gap && defer_flag == 1 ? 2 :
(gap_cnt > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_188_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_tls_cipher_floor_guard(weak_cnt:int, max_weak:int, suite_ok:int, hsts_ok:int, legacy_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
weak_cnt < 0 || max_weak < 0 ||
om_is_bool(suite_ok) == 0 || om_is_bool(hsts_ok) == 0 ||
om_is_bool(legacy_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || suite_ok == 0 ? 0 :
(weak_cnt > max_weak && legacy_flag == 0 ? 0 :
(hsts_ok == 0 ? 1 :
(weak_cnt > max_weak && legacy_flag == 1 ? 2 :
(weak_cnt > 0 ? 3 : 4)))));
fn om_gov_rbac_wildcard_role_gate(wild_cnt:int, max_wild:int, scope_ok:int, approver_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
wild_cnt < 0 || max_wild < 0 ||
om_is_bool(scope_ok) == 0 || om_is_bool(approver_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || scope_ok == 0 ? 0 :
(wild_cnt > max_wild && waiver_flag == 0 ? 0 :
(approver_ok == 0 ? 1 :
(wild_cnt > max_wild && waiver_flag == 1 ? 2 :
(wild_cnt > 0 ? 3 : 4)))));
fn om_gov_wal_fsync_lag_guard(lag_ms:int, max_lag:int, disk_ok:int, mirror_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_ms < 0 || max_lag < 0 ||
om_is_bool(disk_ok) == 0 || om_is_bool(mirror_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || disk_ok == 0 ? 0 :
(lag_ms > max_lag && grace_flag == 0 ? 0 :
(mirror_ok == 0 ? 1 :
(lag_ms > max_lag && grace_flag == 1 ? 2 :
(lag_ms > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_192_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_ci_provenance_guard(unsigned_jobs:int, max_unsigned:int, att_ok:int, slsa_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
unsigned_jobs < 0 || max_unsigned < 0 ||
om_is_bool(att_ok) == 0 || om_is_bool(slsa_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || att_ok == 0 ? 0 :
(unsigned_jobs > max_unsigned && waiver_flag == 0 ? 0 :
(slsa_ok == 0 ? 1 :
(unsigned_jobs > max_unsigned && waiver_flag == 1 ? 2 :
(unsigned_jobs > 0 ? 3 : 4)))));
fn om_gov_sso_saml_skew_gate(skew_sec:int, max_skew:int, idp_ok:int, cert_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
skew_sec < 0 || max_skew < 0 ||
om_is_bool(idp_ok) == 0 || om_is_bool(cert_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || idp_ok == 0 ? 0 :
(skew_sec > max_skew && grace_flag == 0 ? 0 :
(cert_ok == 0 ? 1 :
(skew_sec > max_skew && grace_flag == 1 ? 2 :
(skew_sec > 0 ? 3 : 4)))));
fn om_gov_egress_nat_pool_guard(used_pct:int, max_used:int, pool_ok:int, route_ok:int, burst_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
used_pct < 0 || max_used < 0 ||
om_is_bool(pool_ok) == 0 || om_is_bool(route_ok) == 0 ||
om_is_bool(burst_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pool_ok == 0 ? 0 :
(used_pct > max_used && burst_flag == 0 ? 0 :
(route_ok == 0 ? 1 :
(used_pct > max_used && burst_flag == 1 ? 2 :
(used_pct > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_196_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_k8s_pdb_breach_guard(disrupted_pods:int, max_disrupted:int, pdb_ok:int, quorum_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
disrupted_pods < 0 || max_disrupted < 0 ||
om_is_bool(pdb_ok) == 0 || om_is_bool(quorum_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pdb_ok == 0 ? 0 :
(disrupted_pods > max_disrupted && maint_flag == 0 ? 0 :
(quorum_ok == 0 ? 1 :
(disrupted_pods > max_disrupted && maint_flag == 1 ? 2 :
(disrupted_pods > 0 ? 3 : 4)))));
fn om_gov_dns_anycast_jitter_gate(jitter_ms:int, max_jitter:int, ns_ok:int, glue_ok:int, surge_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
jitter_ms < 0 || max_jitter < 0 ||
om_is_bool(ns_ok) == 0 || om_is_bool(glue_ok) == 0 ||
om_is_bool(surge_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || ns_ok == 0 ? 0 :
(jitter_ms > max_jitter && surge_flag == 0 ? 0 :
(glue_ok == 0 ? 1 :
(jitter_ms > max_jitter && surge_flag == 1 ? 2 :
(jitter_ms > 0 ? 3 : 4)))));
fn om_gov_finops_burst_cap_guard(overage_pct:int, max_overage:int, budget_ok:int, tag_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
overage_pct < 0 || max_overage < 0 ||
om_is_bool(budget_ok) == 0 || om_is_bool(tag_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || budget_ok == 0 ? 0 :
(overage_pct > max_overage && waiver_flag == 0 ? 0 :
(tag_ok == 0 ? 1 :
(overage_pct > max_overage && waiver_flag == 1 ? 2 :
(overage_pct > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_200_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_mtls_crl_lag_guard(lag_min:int, max_lag:int, crl_ok:int, ocsp_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_min < 0 || max_lag < 0 ||
om_is_bool(crl_ok) == 0 || om_is_bool(ocsp_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || crl_ok == 0 ? 0 :
(lag_min > max_lag && grace_flag == 0 ? 0 :
(ocsp_ok == 0 ? 1 :
(lag_min > max_lag && grace_flag == 1 ? 2 :
(lag_min > 0 ? 3 : 4)))));
fn om_gov_api_schema_break_gate(breaking_cnt:int, max_breaking:int, compat_ok:int, deprec_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
breaking_cnt < 0 || max_breaking < 0 ||
om_is_bool(compat_ok) == 0 || om_is_bool(deprec_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || compat_ok == 0 ? 0 :
(breaking_cnt > max_breaking && waiver_flag == 0 ? 0 :
(deprec_ok == 0 ? 1 :
(breaking_cnt > max_breaking && waiver_flag == 1 ? 2 :
(breaking_cnt > 0 ? 3 : 4)))));
fn om_gov_object_bitrot_scrub_guard(corrupt_cnt:int, max_corrupt:int, scrub_ok:int, replica_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
corrupt_cnt < 0 || max_corrupt < 0 ||
om_is_bool(scrub_ok) == 0 || om_is_bool(replica_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || scrub_ok == 0 ? 0 :
(corrupt_cnt > max_corrupt && maint_flag == 0 ? 0 :
(replica_ok == 0 ? 1 :
(corrupt_cnt > max_corrupt && maint_flag == 1 ? 2 :
(corrupt_cnt > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_204_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_mesh_egress_quota_guard(used_pct:int, max_used:int, quota_ok:int, route_ok:int, burst_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
used_pct < 0 || max_used < 0 ||
om_is_bool(quota_ok) == 0 || om_is_bool(route_ok) == 0 ||
om_is_bool(burst_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || quota_ok == 0 ? 0 :
(used_pct > max_used && burst_flag == 0 ? 0 :
(route_ok == 0 ? 1 :
(used_pct > max_used && burst_flag == 1 ? 2 :
(used_pct > 0 ? 3 : 4)))));
fn om_gov_token_replay_skew_gate(skew_sec:int, max_skew:int, jti_ok:int, sig_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
skew_sec < 0 || max_skew < 0 ||
om_is_bool(jti_ok) == 0 || om_is_bool(sig_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || jti_ok == 0 ? 0 :
(skew_sec > max_skew && grace_flag == 0 ? 0 :
(sig_ok == 0 ? 1 :
(skew_sec > max_skew && grace_flag == 1 ? 2 :
(skew_sec > 0 ? 3 : 4)))));
fn om_gov_dr_snapshot_age_guard(age_min:int, max_age:int, snap_ok:int, copy_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_min < 0 || max_age < 0 ||
om_is_bool(snap_ok) == 0 || om_is_bool(copy_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || snap_ok == 0 ? 0 :
(age_min > max_age && maint_flag == 0 ? 0 :
(copy_ok == 0 ? 1 :
(age_min > max_age && maint_flag == 1 ? 2 :
(age_min > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_208_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_tls_session_ticket_guard(age_hrs:int, max_age:int, key_ok:int, rot_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_hrs < 0 || max_age < 0 ||
om_is_bool(key_ok) == 0 || om_is_bool(rot_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || key_ok == 0 ? 0 :
(age_hrs > max_age && grace_flag == 0 ? 0 :
(rot_ok == 0 ? 1 :
(age_hrs > max_age && grace_flag == 1 ? 2 :
(age_hrs > 0 ? 3 : 4)))));
fn om_gov_ci_cache_poison_gate(miss_cnt:int, max_miss:int, digest_ok:int, lock_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
miss_cnt < 0 || max_miss < 0 ||
om_is_bool(digest_ok) == 0 || om_is_bool(lock_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || digest_ok == 0 ? 0 :
(miss_cnt > max_miss && waiver_flag == 0 ? 0 :
(lock_ok == 0 ? 1 :
(miss_cnt > max_miss && waiver_flag == 1 ? 2 :
(miss_cnt > 0 ? 3 : 4)))));
fn om_gov_etcd_compaction_lag_guard(lag_sec:int, max_lag:int, compact_ok:int, quota_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(compact_ok) == 0 || om_is_bool(quota_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || compact_ok == 0 ? 0 :
(lag_sec > max_lag && maint_flag == 0 ? 0 :
(quota_ok == 0 ? 1 :
(lag_sec > max_lag && maint_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_212_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_container_image_cosign_guard(stale_hrs:int, max_stale:int, sig_ok:int, sbom_ok:int, exc_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
stale_hrs < 0 || max_stale < 0 ||
om_is_bool(sig_ok) == 0 || om_is_bool(sbom_ok) == 0 ||
om_is_bool(exc_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || sig_ok == 0 ? 0 :
(stale_hrs > max_stale && exc_flag == 0 ? 0 :
(sbom_ok == 0 ? 1 :
(stale_hrs > max_stale && exc_flag == 1 ? 2 :
(stale_hrs > 0 ? 3 : 4)))));
fn om_gov_iam_key_age_gate(age_days:int, max_days:int, mfa_ok:int, rot_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_days < 0 || max_days < 0 ||
om_is_bool(mfa_ok) == 0 || om_is_bool(rot_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || mfa_ok == 0 ? 0 :
(age_days > max_days && waiver_flag == 0 ? 0 :
(rot_ok == 0 ? 1 :
(age_days > max_days && waiver_flag == 1 ? 2 :
(age_days > 0 ? 3 : 4)))));
fn om_gov_bgp_rpki_rov_guard(invalid_cnt:int, max_invalid:int, roa_ok:int, peer_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
invalid_cnt < 0 || max_invalid < 0 ||
om_is_bool(roa_ok) == 0 || om_is_bool(peer_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || roa_ok == 0 ? 0 :
(invalid_cnt > max_invalid && grace_flag == 0 ? 0 :
(peer_ok == 0 ? 1 :
(invalid_cnt > max_invalid && grace_flag == 1 ? 2 :
(invalid_cnt > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_216_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_envoy_outlier_eject_guard(eject_cnt:int, max_eject:int, health_ok:int, lb_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
eject_cnt < 0 || max_eject < 0 ||
om_is_bool(health_ok) == 0 || om_is_bool(lb_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || health_ok == 0 ? 0 :
(eject_cnt > max_eject && grace_flag == 0 ? 0 :
(lb_ok == 0 ? 1 :
(eject_cnt > max_eject && grace_flag == 1 ? 2 :
(eject_cnt > 0 ? 3 : 4)))));
fn om_gov_ssh_ca_cert_ttl_gate(ttl_mins:int, max_ttl:int, ca_ok:int, revok_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
ttl_mins < 0 || max_ttl < 0 ||
om_is_bool(ca_ok) == 0 || om_is_bool(revok_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || ca_ok == 0 ? 0 :
(ttl_mins > max_ttl && waiver_flag == 0 ? 0 :
(revok_ok == 0 ? 1 :
(ttl_mins > max_ttl && waiver_flag == 1 ? 2 :
(ttl_mins > 0 ? 3 : 4)))));
fn om_gov_kafka_isr_shrink_guard(lag_sec:int, max_lag:int, isr_ok:int, broker_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(isr_ok) == 0 || om_is_bool(broker_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || isr_ok == 0 ? 0 :
(lag_sec > max_lag && maint_flag == 0 ? 0 :
(broker_ok == 0 ? 1 :
(lag_sec > max_lag && maint_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_220_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_dns_ttl_drift_guard(drift_sec:int, max_drift:int, zone_ok:int, dnssec_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
drift_sec < 0 || max_drift < 0 ||
om_is_bool(zone_ok) == 0 || om_is_bool(dnssec_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || zone_ok == 0 ? 0 :
(drift_sec > max_drift && grace_flag == 0 ? 0 :
(dnssec_ok == 0 ? 1 :
(drift_sec > max_drift && grace_flag == 1 ? 2 :
(drift_sec > 0 ? 3 : 4)))));
fn om_gov_vault_unseal_quorum_gate(lag_sec:int, max_lag:int, shares_ok:int, hsm_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(shares_ok) == 0 || om_is_bool(hsm_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || shares_ok == 0 ? 0 :
(lag_sec > max_lag && waiver_flag == 0 ? 0 :
(hsm_ok == 0 ? 1 :
(lag_sec > max_lag && waiver_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_pg_replica_lag_guard(lag_sec:int, max_lag:int, wal_ok:int, slot_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(wal_ok) == 0 || om_is_bool(slot_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || wal_ok == 0 ? 0 :
(lag_sec > max_lag && maint_flag == 0 ? 0 :
(slot_ok == 0 ? 1 :
(lag_sec > max_lag && maint_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_224_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_tls_mtls_pin_guard(age_hrs:int, max_age:int, pin_ok:int, ca_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
age_hrs < 0 || max_age < 0 ||
om_is_bool(pin_ok) == 0 || om_is_bool(ca_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pin_ok == 0 ? 0 :
(age_hrs > max_age && grace_flag == 0 ? 0 :
(ca_ok == 0 ? 1 :
(age_hrs > max_age && grace_flag == 1 ? 2 :
(age_hrs > 0 ? 3 : 4)))));
fn om_gov_prom_scrape_staleness_gate(lag_sec:int, max_lag:int, target_ok:int, rule_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(target_ok) == 0 || om_is_bool(rule_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || target_ok == 0 ? 0 :
(lag_sec > max_lag && waiver_flag == 0 ? 0 :
(rule_ok == 0 ? 1 :
(lag_sec > max_lag && waiver_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_redis_aof_rewrite_guard(lag_sec:int, max_lag:int, aof_ok:int, mem_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(aof_ok) == 0 || om_is_bool(mem_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || aof_ok == 0 ? 0 :
(lag_sec > max_lag && maint_flag == 0 ? 0 :
(mem_ok == 0 ? 1 :
(lag_sec > max_lag && maint_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_228_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_k8s_netpol_drift_guard(drift_cnt:int, max_drift:int, pol_ok:int, cni_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
drift_cnt < 0 || max_drift < 0 ||
om_is_bool(pol_ok) == 0 || om_is_bool(cni_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pol_ok == 0 ? 0 :
(drift_cnt > max_drift && grace_flag == 0 ? 0 :
(cni_ok == 0 ? 1 :
(drift_cnt > max_drift && grace_flag == 1 ? 2 :
(drift_cnt > 0 ? 3 : 4)))));
fn om_gov_oauth_pkce_downgrade_gate(err_cnt:int, max_err:int, pkce_ok:int, state_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
err_cnt < 0 || max_err < 0 ||
om_is_bool(pkce_ok) == 0 || om_is_bool(state_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || pkce_ok == 0 ? 0 :
(err_cnt > max_err && waiver_flag == 0 ? 0 :
(state_ok == 0 ? 1 :
(err_cnt > max_err && waiver_flag == 1 ? 2 :
(err_cnt > 0 ? 3 : 4)))));
fn om_gov_s3_replication_lag_guard(lag_sec:int, max_lag:int, repl_ok:int, kms_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(repl_ok) == 0 || om_is_bool(kms_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || repl_ok == 0 ? 0 :
(lag_sec > max_lag && maint_flag == 0 ? 0 :
(kms_ok == 0 ? 1 :
(lag_sec > max_lag && maint_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_232_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_tls_alpn_downgrade_guard(drop_cnt:int, max_drop:int, alpn_ok:int, h2_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
drop_cnt < 0 || max_drop < 0 ||
om_is_bool(alpn_ok) == 0 || om_is_bool(h2_ok) == 0 ||
om_is_bool(grace_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || alpn_ok == 0 ? 0 :
(drop_cnt > max_drop && grace_flag == 0 ? 0 :
(h2_ok == 0 ? 1 :
(drop_cnt > max_drop && grace_flag == 1 ? 2 :
(drop_cnt > 0 ? 3 : 4)))));
fn om_gov_jwt_alg_confusion_gate(bad_cnt:int, max_bad:int, alg_ok:int, kid_ok:int, waiver_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
bad_cnt < 0 || max_bad < 0 ||
om_is_bool(alg_ok) == 0 || om_is_bool(kid_ok) == 0 ||
om_is_bool(waiver_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || alg_ok == 0 ? 0 :
(bad_cnt > max_bad && waiver_flag == 0 ? 0 :
(kid_ok == 0 ? 1 :
(bad_cnt > max_bad && waiver_flag == 1 ? 2 :
(bad_cnt > 0 ? 3 : 4)))));
fn om_gov_pg_wal_archive_lag_guard(lag_sec:int, max_lag:int, arch_ok:int, disk_ok:int, maint_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
lag_sec < 0 || max_lag < 0 ||
om_is_bool(arch_ok) == 0 || om_is_bool(disk_ok) == 0 ||
om_is_bool(maint_flag) == 0 || om_is_bool(audit_ok) == 0 ? -1 :
(audit_ok == 0 || arch_ok == 0 ? 0 :
(lag_sec > max_lag && maint_flag == 0 ? 0 :
(disk_ok == 0 ? 1 :
(lag_sec > max_lag && maint_flag == 1 ? 2 :
(lag_sec > 0 ? 3 : 4)))));
fn om_gov_governance_milestone_236_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, seal_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
om_is_bool(tiers_ok) == 0 || err_cnt < 0 || max_err < 0 ||
om_is_bool(quorum_ok) == 0 || om_is_bool(seal_ok) == 0 || om_is_bool(canary_mode) == 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(seal_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
fn om_gov_http2_rapid_reset_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,80,35,55,12,40);
fn om_gov_oidc_nonce_replay_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,85,80,50,70,25,45,10,35);
fn om_gov_clickhouse_part_merge_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,90,65,80,35,50,8,60);
fn om_gov_governance_milestone_240_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_quic_amp_limit_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,52,11,38);
fn om_gov_kms_envelope_ttl_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,55,72,28,46,9,36);
fn om_gov_rocksdb_write_stall_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,48,10,55);
fn om_gov_governance_milestone_244_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_downgrade_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,86,60,76,30,50,10,36);
fn om_gov_jwt_jti_replay_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,86,80,52,70,26,44,9,34);
fn om_gov_clickhouse_zk_lag_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,90,65,82,35,52,11,58);
fn om_gov_governance_milestone_248_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_grpc_keepalive_storm_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,52,10,38);
fn om_gov_spiffe_svid_skew_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_scylladb_tombstone_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_252_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_bgp_rpki_aspa_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,89,63,79,33,53,10,39);
fn om_gov_oauth_dpop_replay_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,89,83,55,73,29,47,9,37);
fn om_gov_cockroachdb_intent_lag_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_256_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_dnssec_nsec3_iter_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,51,10,37);
fn om_gov_saml_assertion_skew_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_tidb_region_split_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,36,52,11,58);
fn om_gov_governance_milestone_260_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_http3_qpack_table_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,52,10,38);
fn om_gov_webauthn_uv_flag_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_cassandra_hint_backlog_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_264_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_wireguard_rekey_age_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,51,10,37);
fn om_gov_kerberos_pac_sig_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_vitess_vttablet_lag_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,36,52,11,58);
fn om_gov_governance_milestone_268_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_quic_retry_token_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_macaroon_caveat_depth_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_foundationdb_tlog_lag_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_272_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_dtls_cookie_replay_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,89,63,79,33,51,10,39);
fn om_gov_paseto_footer_kid_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,89,83,55,73,29,47,9,37);
fn om_gov_yugabyte_tablet_lag_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_276_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_scep_csr_nonce_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_oidc_acr_downgrade_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_spanner_split_queue_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_280_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_keyshare_group_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,89,63,79,33,51,10,39);
fn om_gov_jwt_crit_header_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,89,83,55,73,29,47,9,37);
fn om_gov_etcd_mvcc_compact_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_284_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_session_ticket_skew_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_hsts_preload_maxage_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_clickhouse_mergetree_part_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_288_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_early_data_replay_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,49,10,37);
fn om_gov_coop_coep_isolation_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_kafka_unclean_leader_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_292_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_staple_ttl_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_csp_trusted_types_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_cockroach_intent_age_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_296_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_cipher_preference_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,49,10,37);
fn om_gov_permissions_policy_header_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_scylladb_tombstone_warn_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_300_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_session_resumption_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_corp_header_policy_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_tidb_pd_schedule_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_304_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_alpn_strict_v75_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,49,10,37);
fn om_gov_referrer_policy_v75_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_neo4j_tx_heap_v75_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_308_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_stapling_v76_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_coep_corp_isolation_v76_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_clickhouse_merge_mem_v76_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_312_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_sct_verify_v77_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,49,10,37);
fn om_gov_cross_origin_opener_v77_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_duckdb_spill_limit_v77_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_316_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_cert_pinning_v78_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_sec_fetch_policy_v78_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_polars_chunk_budget_v78_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_320_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_early_data_v79_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,49,10,37);
fn om_gov_dns_caa_enforce_v79_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_arrow_ipc_cap_v79_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_324_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_key_update_v80_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_dnssec_strict_v80_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_parquet_rowgroup_v80_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_328_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_grease_strict_v81_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,87,61,77,31,49,10,37);
fn om_gov_rpki_rov_enforce_v81_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,87,81,53,71,27,45,9,35);
fn om_gov_iceberg_manifest_v81_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,50,11,56);
fn om_gov_governance_milestone_332_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_config_v82_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,88,62,78,32,50,10,38);
fn om_gov_bgp_path_sec_v82_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,88,82,54,72,28,46,9,36);
fn om_gov_delta_vacuum_cap_v82_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,51,11,57);
fn om_gov_governance_milestone_336_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_pqc_hybrid_v83_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,89,63,79,33,51,11,39);
fn om_gov_bgp_aspa_verify_v83_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,89,83,55,73,29,47,10,37);
fn om_gov_hudi_cleaner_cap_v83_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,36,52,12,58);
fn om_gov_governance_milestone_340_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_mtls_pin_v84_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,90,64,80,34,52,11,40);
fn om_gov_bgp_rpki_ttl_v84_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,84,56,74,30,48,10,38);
fn om_gov_paimon_comp_cap_v84_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,67,83,37,53,12,59);
fn om_gov_governance_milestone_344_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_must_v85_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_route_leak_v85_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_lance_comp_cap_v85_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_348_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ct_scts_v86_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_graceful_v86_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_vortex_comp_cap_v86_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_352_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_alps_strict_v87_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_flowspec_v87_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_parquet_zstd_cap_v87_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_356_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_resump_psk_v88_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_bmp_strict_v88_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_arrow_flight_cap_v88_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_360_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_strict_v89_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_origin_strict_v89_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_iceberg_rest_cap_v89_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_364_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_pqc_mlkem_v90_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_rpki_v90_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_delta_cdf_cap_v90_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_368_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_spiffe_svid_v91_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_flowspec_v91_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_duckdb_parquet_v91_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_372_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_mtls_crl_v92_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_rtc_strict_v92_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_clickhouse_cap_v92_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_376_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_staple_v93_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_evpn_strict_v93_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_trino_spill_cap_v93_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_380_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_dane_tlsa_v94_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_ls_strict_v94_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_spark_shuffle_cap_v94_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_384_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_config_v95_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_srv6_strict_v95_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_flink_ckpt_cap_v95_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_388_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_mtls_pin_v96_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_rtc_full_v96_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_kafka_tier_cap_v96_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_392_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ticket_rot_v97_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_evpn_strict_v97_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_pulsar_backlog_cap_v97_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_396_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_pqc_hybrid_v98_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_rpki_rov_v98_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_iceberg_comp_cap_v98_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_400_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_spiffe_fed_v100_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_flowspec_v2_v100_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_clickhouse_tier_v100_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_404_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ct_log_v101_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,35,53,11,41);
fn om_gov_bgp_aspa_v2_v101_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,91,85,57,75,31,49,10,39);
fn om_gov_trino_spill_v2_v101_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,68,84,38,54,12,60);
fn om_gov_governance_milestone_408_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_mtls_staple_v102_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,36,54,11,42);
fn om_gov_bgp_rpki_aspa_v102_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,92,86,58,76,32,50,10,40);
fn om_gov_iceberg_puffin_v102_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,89,64,80,34,52,12,58);
fn om_gov_governance_milestone_412_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_strict_v103_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,90,64,80,34,52,11,41);
fn om_gov_bgp_rpki_rov_v2_v103_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,87,59,77,33,51,10,41);
fn om_gov_delta_liquid_v103_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,91,66,82,36,54,12,59);
fn om_gov_governance_milestone_416_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_pqc_v104_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,67,83,37,55,11,43);
fn om_gov_bgp_rtc_v2_v104_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,88,60,78,34,52,10,42);
fn om_gov_clickhouse_s3_v104_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,90,65,81,35,53,12,57);
fn om_gov_governance_milestone_420_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_alpn_strict_v105_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,91,66,82,36,54,11,42);
fn om_gov_bgp_flowspec_v3_v105_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,87,59,77,33,51,10,41);
fn om_gov_duckdb_spill_v2_v105_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,90,65,81,35,53,12,58);
fn om_gov_governance_milestone_424_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_session_res_v106_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,67,83,37,55,11,43);
fn om_gov_bgp_srv6_v2_v106_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,88,60,78,34,52,10,42);
fn om_gov_kafka_kraft_v106_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,91,66,82,36,54,12,59);
fn om_gov_governance_milestone_428_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_pqc_kdf_v107_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,91,66,82,36,54,11,42);
fn om_gov_bgp_ls_v2_v107_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,93,87,59,77,33,51,10,41);
fn om_gov_pulsar_tier_v107_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,95,90,65,81,35,53,12,58);
fn om_gov_governance_milestone_432_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_outer_v108_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,67,83,37,55,11,43);
fn om_gov_bgp_rtc_full_v2_v108_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,94,88,60,78,34,52,10,42);
fn om_gov_flink_ckpt_v2_v108_guard(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,96,91,66,82,36,54,12,59);
fn om_gov_governance_milestone_436_gate(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_quic_0rtt_replay_v109_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,93,68,84,38,56,12,44);
fn om_gov_bgp_flowspec_v2_v109_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,95,89,61,79,35,53,11,43);
fn om_gov_kafka_tier_storage_v109_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,67,83,37,55,13,60);
fn om_gov_governance_milestone_440_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_postq_kem_v110_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,94,69,85,39,57,13,45);
fn om_gov_bgp_ls_igp_v2_v110_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,96,90,62,80,36,54,12,44);
fn om_gov_pg_wal_archive_v2_v110_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,93,68,84,38,56,14,61);
fn om_gov_governance_milestone_444_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_key_share_v111_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,14,46);
fn om_gov_bgp_evpn_mh_v111_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,63,81,37,55,13,45);
fn om_gov_ch_keeper_lag_v111_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,15,62);
fn om_gov_governance_milestone_448_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_staple_v112_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,14,46);
fn om_gov_bgp_graceful_sh_v112_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,63,81,37,55,13,45);
fn om_gov_etcd_defrag_skew_v112_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,15,62);
fn om_gov_governance_milestone_452_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ech_inner_v113_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,14,46);
fn om_gov_bgp_bmp_v2_v113_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,63,81,37,55,13,45);
fn om_gov_redis_aof_rewrite_v113_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,15,62);
fn om_gov_governance_milestone_456_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_quic_0rtt_replay_v114_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,93,68,84,38,56,14,48);
fn om_gov_dnssec_nsec3_iter_v114_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,96,90,62,80,36,54,13,44);
fn om_gov_pg_wal_archive_lag_v114_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,71,86,40,58,15,60);
fn om_gov_governance_milestone_460_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_http2_rst_flood_v115_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,66,82,37,55,13,46);
fn om_gov_tls_alpn_downgrade_v115_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,38,56,14,48);
fn om_gov_clickhouse_parts_lag_v115_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,62);
fn om_gov_governance_milestone_464_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_grpc_max_streams_v116_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,93,67,83,38,55,14,47);
fn om_gov_oauth_pkce_s256_v116_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,96,91,64,81,36,54,13,45);
fn om_gov_kafka_rebalance_v116_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,61);
fn om_gov_governance_milestone_468_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_tls_ocsp_staple_v117_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,38,56,14,48);
fn om_gov_jwt_jwk_rotate_v117_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,65,81,37,55,13,46);
fn om_gov_nats_jetstream_lag_v117_guard(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,71,86,40,58,15,62);
fn om_gov_governance_milestone_472_gate(a0:int,a1:int,a2:int,a3:int,a4:int,a5:int)->int=om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35);
fn om_gov_dispatch_v6(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 1 ? om_gov_role_auth(a0, a1, a2, a3, a4, a5) :
(dom_eff == 2 ? om_gov_host_placement(a0, a1, a2, a3, a4, a5) :
(dom_eff == 3 ? om_gov_request_limits(a0, a1, a2, a3, a4, a5) :
(dom_eff == 4 ? om_gov_outreach_limits(a0, a1, a2, a3, a4, a5) :
(dom_eff == 5 ? om_gov_escalation_routing(a0, a1, a2, a3, a4, a5) :
(dom_eff == 6 ? om_gov_cross_role_handoff(a0, a1, a2, a3, a4, a5) :
(dom_eff == 7 ? om_gov_task_transition(a0, a1, a2, a3, a4, a5) :
(dom_eff == 8 ? om_gov_approval_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 9 ? om_gov_sla_budget(a0, a1, a2, a3, a4, a5) :
(dom_eff == 10 ? om_gov_maintenance_window(a0, a1, a2, a3, a4, a5) :
(dom_eff == 11 ? om_gov_error_policy(a0, a1, a2, a3, a4, a5) :
(dom_eff == 12 ? om_gov_circuit_breaker(a0, a1, a2, a3, a4, a5) :
(dom_eff == 13 ? om_gov_security_boundary(a0, a1, a2, a3, a4, a5) :
(dom_eff == 14 ? om_gov_release_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 15 ? om_gov_role_budget_window(a0, a1, a2, a3, a4, a5) :
(dom_eff == 16 ? om_gov_resource_quota(a0, a1, a2, a3, a4, a5) :
(dom_eff == 17 ? om_gov_lock_arbitration(a0, a1, a2, a3, a4, a5) :
(dom_eff == 18 ? om_gov_cross_domain_conflict(a0, a1, a2, a3, a4, a5) :
(dom_eff == 19 ? om_gov_queue_priority(a0, a1, a2, a3, a4, a5) :
(dom_eff == 20 ? om_gov_dispatch_admission(a0, a1, a2, a3, a4, a5) :
(dom_eff == 21 ? om_gov_quota_fallback(a0, a1, a2, a3, a4, a5) :
(dom_eff == 22 ? om_gov_worker_circuit_breaker(a0, a1, a2, a3, a4, a5) :
(dom_eff == 23 ? om_gov_safe_rollback(a0, a1, a2, a3, a4, a5) :
(dom_eff == 24 ? om_gov_critical_priority_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 25 ? om_gov_adaptive_sla_extend(a0, a1, a2, a3, a4, a5) :
(dom_eff == 26 ? om_gov_release_window_freeze(a0, a1, a2, a3, a4, a5) :
(dom_eff == 27 ? om_gov_worker_pool_balance(a0, a1, a2, a3, a4, a5) :
(dom_eff == 28 ? om_gov_p0_p1_preemption(a0, a1, a2, a3, a4, a5) :
(dom_eff == 29 ? om_gov_tenant_isolation_quota(a0, a1, a2, a3, a4, a5) :
(dom_eff == 30 ? om_gov_burst_rate_shed(a0, a1, a2, a3, a4, a5) :
(dom_eff == 31 ? om_gov_incident_escalation(a0, a1, a2, a3, a4, a5) :
(dom_eff == 32 ? om_gov_dlq_recovery(a0, a1, a2, a3, a4, a5) : -1)))))))))))))))))))))))))))))));
fn om_gov_dispatch_v7(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 33 ? om_gov_pool_autoscale(a0, a1, a2, a3, a4, a5) :
(dom_eff == 34 ? om_gov_canary_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 35 ? om_gov_backup_rpo(a0, a1, a2, a3, a4, a5) :
(dom_eff == 36 ? om_gov_storage_retention(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v6(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v8(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 37 ? om_gov_secret_ttl_rotate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 38 ? om_gov_slo_burn_rate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 39 ? om_gov_ext_dep_breaker(a0, a1, a2, a3, a4, a5) :
(dom_eff == 40 ? om_gov_config_drift_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v7(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v9(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 41 ? om_gov_maint_freeze(a0, a1, a2, a3, a4, a5) :
(dom_eff == 42 ? om_gov_queue_backpressure(a0, a1, a2, a3, a4, a5) :
(dom_eff == 43 ? om_gov_artifact_provenance(a0, a1, a2, a3, a4, a5) :
(dom_eff == 44 ? om_gov_auto_rollback_trigger(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v8(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v10(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 45 ? om_gov_op_fin_limit(a0, a1, a2, a3, a4, a5) :
(dom_eff == 46 ? om_gov_retry_storm_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 47 ? om_gov_rbac_scope(a0, a1, a2, a3, a4, a5) :
(dom_eff == 48 ? om_gov_sla_window_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v9(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v11(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 49 ? om_gov_idemp_dedup(a0, a1, a2, a3, a4, a5) :
(dom_eff == 50 ? om_gov_saga_compensate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 51 ? om_gov_quorum_confirm(a0, a1, a2, a3, a4, a5) :
(dom_eff == 52 ? om_gov_adaptive_timeout(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v10(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v12(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 53 ? om_gov_cache_tier_policy(a0, a1, a2, a3, a4, a5) :
(dom_eff == 54 ? om_gov_priority_evict(a0, a1, a2, a3, a4, a5) :
(dom_eff == 55 ? om_gov_clock_skew_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 56 ? om_gov_artifact_checkpoint_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v11(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v13(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 57 ? om_gov_notify_channel_quota(a0, a1, a2, a3, a4, a5) :
(dom_eff == 58 ? om_gov_event_fingerprint_dedup(a0, a1, a2, a3, a4, a5) :
(dom_eff == 59 ? om_gov_queue_graceful_degrade(a0, a1, a2, a3, a4, a5) :
(dom_eff == 60 ? om_gov_backup_window_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v12(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v14(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 61 ? om_gov_task_recursion_limit(a0, a1, a2, a3, a4, a5) :
(dom_eff == 62 ? om_gov_safe_export_mask(a0, a1, a2, a3, a4, a5) :
(dom_eff == 63 ? om_gov_role_quorum_rotate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 64 ? om_gov_log_integrity_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v13(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v15(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 65 ? om_gov_nested_tx_rollback(a0, a1, a2, a3, a4, a5) :
(dom_eff == 66 ? om_gov_maint_freeze_v2(a0, a1, a2, a3, a4, a5) :
(dom_eff == 67 ? om_gov_access_policy_sig(a0, a1, a2, a3, a4, a5) :
(dom_eff == 68 ? om_gov_response_sla_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v14(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v16(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 69 ? om_gov_worker_parallel_quota(a0, a1, a2, a3, a4, a5) :
(dom_eff == 70 ? om_gov_task_dep_cycle_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 71 ? om_gov_artifact_ttl_policy(a0, a1, a2, a3, a4, a5) :
(dom_eff == 72 ? om_gov_decision_trace_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v15(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v17(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 73 ? om_gov_cascade_retry_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 74 ? om_gov_api_budget_window(a0, a1, a2, a3, a4, a5) :
(dom_eff == 75 ? om_gov_state_snapshot_audit(a0, a1, a2, a3, a4, a5) :
(dom_eff == 76 ? om_gov_queue_prio_sla_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v16(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v18(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 77 ? om_gov_policy_drift_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 78 ? om_gov_webhook_rate_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 79 ? om_gov_worker_quorum_drain(a0, a1, a2, a3, a4, a5) :
(dom_eff == 80 ? om_gov_signing_key_freshness_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v17(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v19(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 81 ? om_gov_tenant_quota_burst(a0, a1, a2, a3, a4, a5) :
(dom_eff == 82 ? om_gov_artifact_compaction_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 83 ? om_gov_incident_escalation_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 84 ? om_gov_config_rollback_audit(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v18(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v20(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 85 ? om_gov_secret_lease_ttl(a0, a1, a2, a3, a4, a5) :
(dom_eff == 86 ? om_gov_canary_traffic_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 87 ? om_gov_queue_dlq_replay_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 88 ? om_gov_audit_chain_seal_check(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v19(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v21(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 89 ? om_gov_node_drain_cordoning(a0, a1, a2, a3, a4, a5) :
(dom_eff == 90 ? om_gov_feature_flag_killswitch(a0, a1, a2, a3, a4, a5) :
(dom_eff == 91 ? om_gov_backup_restore_drill(a0, a1, a2, a3, a4, a5) :
(dom_eff == 92 ? om_gov_rate_burst_fairness(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v20(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v22(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 93 ? om_gov_schema_migration_lock(a0, a1, a2, a3, a4, a5) :
(dom_eff == 94 ? om_gov_cert_rotation_quorum(a0, a1, a2, a3, a4, a5) :
(dom_eff == 95 ? om_gov_egress_firewall_audit(a0, a1, a2, a3, a4, a5) :
(dom_eff == 96 ? om_gov_worker_memory_pressure(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v21(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v23(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 97 ? om_gov_replica_split_brain_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 98 ? om_gov_sla_error_budget_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 99 ? om_gov_cold_archive_retention(a0, a1, a2, a3, a4, a5) :
(dom_eff == 100 ? om_gov_release_cutover_century_gate(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v22(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v24(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 101 ? om_gov_multi_region_failover(a0, a1, a2, a3, a4, a5) :
(dom_eff == 102 ? om_gov_secret_escrow_quorum(a0, a1, a2, a3, a4, a5) :
(dom_eff == 103 ? om_gov_telemetry_cardinality_cap(a0, a1, a2, a3, a4, a5) :
(dom_eff == 104 ? om_gov_compliance_evidence_seal(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v23(dom_eff, a0, a1, a2, a3, a4, a5))));
fn om_gov_dispatch_v25_30(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 105 ? om_gov_audit_ledger_anchor(a0, a1, a2, a3, a4, a5) :
(dom_eff == 106 ? om_gov_tenant_sandbox_escape_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 107 ? om_gov_webhook_replay_dedup(a0, a1, a2, a3, a4, a5) :
(dom_eff == 108 ? om_gov_db_schema_canary_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 109 ? om_gov_dns_failover_ttl_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 110 ? om_gov_api_tenant_quota_seal(a0, a1, a2, a3, a4, a5) :
(dom_eff == 111 ? om_gov_tls_cipher_downgrade_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 112 ? om_gov_queue_partition_rebalance_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 113 ? om_gov_kms_key_rotation_window(a0, a1, a2, a3, a4, a5) :
(dom_eff == 114 ? om_gov_audit_stream_backpressure(a0, a1, a2, a3, a4, a5) :
(dom_eff == 115 ? om_gov_iam_session_revocation_sync(a0, a1, a2, a3, a4, a5) :
(dom_eff == 116 ? om_gov_cache_poison_integrity_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 117 ? om_gov_service_mesh_mtls_strict(a0, a1, a2, a3, a4, a5) :
(dom_eff == 118 ? om_gov_config_drift_reconcile_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 119 ? om_gov_billing_meter_watermark_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 120 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 121 ? om_gov_artifact_sbom_attest_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 122 ? om_gov_egress_dlp_token_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 123 ? om_gov_chaos_fault_budget_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 124 ? om_gov_finops_anomaly_cap_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 125 ? om_gov_waf_bot_challenge_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 126 ? om_gov_dr_runbook_freshness_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 127 ? om_gov_event_bus_schema_compat_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 128 ? om_gov_governance_milestone_128_gate(a0, a1, a2, a3, a4, a5) :
om_gov_dispatch_v24(dom_eff, a0, a1, a2, a3, a4, a5))))))))))))))))))))))));
fn om_gov_dispatch_v31_62(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
dom_eff == 129 ? om_gov_slo_burn_rate_alert_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 130 ? om_gov_cold_start_warmup_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 131 ? om_gov_rbac_abac_conflict_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 132 ? om_gov_cross_cluster_sync_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 133 ? om_gov_canary_rollback_score_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 134 ? om_gov_egress_cost_spike_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 135 ? om_gov_build_provenance_slsa_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 136 ? om_gov_runtime_heap_limit_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 137 ? om_gov_dnssec_expiry_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 138 ? om_gov_queue_lag_autoscale_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 139 ? om_gov_log_retention_worm_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 140 ? om_gov_governance_milestone_140_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 141 ? om_gov_ingress_rate_burst_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 142 ? om_gov_secret_drift_rotation_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 143 ? om_gov_db_conn_pool_saturation_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 144 ? om_gov_telemetry_sampling_budget_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 145 ? om_gov_edge_cache_invalidation_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 146 ? om_gov_replica_read_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 147 ? om_gov_audit_export_encryption_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 148 ? om_gov_governance_milestone_148_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 149 ? om_gov_webhook_sig_skew_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 150 ? om_gov_api_deprecated_version_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 151 ? om_gov_gpu_spot_eviction_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 152 ? om_gov_governance_milestone_152_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 153 ? om_gov_tls_ocsp_staple_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 154 ? om_gov_ingress_waf_rule_sync_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 155 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 156 ? om_gov_governance_milestone_156_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 157 ? om_gov_cdn_origin_shield_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 158 ? om_gov_cert_pin_rotation_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 159 ? om_gov_log_integrity_merkle_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 160 ? om_gov_governance_milestone_160_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 161 ? om_gov_rate_limit_adaptive_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 162 ? om_gov_oidc_jwks_rotation_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 163 ? om_gov_object_worm_lock_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 164 ? om_gov_governance_milestone_164_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 165 ? om_gov_egress_mtls_pin_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 166 ? om_gov_tenant_cpu_throttle_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 167 ? om_gov_siem_pipeline_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 168 ? om_gov_governance_milestone_168_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 169 ? om_gov_bgp_anycast_flap_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 170 ? om_gov_scim_sync_drift_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 171 ? om_gov_hsm_slot_health_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 172 ? om_gov_governance_milestone_172_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 173 ? om_gov_zero_trust_session_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 174 ? om_gov_secrets_lease_ttl_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 175 ? om_gov_dr_region_failover_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 176 ? om_gov_governance_milestone_176_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 177 ? om_gov_spiffe_svid_expiry_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 178 ? om_gov_mesh_retry_budget_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 179 ? om_gov_kms_dek_rotation_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 180 ? om_gov_governance_milestone_180_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 181 ? om_gov_sbom_signature_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 182 ? om_gov_dnssec_ds_rollover_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 183 ? om_gov_otel_drop_rate_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 184 ? om_gov_governance_milestone_184_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 185 ? om_gov_pod_seccomp_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 186 ? om_gov_api_rate_burst_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 187 ? om_gov_snapshot_chain_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 188 ? om_gov_governance_milestone_188_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 189 ? om_gov_tls_cipher_floor_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 190 ? om_gov_rbac_wildcard_role_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 191 ? om_gov_wal_fsync_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 192 ? om_gov_governance_milestone_192_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 193 ? om_gov_ci_provenance_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 194 ? om_gov_sso_saml_skew_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 195 ? om_gov_egress_nat_pool_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 196 ? om_gov_governance_milestone_196_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 197 ? om_gov_k8s_pdb_breach_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 198 ? om_gov_dns_anycast_jitter_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 199 ? om_gov_finops_burst_cap_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 200 ? om_gov_governance_milestone_200_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 201 ? om_gov_mtls_crl_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 202 ? om_gov_api_schema_break_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 203 ? om_gov_object_bitrot_scrub_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 204 ? om_gov_governance_milestone_204_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 205 ? om_gov_mesh_egress_quota_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 206 ? om_gov_token_replay_skew_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 207 ? om_gov_dr_snapshot_age_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 208 ? om_gov_governance_milestone_208_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 209 ? om_gov_tls_session_ticket_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 210 ? om_gov_ci_cache_poison_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 211 ? om_gov_etcd_compaction_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 212 ? om_gov_governance_milestone_212_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 213 ? om_gov_container_image_cosign_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 214 ? om_gov_iam_key_age_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 215 ? om_gov_bgp_rpki_rov_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 216 ? om_gov_governance_milestone_216_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 217 ? om_gov_envoy_outlier_eject_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 218 ? om_gov_ssh_ca_cert_ttl_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 219 ? om_gov_kafka_isr_shrink_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 220 ? om_gov_governance_milestone_220_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 221 ? om_gov_dns_ttl_drift_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 222 ? om_gov_vault_unseal_quorum_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 223 ? om_gov_pg_replica_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 224 ? om_gov_governance_milestone_224_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 225 ? om_gov_tls_mtls_pin_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 226 ? om_gov_prom_scrape_staleness_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 227 ? om_gov_redis_aof_rewrite_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 228 ? om_gov_governance_milestone_228_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 229 ? om_gov_k8s_netpol_drift_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 230 ? om_gov_oauth_pkce_downgrade_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 231 ? om_gov_s3_replication_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 232 ? om_gov_governance_milestone_232_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 233 ? om_gov_tls_alpn_downgrade_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 234 ? om_gov_jwt_alg_confusion_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 235 ? om_gov_pg_wal_archive_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 236 ? om_gov_governance_milestone_236_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 237 ? om_gov_http2_rapid_reset_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 238 ? om_gov_oidc_nonce_replay_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 239 ? om_gov_clickhouse_part_merge_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 240 ? om_gov_governance_milestone_240_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 241 ? om_gov_quic_amp_limit_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 242 ? om_gov_kms_envelope_ttl_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 243 ? om_gov_rocksdb_write_stall_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 244 ? om_gov_governance_milestone_244_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 245 ? om_gov_tls_ech_downgrade_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 246 ? om_gov_jwt_jti_replay_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 247 ? om_gov_clickhouse_zk_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 248 ? om_gov_governance_milestone_248_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 249 ? om_gov_grpc_keepalive_storm_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 250 ? om_gov_spiffe_svid_skew_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 251 ? om_gov_scylladb_tombstone_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 252 ? om_gov_governance_milestone_252_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 253 ? om_gov_bgp_rpki_aspa_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 254 ? om_gov_oauth_dpop_replay_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 255 ? om_gov_cockroachdb_intent_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 256 ? om_gov_governance_milestone_256_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 257 ? om_gov_dnssec_nsec3_iter_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 258 ? om_gov_saml_assertion_skew_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 259 ? om_gov_tidb_region_split_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 260 ? om_gov_governance_milestone_260_gate(a0, a1, a2, a3, a4, a5) : om_gov_dispatch_v25_30(dom_eff, a0, a1, a2, a3, a4, a5))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn om_gov_dispatch_v31_108(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
(dom_eff <= 260 ? om_gov_dispatch_v31_62(dom_eff, a0, a1, a2, a3, a4, a5) :
(dom_eff == 261 ? om_gov_http3_qpack_table_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 262 ? om_gov_webauthn_uv_flag_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 263 ? om_gov_cassandra_hint_backlog_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 264 ? om_gov_governance_milestone_264_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 265 ? om_gov_wireguard_rekey_age_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 266 ? om_gov_kerberos_pac_sig_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 267 ? om_gov_vitess_vttablet_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 268 ? om_gov_governance_milestone_268_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 269 ? om_gov_quic_retry_token_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 270 ? om_gov_macaroon_caveat_depth_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 271 ? om_gov_foundationdb_tlog_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 272 ? om_gov_governance_milestone_272_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 273 ? om_gov_dtls_cookie_replay_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 274 ? om_gov_paseto_footer_kid_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 275 ? om_gov_yugabyte_tablet_lag_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 276 ? om_gov_governance_milestone_276_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 277 ? om_gov_scep_csr_nonce_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 278 ? om_gov_oidc_acr_downgrade_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 279 ? om_gov_spanner_split_queue_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 280 ? om_gov_governance_milestone_280_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 281 ? om_gov_tls_keyshare_group_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 282 ? om_gov_jwt_crit_header_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 283 ? om_gov_etcd_mvcc_compact_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 284 ? om_gov_governance_milestone_284_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 285 ? om_gov_tls_session_ticket_skew_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 286 ? om_gov_hsts_preload_maxage_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 287 ? om_gov_clickhouse_mergetree_part_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 288 ? om_gov_governance_milestone_288_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 289 ? om_gov_tls_early_data_replay_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 290 ? om_gov_coop_coep_isolation_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 291 ? om_gov_kafka_unclean_leader_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 292 ? om_gov_governance_milestone_292_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 293 ? om_gov_tls_ocsp_staple_ttl_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 294 ? om_gov_csp_trusted_types_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 295 ? om_gov_cockroach_intent_age_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 296 ? om_gov_governance_milestone_296_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 297 ? om_gov_tls_cipher_preference_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 298 ? om_gov_permissions_policy_header_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 299 ? om_gov_scylladb_tombstone_warn_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 300 ? om_gov_governance_milestone_300_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 301 ? om_gov_tls_session_resumption_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 302 ? om_gov_corp_header_policy_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 303 ? om_gov_tidb_pd_schedule_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 304 ? om_gov_governance_milestone_304_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 305 ? om_gov_tls_alpn_strict_v75_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 306 ? om_gov_referrer_policy_v75_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 307 ? om_gov_neo4j_tx_heap_v75_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 308 ? om_gov_governance_milestone_308_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 309 ? om_gov_tls_ocsp_stapling_v76_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 310 ? om_gov_coep_corp_isolation_v76_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 311 ? om_gov_clickhouse_merge_mem_v76_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 312 ? om_gov_governance_milestone_312_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 313 ? om_gov_tls_sct_verify_v77_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 314 ? om_gov_cross_origin_opener_v77_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 315 ? om_gov_duckdb_spill_limit_v77_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 316 ? om_gov_governance_milestone_316_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 317 ? om_gov_tls_cert_pinning_v78_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 318 ? om_gov_sec_fetch_policy_v78_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 319 ? om_gov_polars_chunk_budget_v78_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 320 ? om_gov_governance_milestone_320_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 321 ? om_gov_tls_early_data_v79_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 322 ? om_gov_dns_caa_enforce_v79_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 323 ? om_gov_arrow_ipc_cap_v79_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 324 ? om_gov_governance_milestone_324_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 325 ? om_gov_tls_key_update_v80_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 326 ? om_gov_dnssec_strict_v80_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 327 ? om_gov_parquet_rowgroup_v80_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 328 ? om_gov_governance_milestone_328_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 329 ? om_gov_tls_grease_strict_v81_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 330 ? om_gov_rpki_rov_enforce_v81_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 331 ? om_gov_iceberg_manifest_v81_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 332 ? om_gov_governance_milestone_332_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 333 ? om_gov_tls_ech_config_v82_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 334 ? om_gov_bgp_path_sec_v82_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 335 ? om_gov_delta_vacuum_cap_v82_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 336 ? om_gov_governance_milestone_336_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 337 ? om_gov_tls_pqc_hybrid_v83_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 338 ? om_gov_bgp_aspa_verify_v83_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 339 ? om_gov_hudi_cleaner_cap_v83_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 340 ? om_gov_governance_milestone_340_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 341 ? om_gov_tls_mtls_pin_v84_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 342 ? om_gov_bgp_rpki_ttl_v84_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 343 ? om_gov_paimon_comp_cap_v84_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 344 ? om_gov_governance_milestone_344_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 345 ? om_gov_tls_ocsp_must_v85_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 346 ? om_gov_bgp_route_leak_v85_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 347 ? om_gov_lance_comp_cap_v85_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 348 ? om_gov_governance_milestone_348_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 349 ? om_gov_tls_ct_scts_v86_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 350 ? om_gov_bgp_graceful_v86_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 351 ? om_gov_vortex_comp_cap_v86_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 352 ? om_gov_governance_milestone_352_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 353 ? om_gov_tls_alps_strict_v87_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 354 ? om_gov_bgp_flowspec_v87_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 355 ? om_gov_parquet_zstd_cap_v87_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 356 ? om_gov_governance_milestone_356_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 357 ? om_gov_tls_resump_psk_v88_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 358 ? om_gov_bgp_bmp_strict_v88_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 359 ? om_gov_arrow_flight_cap_v88_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 360 ? om_gov_governance_milestone_360_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 361 ? om_gov_tls_ech_strict_v89_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 362 ? om_gov_bgp_origin_strict_v89_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 363 ? om_gov_iceberg_rest_cap_v89_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 364 ? om_gov_governance_milestone_364_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 365 ? om_gov_tls_pqc_mlkem_v90_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 366 ? om_gov_bgp_rpki_v90_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 367 ? om_gov_delta_cdf_cap_v90_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 368 ? om_gov_governance_milestone_368_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 369 ? om_gov_tls_spiffe_svid_v91_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 370 ? om_gov_bgp_flowspec_v91_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 371 ? om_gov_duckdb_parquet_v91_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 372 ? om_gov_governance_milestone_372_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 373 ? om_gov_tls_mtls_crl_v92_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 374 ? om_gov_bgp_rtc_strict_v92_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 375 ? om_gov_clickhouse_cap_v92_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 376 ? om_gov_governance_milestone_376_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 377 ? om_gov_tls_ocsp_staple_v93_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 378 ? om_gov_bgp_evpn_strict_v93_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 379 ? om_gov_trino_spill_cap_v93_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 380 ? om_gov_governance_milestone_380_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 381 ? om_gov_tls_dane_tlsa_v94_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 382 ? om_gov_bgp_ls_strict_v94_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 383 ? om_gov_spark_shuffle_cap_v94_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 384 ? om_gov_governance_milestone_384_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 385 ? om_gov_tls_ech_config_v95_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 386 ? om_gov_bgp_srv6_strict_v95_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 387 ? om_gov_flink_ckpt_cap_v95_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 388 ? om_gov_governance_milestone_388_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 389 ? om_gov_tls_mtls_pin_v96_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 390 ? om_gov_bgp_rtc_full_v96_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 391 ? om_gov_kafka_tier_cap_v96_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 392 ? om_gov_governance_milestone_392_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 393 ? om_gov_tls_ticket_rot_v97_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 394 ? om_gov_bgp_evpn_strict_v97_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 395 ? om_gov_pulsar_backlog_cap_v97_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 396 ? om_gov_governance_milestone_396_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 397 ? om_gov_tls_pqc_hybrid_v98_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 398 ? om_gov_bgp_rpki_rov_v98_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 399 ? om_gov_iceberg_comp_cap_v98_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 400 ? om_gov_governance_milestone_400_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 401 ? om_gov_tls_spiffe_fed_v100_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 402 ? om_gov_bgp_flowspec_v2_v100_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 403 ? om_gov_clickhouse_tier_v100_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 404 ? om_gov_governance_milestone_404_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 405 ? om_gov_tls_ct_log_v101_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 406 ? om_gov_bgp_aspa_v2_v101_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 407 ? om_gov_trino_spill_v2_v101_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 408 ? om_gov_governance_milestone_408_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 409 ? om_gov_tls_mtls_staple_v102_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 410 ? om_gov_bgp_rpki_aspa_v102_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 411 ? om_gov_iceberg_puffin_v102_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 412 ? om_gov_governance_milestone_412_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 413 ? om_gov_tls_ocsp_strict_v103_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 414 ? om_gov_bgp_rpki_rov_v2_v103_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 415 ? om_gov_delta_liquid_v103_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 416 ? om_gov_governance_milestone_416_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 417 ? om_gov_tls_ech_pqc_v104_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 418 ? om_gov_bgp_rtc_v2_v104_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 419 ? om_gov_clickhouse_s3_v104_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 420 ? om_gov_governance_milestone_420_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 421 ? om_gov_tls_alpn_strict_v105_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 422 ? om_gov_bgp_flowspec_v3_v105_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 423 ? om_gov_duckdb_spill_v2_v105_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 424 ? om_gov_governance_milestone_424_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 425 ? om_gov_tls_session_res_v106_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 426 ? om_gov_bgp_srv6_v2_v106_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 427 ? om_gov_kafka_kraft_v106_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 428 ? om_gov_governance_milestone_428_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 429 ? om_gov_tls_pqc_kdf_v107_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 430 ? om_gov_bgp_ls_v2_v107_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 431 ? om_gov_pulsar_tier_v107_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 432 ? om_gov_governance_milestone_432_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 433 ? om_gov_tls_ech_outer_v108_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 434 ? om_gov_bgp_rtc_full_v2_v108_gate(a0, a1, a2, a3, a4, a5) :
(dom_eff == 435 ? om_gov_flink_ckpt_v2_v108_guard(a0, a1, a2, a3, a4, a5) :
(dom_eff == 436 ? om_gov_governance_milestone_436_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 437 ? om_gov_quic_0rtt_replay_v109_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 438 ? om_gov_bgp_flowspec_v2_v109_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 439 ? om_gov_kafka_tier_storage_v109_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 440 ? om_gov_governance_milestone_440_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 441 ? om_gov_tls_postq_kem_v110_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 442 ? om_gov_bgp_ls_igp_v2_v110_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 443 ? om_gov_pg_wal_archive_v2_v110_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 444 ? om_gov_governance_milestone_444_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 445 ? om_gov_tls_key_share_v111_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 446 ? om_gov_bgp_evpn_mh_v111_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 447 ? om_gov_ch_keeper_lag_v111_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 448 ? om_gov_governance_milestone_448_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 449 ? om_gov_tls_ocsp_staple_v112_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 450 ? om_gov_bgp_graceful_sh_v112_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 451 ? om_gov_etcd_defrag_skew_v112_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 452 ? om_gov_governance_milestone_452_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 453 ? om_gov_tls_ech_inner_v113_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 454 ? om_gov_bgp_bmp_v2_v113_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 455 ? om_gov_redis_aof_rewrite_v113_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 456 ? om_gov_governance_milestone_456_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 457 ? om_gov_quic_0rtt_replay_v114_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 458 ? om_gov_dnssec_nsec3_iter_v114_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 459 ? om_gov_pg_wal_archive_lag_v114_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 460 ? om_gov_governance_milestone_460_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 461 ? om_gov_http2_rst_flood_v115_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 462 ? om_gov_tls_alpn_downgrade_v115_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 463 ? om_gov_clickhouse_parts_lag_v115_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 464 ? om_gov_governance_milestone_464_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 465 ? om_gov_grpc_max_streams_v116_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 466 ? om_gov_oauth_pkce_s256_v116_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 467 ? om_gov_kafka_rebalance_v116_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 468 ? om_gov_governance_milestone_468_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 469 ? om_gov_tls_ocsp_staple_v117_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 470 ? om_gov_jwt_jwk_rotate_v117_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 471 ? om_gov_nats_jetstream_lag_v117_guard(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 472 ? om_gov_governance_milestone_472_gate(a0, a1, a2, a3, a4, a5) :
  (dom_eff == 473 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,14,48) :
  (dom_eff == 474 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,65,81,37,55,13,46) :
  (dom_eff == 475 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,60) :
  (dom_eff == 476 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 477 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,38,56,14,47) :
  (dom_eff == 478 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,64,80,36,54,13,45) :
  (dom_eff == 479 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,61) :
  (dom_eff == 480 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 481 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,14,48) :
  (dom_eff == 482 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,65,81,37,55,13,46) :
  (dom_eff == 483 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,62) :
  (dom_eff == 484 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 485 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,38,56,14,47) :
  (dom_eff == 486 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,64,80,36,54,13,45) :
  (dom_eff == 487 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,63) :
  (dom_eff == 488 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 489 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,14,48) :
  (dom_eff == 490 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,65,81,37,55,13,46) :
  (dom_eff == 491 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,64) :
  (dom_eff == 492 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 493 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,38,56,14,47) :
  (dom_eff == 494 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,64,80,36,54,13,45) :
  (dom_eff == 495 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,65) :
  (dom_eff == 496 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 497 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,14,48) :
  (dom_eff == 498 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,65,81,37,55,13,46) :
  (dom_eff == 499 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,66) :
  (dom_eff == 500 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 501 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,38,56,14,47) :
  (dom_eff == 502 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,91,64,80,36,54,13,45) :
  (dom_eff == 503 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,67) :
  (dom_eff == 504 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 505 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,69,85,39,57,14,48) :
  (dom_eff == 506 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,65,81,37,55,13,46) :
  (dom_eff == 507 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,68) :
  (dom_eff == 508 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 509 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 510 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 511 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,69) :
  (dom_eff == 512 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 513 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,14,48) :
  (dom_eff == 514 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,66,82,37,55,13,46) :
  (dom_eff == 515 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,68) :
  (dom_eff == 516 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 517 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 518 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 519 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,69) :
  (dom_eff == 520 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 521 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,14,48) :
  (dom_eff == 522 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,66,82,37,55,13,46) :
  (dom_eff == 523 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,68) :
  (dom_eff == 524 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 525 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 526 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 527 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,69) :
  (dom_eff == 528 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 529 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,14,48) :
  (dom_eff == 530 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,92,66,82,37,55,13,46) :
  (dom_eff == 531 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,15,68) :
  (dom_eff == 532 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 533 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 534 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 535 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,69) :
  (dom_eff == 536 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 537 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 538 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,50) :
  (dom_eff == 539 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 540 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 541 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 542 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 543 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,68) :
  (dom_eff == 544 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 545 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 546 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 547 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 548 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 549 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 550 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 551 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,67) :
  (dom_eff == 552 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 553 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 554 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 555 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 556 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 557 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 558 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 559 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,70,86,40,58,16,66) :
  (dom_eff == 560 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 561 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 562 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 563 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,53) :
  (dom_eff == 564 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 565 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 566 ? om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,36,54,12,45) :
  (dom_eff == 567 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,50) :
  (dom_eff == 568 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 569 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 570 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 571 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 572 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 573 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 574 ? om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,36,54,12,45) :
  (dom_eff == 575 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,50) :
  (dom_eff == 576 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 577 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 578 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 579 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 580 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 581 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 582 ? om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,36,54,12,45) :
  (dom_eff == 583 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,50) :
  (dom_eff == 584 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 585 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 586 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 587 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 588 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 589 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 590 ? om_gov_eval(a0,a1,a2,a3,a4,a5,95,91,65,81,36,54,12,45) :
  (dom_eff == 591 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,50) :
  (dom_eff == 592 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 593 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 594 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 595 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 596 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 597 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 598 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 599 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 600 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 601 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 602 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 603 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 604 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 605 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 606 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 607 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 608 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 609 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 610 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 611 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 612 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 613 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 614 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 615 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 616 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 617 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 618 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 619 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,52) :
  (dom_eff == 620 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 621 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 622 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 623 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 624 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 625 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 626 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 627 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,50) :
  (dom_eff == 628 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 629 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 630 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 631 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 632 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 633 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 634 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 635 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,50) :
  (dom_eff == 636 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 637 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 638 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 639 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 640 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 641 ? om_gov_eval(a0,a1,a2,a3,a4,a5,96,92,66,82,37,55,13,46) :
  (dom_eff == 642 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,48) :
  (dom_eff == 643 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,50) :
  (dom_eff == 644 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 645 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 646 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 647 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 648 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 649 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 650 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 651 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 652 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 653 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 654 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 655 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 656 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 657 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 658 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 659 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 660 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 661 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 662 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 663 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 664 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 665 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 666 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 667 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 668 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 669 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 670 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 671 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 672 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 673 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 674 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 675 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 676 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 677 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 678 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 679 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 680 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 681 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 682 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 683 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 684 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 685 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 686 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 687 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 688 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 689 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 690 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 691 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 692 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 693 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 694 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 695 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 696 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff == 697 ? om_gov_eval(a0,a1,a2,a3,a4,a5,97,93,67,83,38,56,14,47) :
  (dom_eff == 698 ? om_gov_eval(a0,a1,a2,a3,a4,a5,98,94,68,84,39,57,15,49) :
  (dom_eff == 699 ? om_gov_eval(a0,a1,a2,a3,a4,a5,99,95,69,85,40,58,16,51) :
  (dom_eff == 700 ? om_gov_eval(a0,a1,a2,a3,a4,a5,90,85,60,75,30,45,10,35) :
  (dom_eff >= 701 && dom_eff <= 1072 ? om_gov_b701(dom_eff,a0,a1,a2,a3,a4,a5) :
om_gov_dispatch_v25_30(dom_eff, a0, a1, a2, a3, a4, a5)))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
fn om_gov_encode_v108(dom_eff:int, audit_mode:int, raw_code:int) -> int =
raw_code < 0 ? -1 :
(audit_mode == 1 ? om_audit_seal(dom_eff, raw_code) : dom_eff * 100 + raw_code);
fn om_gs_governance_v113(domain_id:int, global_emergency:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
om_is_bool(global_emergency) == 0 ? -1 :
(domain_id >= 1 && domain_id <= 100 ?
(global_emergency == 1 ? 9000 + domain_id :
om_gov_encode_v108(domain_id, 0, om_gov_dispatch_v31_108(domain_id, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 101 && domain_id <= 300 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 100) :
om_gov_encode_v108(domain_id - 100, 1, om_gov_dispatch_v31_108(domain_id - 100, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 301 && domain_id <= 500 ?
(global_emergency == 1 ? 9000 + (domain_id - 200) :
om_gov_encode_v108(domain_id - 200, 0, om_gov_dispatch_v31_108(domain_id - 200, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 501 && domain_id <= 600 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 300) :
om_gov_encode_v108(domain_id - 300, 1, om_gov_dispatch_v31_108(domain_id - 300, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 601 && domain_id <= 700 ?
(global_emergency == 1 ? 9000 + (domain_id - 300) :
om_gov_encode_v108(domain_id - 300, 0, om_gov_dispatch_v31_108(domain_id - 300, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 701 && domain_id <= 800 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 400) :
om_gov_encode_v108(domain_id - 400, 1, om_gov_dispatch_v31_108(domain_id - 400, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 801 && domain_id <= 900 ?
(global_emergency == 1 ? 9000 + (domain_id - 400) :
om_gov_encode_v108(domain_id - 400, 0, om_gov_dispatch_v31_108(domain_id - 400, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 901 && domain_id <= 1000 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 500) :
om_gov_encode_v108(domain_id - 500, 1, om_gov_dispatch_v31_108(domain_id - 500, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 1001 && domain_id <= 1100 ?
(global_emergency == 1 ? 9000 + (domain_id - 500) :
om_gov_encode_v108(domain_id - 500, 0, om_gov_dispatch_v31_108(domain_id - 500, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 1101 && domain_id <= 1200 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 600) :
om_gov_encode_v108(domain_id - 600, 1, om_gov_dispatch_v31_108(domain_id - 600, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 1201 && domain_id <= 1300 ?
(global_emergency == 1 ? 9000 + (domain_id - 600) :
om_gov_encode_v108(domain_id - 600, 0, om_gov_dispatch_v31_108(domain_id - 600, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 1301 && domain_id <= 1400 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 700) :
om_gov_encode_v108(domain_id - 700, 1, om_gov_dispatch_v31_108(domain_id - 700, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 1401 && domain_id <= 1772 ?
(global_emergency == 1 ? 9000 + (domain_id - 700) :
om_gov_encode_v108(domain_id - 700, 0, om_gov_dispatch_v31_108(domain_id - 700, a0, a1, a2, a3, a4, a5))) :
(domain_id >= 1501 && domain_id <= 1872 ?
(global_emergency == 1 ? om_audit_emergency_seal(domain_id - 800) :
om_gov_encode_v108(domain_id - 800, 1, om_gov_dispatch_v31_108(domain_id - 800, a0, a1, a2, a3, a4, a5))) : -1))))))))))))));
