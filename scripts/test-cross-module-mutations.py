#!/usr/bin/env python3
"""Cross-module mutation-testing harness for Master Plan P4 (200 mutations).

Runs 200 meaningful semantic mutations in isolated /tmp/ copies sourced from
`origin/main` (falling back to working tree only if a file is not yet committed),
never mutating the repository working tree.

Targets & declarative mandatory catalog checks:
  - Domain A (M01..M15): integration/e2e-contracts/office_exact_contract.gs -> test-std-office-exact-contract
  - Domain B (M16..M24): integration/e2e-contracts/office_2048_contract.gs  -> test-office-2048-e2e
  - Domain C (M25..M30): ci/mandatory-checks.json & scripts/verify-mandatory-catalog.py
                         -> verify-mandatory-catalog.py / mandatory-catalog-selftest
  - Domain H (M101..M120): integration/e2e-triad/frame_abi_triad_verifier.gs -> verify-e2e-triad
  - Domain I (M121..M140): scripts/gs-symbol-store.py -> gs-symbol-store-selftest
  - Domain J (M141..M160): integration/pkg-cli-gs/gs_pkg_cli.gs -> test-pkg-cli-contracts
  - Domain K (M161..M180): scripts/gs-run.sh + integration/slteshka/slteshka_security_engine_v102.gs
                         -> test-gs-run-tcfp-cache / test-slteshka-sec-guard

  - Domain L (M181..M200): std/session_loop.gs + src/selfhost/record-emitter.gs +
                         tools/gs-symbol-store/gs_symstore_engine.gs
                         -> verify-session-loop-mut / verify-rs-hop256-mut / verify-symstore-incr-mut

Exits 0 iff baseline checks pass AND all 200/200 mutants are killed by their
declared mandatory check (matching expected failure signatures for catalog checks).
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GIT_REF = os.environ.get("GS_MUTATION_REF", "origin/main")


@dataclass(frozen=True)
class Mutant:
    mid: str
    domain: str
    target_rel: str
    category: str
    description: str
    search: str
    replace: str
    check_id: str
    expected_marker: str = ""
    use_json_mutator: str = ""


def _build_mutants() -> list[Mutant]:
    return [
        # ---- Domain A: integration/e2e-contracts/office_exact_contract.gs (15 mutations) ----
        Mutant(
            mid="M01",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="source_identity",
            description="Drop source_id mixing in oec_row_tag",
            search="let h1 = oec_mix(h0, source_id) in",
            replace="let h1 = h0 in",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M02",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="row_membership",
            description="Replace additive mod31 with XOR in oec_multiset_add (duplicates cancel)",
            search="(row_tag <= 0) ? 0 : oec_add_mod31(acc_tag, row_tag);",
            replace="(row_tag <= 0) ? 0 : (acc_tag ^ row_tag);",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M03",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="row_order",
            description="Make oec_chain_step commutative/order-blind",
            search='let h = (((base * 16777619) & 2147483647) ^ row_tag) & 2147483647 in',
            replace='let h = (((base * 16777619) & 2147483647) + row_tag) & 2147483647 in',
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M04",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="sum_check",
            description="Drop exp_sum != act_sum check in oec_verify_membership",
            search="(exp_sum != act_sum) ? 101 :",
            replace="(0 == 1) ? 101 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M05",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="count_check",
            description="Drop exp_cnt != act_cnt check in oec_verify_membership",
            search="(exp_cnt != act_cnt) ? 102 :",
            replace="(0 == 1) ? 102 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M06",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="row_membership",
            description="Drop exp_tag != act_tag check in oec_verify_membership",
            search="(exp_tag != act_tag) ? 103 : 0;",
            replace="(0 == 1) ? 103 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M07",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="row_order",
            description="Drop exp_chain != act_chain check in oec_verify_ordered_report",
            search="(exp_chain != act_chain) ? 104 : 0;",
            replace="(0 == 1) ? 104 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M08",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="currency",
            description="Relax mixed-currency check (ccy_a != ccy_b)",
            search="(ccy_a != ccy_b) ? 202 :",
            replace="(0 == 1) ? 202 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M09",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="off_by_one",
            description="Off-by-one overflow ceiling (sum > cap -> sum > cap + 1)",
            search="sum > cap) ? 203 : 0;",
            replace="sum > cap + 1) ? 203 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M10",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="dependency_order",
            description="Relax strictly monotonic sequence check (<= -> <)",
            search="(prev_seq < 0 || next_seq <= prev_seq) ? 302 :",
            replace="(prev_seq < 0 || next_seq < prev_seq) ? 302 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M11",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="dependency_order",
            description="Allow skipped lifecycle steps (next_step != prev_step + 1 -> next_step <= prev_step)",
            search="(next_step != prev_step + 1) ? 303 : 0;",
            replace="(next_step <= prev_step) ? 303 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M12",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="dependency_order",
            description="Weaken prerequisite bitmask coverage (== required -> != 0)",
            search="(((done_mask & required_mask) == required_mask) ? 0 : 304);",
            replace="(((done_mask & required_mask) != 0) ? 0 : 304);",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M13",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="revision_isolation",
            description="Drop cross-revision context/snapshot leakage check",
            search="(ctx_rev != req_rev || snap_rev != req_rev) ? 403 :",
            replace="(0 == 1) ? 403 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M14",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="durability_fsync",
            description="Bypass fsync durability check in oec_atomic_commit_check",
            search="(fsync_ok != 1) ? 504 :",
            replace="(0 == 1) ? 504 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M15",
            domain="office_exact",
            target_rel="integration/e2e-contracts/office_exact_contract.gs",
            category="receipt_check",
            description="Bypass receipt verification in oec_atomic_commit_check",
            search="(receipt_ok != 1) ? 506 : 0;",
            replace="(0 == 1) ? 506 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        # ---- Domain B: integration/e2e-contracts/office_2048_contract.gs (9 mutations) ----
        Mutant(
            mid="M16",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="off_by_one",
            description="Off-by-one upper bound in o2048_source_valid (<= 4 -> <= 5)",
            search="(src_id >= 1 && src_id <= 4) ? 1 : 0;",
            replace="(src_id >= 1 && src_id <= 5) ? 1 : 0;",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M17",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="off_by_one",
            description="Off-by-one tax rate ceiling (> 10000 -> > 10001)",
            search="rate_bps > 10000) ? -1 :",
            replace="rate_bps > 10001) ? -1 :",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M18",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="arithmetic",
            description="Off-by-one divisor in o2048_calc_tax_minor (/ 10000 -> / 10001)",
            search="((amount_minor * rate_bps) / 10000);",
            replace="((amount_minor * rate_bps) / 10001);",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M19",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="off_by_one",
            description="Boundary flip on policy limit (> limit_minor -> >= limit_minor)",
            search="(amount_minor > limit_minor ? 2 : 3)));",
            replace="(amount_minor >= limit_minor ? 2 : 3)));",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M20",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="policy_bypass",
            description="Bypass sanctions_clear rejection in o2048_policy_decide",
            search="(sanctions_clear == 0 ? 0 :",
            replace="(0 == 1 ? 0 :",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M21",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="source_identity",
            description="Drop src_id from o2048_row_digest hash input",
            search="row_id * 1009 + curr_code * 31 + src_id * 7 + salt",
            replace="row_id * 1009 + curr_code * 31 + 0 + salt",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M22",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="currency",
            description="Bypass currency check in o2048_check_batch_integrity",
            search='curr_ok != 1 ? 2 :',
            replace='curr_ok != 1 ? 0 :',
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M23",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="row_membership",
            description="Bypass membership fingerprint in o2048_check_batch_integrity",
            search='(member_fp != ref_fp ? 4 :',
            replace='(member_fp != ref_fp ? 0 :',
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M24",
            domain="office_2048",
            target_rel="integration/e2e-contracts/office_2048_contract.gs",
            category="receipt_check",
            description="Bypass history hash/receipt check in o2048_check_history_preserved",
            search='((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));',
            replace='((old_hash != reread_hash || receipt_linked != 1) ? 0 : 0));',
            check_id="test-office-2048-e2e",
        ),
        # ---- Domain C: Declarative Catalog & Selfhost Validator (6 mutations) ----
        Mutant(
            mid="M25",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_duplicate",
            description="Inject duplicate check ID (test-std-schema) in catalog",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="DUPLICATE_ID: test-std-schema",
            use_json_mutator="dup_id",
        ),
        Mutant(
            mid="M26",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_schema",
            description="Drop required field real_failures from pkg-cli-test",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="MISSING_FIELD[pkg-cli-test]: real_failures",
            use_json_mutator="drop_field",
        ),
        Mutant(
            mid="M27",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_input",
            description="Inject missing input path std/nonexistent_mutant.gs in catalog",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="MISSING_INPUT[test-std-office-exact-contract]: std/nonexistent_mutant.gs",
            use_json_mutator="bad_input",
        ),
        Mutant(
            mid="M28",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_discovery",
            description="Drop test-std-office-exact-contract from catalog (uncatalogued script)",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="UNCATALOGUED_TEST_SCRIPT: scripts/test-std-office-exact-contract.py",
            use_json_mutator="drop_check",
        ),
        Mutant(
            mid="M29",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_tool",
            description="Point driver-p3 tool to missing executable scripts/missing_tool_mutant.elf",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="MISSING_TOOL[driver-p3]: scripts/missing_tool_mutant.elf",
            use_json_mutator="bad_tool",
        ),
        Mutant(
            mid="M30",
            domain="catalog",
            target_rel="scripts/verify-mandatory-catalog.py",
            category="validator_logic",
            description="Disable duplicate-ID detection inside verify-mandatory-catalog.py",
            search="if cid in seen_ids:",
            replace="if False and cid in seen_ids:",
            check_id="mandatory-catalog-selftest",
            expected_marker="SELFTEST_FAIL[duplicate_id]",
        ),
        # ---- Domain D: integration/e2e-contracts/greenchat_e2e_contract.gs (20 mutations: M31..M50) ----
        Mutant("M31", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "schema_version",
               "Bump gc_schema_version from 1 to 2",
               'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 1 :',
               'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 2 :',
               "test-greenchat-e2e"),
        Mutant("M32", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "expected_msgs",
               "Off-by-one gc_expected_msgs (256 -> 255)",
               'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 1 :\n  (op == 1 ? 256 :',
               'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 1 :\n  (op == 1 ? 128 :',
               "test-greenchat-e2e"),
        Mutant("M33", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "channel_bounds",
               "Relax gc_channel_valid upper bound (4 -> 5)",
               "(channel_id >= 1 && channel_id <= 4) ? 1 : 0;",
               "(channel_id >= 1 && channel_id <= 5) ? 1 : 0;",
               "test-greenchat-e2e"),
        Mutant("M34", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "source_bounds",
               "Relax gc_source_valid upper bound (4 -> 5)",
               "(src_id >= 1 && src_id <= 4) ? 1 : 0;",
               "(src_id >= 1 && src_id <= 5) ? 1 : 0;",
               "test-greenchat-e2e"),
        Mutant("M35", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_pii_channel",
               "Shift PII auto-block channel from 1 to 2",
               "(pii_flag == 1 && channel_id == 1) ? 0 :",
               "(pii_flag == 1 && channel_id == 2) ? 0 :",
               "test-greenchat-e2e"),
        Mutant("M36", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_spam_block",
               "Off-by-one spam block threshold (>= -> >)",
               "(spam_flag == 1 && risk_score >= block_thr)",
               "(spam_flag == 1 && risk_score > block_thr)",
               "test-greenchat-e2e"),
        Mutant("M37", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_escalate_thr",
               "Off-by-one escalate threshold (>= -> >)",
               "(pii_flag == 1 || risk_score >= escalate_thr) ? 1 :",
               "(pii_flag == 1 || risk_score > escalate_thr) ? 1 :",
               "test-greenchat-e2e"),
        Mutant("M38", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_quarantine_thr",
               "Shift quarantine threshold offset (200 -> 150)",
               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 200 : 0 in",
               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 150 : 0 in",
               "test-greenchat-e2e"),
        Mutant("M39", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_block_offset",
               "Shift block threshold offset (150 -> 200)",
               "let block_thr = escalate_thr + 150 > 1000 ? 1000 : escalate_thr + 150 in",
               "let block_thr = escalate_thr + 200 > 1000 ? 1000 : escalate_thr + 200 in",
               "test-greenchat-e2e"),
        Mutant("M40", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "retention_escalate",
               "Shrink escalate retention multiplier (4x -> 3x)",
               "(dec == 1 ? base_days * 4 :",
               "(dec == 1 ? base_days * 3 :",
               "test-greenchat-e2e"),
        Mutant("M41", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "retention_quarantine",
               "Shrink quarantine retention multiplier (2x -> 1x)",
               "(dec == 2 ? base_days * 2 :",
               "(dec == 2 ? base_days * 1 :",
               "test-greenchat-e2e"),
        Mutant("M42", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "retention_block_floor",
               "Drop block retention minimum floor (7 -> 1)",
               "(dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)));",
               "(dec == 0 ? (base_days < 1 ? 1 : base_days) : base_days)));",
               "test-greenchat-e2e"),
        Mutant("M43", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "digest_channel_mix",
               "Drop channel_id mixing from gc_msg_digest",
               "let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + src_id * 11 + salt) in",
               "let h1 = gc_mix64(msg_id * 1013 + src_id * 11 + salt) in",
               "test-greenchat-e2e"),
        Mutant("M44", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "digest_src_mix",
               "Drop src_id mixing from gc_msg_digest",
               "let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + src_id * 11 + salt) in",
               "let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + salt) in",
               "test-greenchat-e2e"),
        Mutant("M45", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "batch_integrity_member",
               "Disable member_fp check in gc_check_batch_integrity",
               '(member_fp != ref_fp ? 4 :',
               '(member_fp != ref_fp ? 0 :',
               "test-greenchat-e2e"),
        Mutant("M46", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "batch_integrity_src",
               "Disable src_fp check in gc_check_batch_integrity",
               '(src_fp != ref_src_fp ? 5 : 0)));',
               '(src_fp != ref_src_fp ? 0 : 0)));',
               "test-greenchat-e2e"),
        Mutant("M47", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "history_policy_ver",
               "Allow equal policy version in gc_check_history_preserved",
               '(old_ver < 1 || new_ver <= old_ver) ? 6 :',
               '(old_ver < 1 || new_ver < old_ver) ? 6 :',
               "test-greenchat-e2e"),
        Mutant("M48", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "history_atomic_ok",
               "Disable atomic_ok check in gc_check_history_preserved",
               '(atomic_ok != 1 ? 7 :',
               '(atomic_ok != 1 ? 0 :',
               "test-greenchat-e2e"),
        Mutant("M49", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "history_tamper_hash",
               "Disable old_hash != reread_hash check in gc_check_history_preserved",
               '((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));',
               '((old_hash != reread_hash || receipt_linked != 1) ? 0 : 0));',
               "test-greenchat-e2e"),
        Mutant("M50", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "frame_magic_check",
               "Drop Frame-ABI magic check in gc_batch_frame",
               'magic != 1196639793 || ver != 1 || op != 1 || nmsgs < 1 || nmsgs > 256 ? gc_f_err(frame, 1) :',
               'ver != 1 || op != 1 || nmsgs < 1 || nmsgs > 256 ? gc_f_err(frame, 1) :',
               "test-greenchat-e2e"),
        # ---- Domain E: integration/e2e-contracts/slteshka_e2e_contract.gs (20 mutations: M51..M70) ----
        Mutant("M51", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "schema_version",
               "Bump slt_schema_version from 1 to 2",
               'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 1 :',
               'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 2 :',
               "test-slteshka-e2e"),
        Mutant("M52", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "expected_events",
               "Off-by-one slt_expected_events (256 -> 255)",
               'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 1 :\n  (op == 1 ? 256 :',
               'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\n  op == 0 ? 1 :\n  (op == 1 ? 128 :',
               "test-slteshka-e2e"),
        Mutant("M53", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "source_type_bounds",
               "Relax slt_source_type_valid upper bound (4 -> 5)",
               "(src_type >= 1 && src_type <= 4) ? 1 : 0;",
               "(src_type >= 1 && src_type <= 5) ? 1 : 0;",
               "test-slteshka-e2e"),
        Mutant("M54", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "sensor_bounds",
               "Relax slt_sensor_valid upper bound (4 -> 5)",
               "(sensor_id >= 1 && sensor_id <= 4) ? 1 : 0;",
               "(sensor_id >= 1 && sensor_id <= 5) ? 1 : 0;",
               "test-slteshka-e2e"),
        Mutant("M55", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_cred_stype",
               "Shift credential auto-block src_type from 1 to 2",
               "(cred_flag == 1 && src_type == 1) ? 0 :",
               "(cred_flag == 1 && src_type == 2) ? 0 :",
               "test-slteshka-e2e"),
        Mutant("M56", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_anom_block",
               "Off-by-one anomaly block threshold (>= -> >)",
               "(anom_flag == 1 && severity >= block_thr)",
               "(anom_flag == 1 && severity > block_thr)",
               "test-slteshka-e2e"),
        Mutant("M57", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_escalate_thr",
               "Off-by-one escalate threshold (>= -> >)",
               "(cred_flag == 1 || severity >= escalate_thr) ? 1 :",
               "(cred_flag == 1 || severity > escalate_thr) ? 1 :",
               "test-slteshka-e2e"),
        Mutant("M58", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_quarantine_thr",
               "Shift quarantine threshold offset (200 -> 150)",
               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 200 : 0 in",
               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 150 : 0 in",
               "test-slteshka-e2e"),
        Mutant("M59", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_block_offset",
               "Shift block threshold offset (150 -> 200)",
               "let block_thr = escalate_thr + 150 > 1000 ? 1000 : escalate_thr + 150 in",
               "let block_thr = escalate_thr + 200 > 1000 ? 1000 : escalate_thr + 200 in",
               "test-slteshka-e2e"),
        Mutant("M60", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "retention_escalate",
               "Shrink escalate retention multiplier (4x -> 3x)",
               "(dec == 1 ? base_days * 4 :",
               "(dec == 1 ? base_days * 3 :",
               "test-slteshka-e2e"),
        Mutant("M61", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "retention_quarantine",
               "Shrink quarantine retention multiplier (2x -> 1x)",
               "(dec == 2 ? base_days * 2 :",
               "(dec == 2 ? base_days * 1 :",
               "test-slteshka-e2e"),
        Mutant("M62", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "retention_block_floor",
               "Drop block retention minimum floor (14 -> 7)",
               "(dec == 0 ? (base_days < 14 ? 14 : base_days) : base_days)));",
               "(dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)));",
               "test-slteshka-e2e"),
        Mutant("M63", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "digest_stype_mix",
               "Drop src_type mixing from slt_event_digest",
               "let h1 = slt_mix64(event_id * 1031 + src_type * 47 + sensor_id * 13 + salt) in",
               "let h1 = slt_mix64(event_id * 1031 + sensor_id * 13 + salt) in",
               "test-slteshka-e2e"),
        Mutant("M64", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "digest_sensor_mix",
               "Drop sensor_id mixing from slt_event_digest",
               "let h1 = slt_mix64(event_id * 1031 + src_type * 47 + sensor_id * 13 + salt) in",
               "let h1 = slt_mix64(event_id * 1031 + src_type * 47 + salt) in",
               "test-slteshka-e2e"),
        Mutant("M65", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "batch_integrity_member",
               "Disable member_fp check in slt_check_batch_integrity",
               '(member_fp != ref_fp ? 4 :',
               '(member_fp != ref_fp ? 0 :',
               "test-slteshka-e2e"),
        Mutant("M66", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "batch_integrity_src",
               "Disable src_fp check in slt_check_batch_integrity",
               '(src_fp != ref_src_fp ? 5 : 0)));',
               '(src_fp != ref_src_fp ? 0 : 0)));',
               "test-slteshka-e2e"),
        Mutant("M67", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "history_policy_ver",
               "Allow equal policy version in slt_check_history_preserved",
               '(old_ver < 1 || new_ver <= old_ver) ? 6 :',
               '(old_ver < 1 || new_ver < old_ver) ? 6 :',
               "test-slteshka-e2e"),
        Mutant("M68", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "history_atomic_ok",
               "Disable atomic_ok check in slt_check_history_preserved",
               '(atomic_ok != 1 ? 7 :',
               '(atomic_ok != 1 ? 0 :',
               "test-slteshka-e2e"),
        Mutant("M69", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "history_tamper_hash",
               "Disable old_hash != reread_hash check in slt_check_history_preserved",
               '((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));',
               '((old_hash != reread_hash || receipt_linked != 1) ? 0 : 0));',
               "test-slteshka-e2e"),
        Mutant("M70", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "frame_magic_check",
               "Drop Frame-ABI magic check in slt_batch_frame",
               'magic != 1196639793 || ver != 1 || op != 1 || nevs < 1 || nevs > 256 ? slt_f_err(frame, 1) :',
               'ver != 1 || op != 1 || nevs < 1 || nevs > 256 ? slt_f_err(frame, 1) :',
               "test-slteshka-e2e"),
        # ---- Domain F: std/proof_receipt.gs (15 mutations: M71..M85) ----
        Mutant("M71", "proof_receipt", "std/proof_receipt.gs", "magic_const",
               "Corrupt PRC1 magic constant",
               "fn prc_magic() -> int = 1347568433;",
               "fn prc_magic() -> int = 1347568434;",
               "test-phase4-prc1-replay"),
        Mutant("M72", "proof_receipt", "std/proof_receipt.gs", "version_const",
               "Bump PRC1 version constant (1 -> 2)",
               "fn prc_version() -> int = 1;",
               "fn prc_version() -> int = 2;",
               "test-phase4-prc1-replay"),
        Mutant("M73", "proof_receipt", "std/proof_receipt.gs", "min_mutations",
               "Bump prc_min_mutations (100 -> 101)",
               "fn prc_min_mutations() -> int = 100;",
               "fn prc_min_mutations() -> int = 101;",
               "test-phase4-prc1-replay"),
        Mutant("M74", "proof_receipt", "std/proof_receipt.gs", "catch_floor",
               "Bump prc_min_catch_pct_floor (95 -> 100)",
               "fn prc_min_catch_pct_floor() -> int = 95;",
               "fn prc_min_catch_pct_floor() -> int = 100;",
               "test-phase4-prc1-replay"),
        Mutant("M75", "proof_receipt", "std/proof_receipt.gs", "law_code_bounds",
               "Allow law_code == 0 in prc_law_code_valid",
               "fn prc_law_code_valid(code:int) -> int =\n  (code >= 1 && code <= 999) ? 1 : 0;",
               "fn prc_law_code_valid(code:int) -> int =\n  (code >= 0 && code <= 999) ? 1 : 0;",
               "test-phase4-prc1-replay"),
        Mutant("M76", "proof_receipt", "std/proof_receipt.gs", "machine_code_bounds",
               "Allow machine_code == 0 in prc_machine_code_valid",
               'fn prc_machine_code_valid(code:int) -> int = prc_law_code_valid(code);',
               'fn prc_machine_code_valid(code:int) -> int = 1;',
               "test-phase4-prc1-replay"),
        Mutant("M77", "proof_receipt", "std/proof_receipt.gs", "effect_mask_check",
               "Disable effect mask subset check",
               "((used_mask & allowed_mask) == used_mask)",
               "((used_mask | allowed_mask) >= 0)",
               "test-phase4-prc1-replay"),
        Mutant("M78", "proof_receipt", "std/proof_receipt.gs", "mutation_strict_gt",
               "Relax strict >95% mutation threshold to >=",
               "(caught * 100 > total * prc_min_catch_pct_floor())",
               "(caught * 100 >= total * prc_min_catch_pct_floor())",
               "test-phase4-prc1-replay"),
        Mutant("M79", "proof_receipt", "std/proof_receipt.gs", "mix_step_prime",
               "Change FNV prime in prc_mix_step",
               "((acc ^ val) * 16777619) & 2147483647;",
               "((acc ^ val) * 16777621) & 2147483647;",
               "test-phase4-prc1-replay"),
        Mutant("M80", "proof_receipt", "std/proof_receipt.gs", "compute_tag_total",
               "Drop total mixing from prc_compute_tag",
               "let h4 = prc_mix_step(h3, total) in",
               "let h4 = h3 in",
               "test-phase4-prc1-replay"),
        Mutant("M81", "proof_receipt", "std/proof_receipt.gs", "witness_valid_eq",
               "Drop equality check in prc_witness_valid",
               "(expected_tag != 0 && expected_tag == actual_tag)",
               "(expected_tag != 0 && actual_tag != 0)",
               "test-phase4-prc1-replay"),
        Mutant("M82", "proof_receipt", "std/proof_receipt.gs", "sig_valid_eq",
               "Drop equality check in prc_sig_valid",
               'fn prc_sig_valid(sig_tag:int, expected_sig:int) -> int = prc_witness_valid(sig_tag, expected_sig);',
               'fn prc_sig_valid(sig_tag:int, expected_sig:int) -> int = 1;',
               "test-phase4-prc1-replay"),
        Mutant("M83", "proof_receipt", "std/proof_receipt.gs", "verify_header_magic",
               "Disable magic check in prc_verify_header",
               "magic != prc_magic() ? prc_err_bad_magic() :",
               "0 == 1 ? prc_err_bad_magic() :",
               "test-phase4-prc1-replay"),
        Mutant("M84", "proof_receipt", "std/proof_receipt.gs", "verify_proof_wit",
               "Disable wit_ok check in prc_verify_proof",
               "wit_ok != 1 ? prc_err_witness_tag() :",
               "0 == 1 ? prc_err_witness_tag() :",
               "test-phase4-prc1-replay"),
        Mutant("M85", "proof_receipt", "std/proof_receipt.gs", "verify_proof_sig",
               "Disable sig_ok check in prc_verify_proof",
               "sig_ok != 1 ? prc_err_sig_tag() :",
               "0 == 1 ? prc_err_sig_tag() :",
               "test-phase4-prc1-replay"),
        # ---- Domain G: scripts/gs-local-activate.py (15 mutations: M86..M100) ----
        Mutant("M86", "local_activate", "scripts/gs-local-activate.py", "idempotency_replay_flag",
               "Set idempotent_replay=False on activate replay",
               'existing["idempotent_replay"] = True\n        return existing\n\n    if not os.path.isfile(artifact_path):',
               'existing["idempotent_replay"] = False\n        return existing\n\n    if not os.path.isfile(artifact_path):',
               "local-activation-selftest"),
        Mutant("M87", "local_activate", "scripts/gs-local-activate.py", "idempotency_skip_check",
               "Skip existing receipt check in activate()",
               'receipt_path = os.path.join(receipts_dir, f"{idempotency_key}.json")\n    if os.path.isfile(receipt_path):\n        with open(receipt_path, "r", encoding="utf-8") as f:\n            existing = json.load(f)\n        existing["idempotent_replay"] = True\n        return existing\n\n    if not os.path.isfile(artifact_path):',
               'receipt_path = os.path.join(receipts_dir, f"{idempotency_key}.json")\n    if False and os.path.isfile(receipt_path):\n        with open(receipt_path, "r", encoding="utf-8") as f:\n            existing = json.load(f)\n        existing["idempotent_replay"] = True\n        return existing\n\n    if not os.path.isfile(artifact_path):',
               "local-activation-selftest"),
        Mutant("M88", "local_activate", "scripts/gs-local-activate.py", "confirm_ok_invert",
               "Invert confirm[ok] branch in activate()",
               'if confirm["ok"]:\n        final_state = "Confirmed"',
               'if not confirm["ok"]:\n        final_state = "Confirmed"',
               "local-activation-selftest"),
        Mutant("M89", "local_activate", "scripts/gs-local-activate.py", "auto_rollback_disable",
               "Disable atomic rollback symlink switch on failed confirm",
               'if prev_target is not None:\n            atomic_symlink_switch(active_link, prev_target)\n            rolled_back = True',
               'if prev_target is not None:\n            rolled_back = False',
               "local-activation-selftest"),
        Mutant("M90", "local_activate", "scripts/gs-local-activate.py", "auto_rollback_flag",
               "Set rolled_back=False after auto-rollback switch",
               'atomic_symlink_switch(active_link, prev_target)\n            rolled_back = True',
               'atomic_symlink_switch(active_link, prev_target)\n            rolled_back = False',
               "local-activation-selftest"),
        Mutant("M91", "local_activate", "scripts/gs-local-activate.py", "schema_version_activate",
               "Downgrade activate receipt schema from v2 to v1",
               '"schema": "gs-local-activation-receipt/v2",\n        "operation": "activate",',
               '"schema": "gs-local-activation-receipt/v1",\n        "operation": "activate",',
               "local-activation-selftest"),
        Mutant("M92", "local_activate", "scripts/gs-local-activate.py", "schema_version_rollback",
               "Downgrade rollback receipt schema from v2 to v1",
               '"schema": "gs-local-activation-receipt/v2",\n        "operation": "rollback",',
               '"schema": "gs-local-activation-receipt/v1",\n        "operation": "rollback",',
               "local-activation-selftest"),
        Mutant("M93", "local_activate", "scripts/gs-local-activate.py", "rollback_replay_flag",
               "Set idempotent_replay=False on rollback replay",
               'existing["idempotent_replay"] = True\n        return existing\n\n    src_receipt_path =',
               'existing["idempotent_replay"] = False\n        return existing\n\n    src_receipt_path =',
               "local-activation-selftest"),
        Mutant("M94", "local_activate", "scripts/gs-local-activate.py", "rollback_confirm_state",
               "Invert rollback confirmation final state",
               'final_state = "RolledBackConfirmed" if confirm["ok"] else "RollbackConfirmFailed"',
               'final_state = "RollbackConfirmFailed" if confirm["ok"] else "RolledBackConfirmed"',
               "local-activation-selftest"),
        Mutant("M95", "local_activate", "scripts/gs-local-activate.py", "rollback_prev_target_guard",
               "Disable missing prev_target guard in rollback()",
               'if not restore_target:\n        raise ValueError',
               'if False and not restore_target:\n        raise ValueError',
               "local-activation-selftest"),
        Mutant("M96", "local_activate", "scripts/gs-local-activate.py", "rollback_restore_version",
               "Hardcode wrong restore_version in rollback()",
               'restore_version = src_receipt.get("prev_version", _infer_version_from_target(restore_target))',
               'restore_version = "wrong"',
               "local-activation-selftest"),
        Mutant("M97", "local_activate", "scripts/gs-local-activate.py", "rollback_skip_switch",
               "Skip atomic_symlink_switch in rollback()",
               'atomic_symlink_switch(active_link, restore_target)\n    confirm = _run_confirm(confirm_cmd, active_link, restore_version)',
               'confirm = _run_confirm(confirm_cmd, active_link, restore_version)',
               "local-activation-selftest"),
        Mutant("M98", "local_activate", "scripts/gs-local-activate.py", "prev_version_infer",
               "Return wrong sentinel for missing prev_target version",
               'if not target:\n        return "none"',
               'if not target:\n        return "unknown"',
               "local-activation-selftest"),
        Mutant("M99", "local_activate", "scripts/gs-local-activate.py", "confirm_rc_check",
               "Invert returncode == 0 check in _run_confirm",
               '"ok": proc.returncode == 0,',
               '"ok": proc.returncode != 0,',
               "local-activation-selftest"),
        Mutant("M100", "local_activate", "scripts/gs-local-activate.py", "activate_final_state",
               "Return HOLD instead of Confirmed on successful activate",
               'final_state = "Confirmed"\n        transitions.append("Confirmed")',
               'final_state = "HOLD"\n        transitions.append("Confirmed")',
               "local-activation-selftest"),
        # ---- Domain H: integration/e2e-triad/frame_abi_triad_verifier.gs (20 mutations: op=1 rc=1..9 & op=2 rc=11..18) ----
        Mutant("M101", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_header_magic",
              "Drop magic != triad_magic() check in triad_verify_frame (rc=1)",
              'magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :',
              'ver != 1 || nd != 3 ? triad_f_err(frame, 1) :',
              "verify-e2e-triad"),
        Mutant("M102", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_header_version",
              "Drop ver != 1 check in triad_verify_frame (rc=1)",
              'magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :',
              'magic != 1196639793 || nd != 3 ? triad_f_err(frame, 1) :',
              "verify-e2e-triad"),
        Mutant("M103", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_header_nd",
              "Drop nd != 3 check in triad_verify_frame (rc=1)",
              'magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :',
              'magic != 1196639793 || ver != 1 ? triad_f_err(frame, 1) :',
              "verify-e2e-triad"),
        Mutant("M104", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_domain_order",
              "Drop did != (d + 1) order check in triad_validate_domain_step (rc=2)",
              'did != (d + 1) ? 2 :',
              'did < 0 ? 2 :',
              "verify-e2e-triad"),
        Mutant("M105", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_item_count",
              "Drop cnt != triad_expected_count(d) check (rc=3)",
              '(cnt != triad_expected_count(d) || met <= 0 ? 3 :',
              '(met <= 0 ? 3 :',
              "verify-e2e-triad"),
        Mutant("M106", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_policy_evo_ver",
              "Relax v2ver <= v1ver to v2ver < v1ver (rc=6)",
              '(v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :',
              '(v1ver < 1 || v2ver < v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :',
              "verify-e2e-triad"),
        Mutant("M107", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_policy_evo_rcpt",
              "Drop v1rcpt == v2rcpt equality check (rc=6)",
              '(v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :',
              '(v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 ? 6 :',
              "verify-e2e-triad"),
        Mutant("M108", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_membership_evo",
              "Drop v1mfp == v2mfp unchanged membership check (rc=4)",
              '(v1mfp <= 0 || v2mfp <= 0 || v1mfp == v2mfp ? 4 :',
              '(v1mfp <= 0 || v2mfp <= 0 ? 4 :',
              "verify-e2e-triad"),
        Mutant("M109", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_source_drift",
              "Drop v2sfp != v1sfp source identity check (rc=5)",
              '(v1sfp <= 0 || v2sfp != v1sfp ? 5 :',
              '(v1sfp <= 0 ? 5 :',
              "verify-e2e-triad"),
        Mutant("M110", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_atomic_flag",
              "Drop (flg & 1) != 1 atomic export check (rc=7)",
              '((flg & 1) != 1 ? 7 :',
              '((flg & 1) < 0 ? 7 :',
              "verify-e2e-triad"),
        Mutant("M111", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_history_hash",
              "Drop v1exp != v1re history hash check (rc=8)",
              '((v1exp <= 0 || v1exp != v1re || (flg & 2) != 2) ? 8 : 0))))));',
              '((v1exp <= 0 || (flg & 2) != 2) ? 8 : 0))))));',
              "verify-e2e-triad"),
        Mutant("M112", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_cross_collision",
              "Drop r0_1 == r1_1 cross-domain receipt collision check (rc=9)",
              'r0_1 == r1_1 || r0_1 == r2_1 || r1_1 == r2_1 ||',
              'r0_1 == r2_1 || r1_1 == r2_1 ||',
              "verify-e2e-triad"),
        Mutant("M113", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_schema_v2",
              "Allow v1 downgrade (rcpt_ver != 2 -> rcpt_ver < 1, rc=11)",
              'rcpt_ver != 2 ? triad_f_err(frame, triad_act_err_schema()) :',
              'rcpt_ver < 1 ? triad_f_err(frame, triad_act_err_schema()) :',
              "verify-e2e-triad"),
        Mutant("M114", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_op_state",
              "Drop state_code == 1 check for op_kind == 1 (rc=12)",
              '(op_kind == 1 && state_code == 1) || (op_kind == 2 && state_code == 2)',
              '(op_kind == 1) || (op_kind == 2 && state_code == 2)',
              "verify-e2e-triad"),
        Mutant("M115", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_proof_link",
              "Drop proof_fp != triad_fp linkage check (rc=13)",
              '(triad_fp <= 0 || proof_fp != triad_fp) ? triad_f_err(frame, triad_act_err_proof_link()) :',
              '(triad_fp <= 0) ? triad_f_err(frame, triad_act_err_proof_link()) :',
              "verify-e2e-triad"),
        Mutant("M116", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_artifact_sha",
              "Drop exp_sha != art_sha check (rc=14)",
              '((art_sha <= 0 || exp_sha != art_sha) ? triad_f_err(frame, 14) :',
              '((art_sha <= 0) ? triad_f_err(frame, 14) :',
              "verify-e2e-triad"),
        Mutant("M117", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_confirm_ok",
              "Drop confirm_ok != 1 check (rc=15)",
              'confirm_ok != 1 ? triad_f_err(frame, triad_act_err_confirm()) :',
              '0 == 1 ? triad_f_err(frame, triad_act_err_confirm()) :',
              "verify-e2e-triad"),
        Mutant("M118", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_flags_mask",
              "Relax flags & 31 to flags & 15 (drops rollback bit, rc=16)",
              '((flags & 31) != 31 ? triad_f_err(frame, 16) :',
              '((flags & 15) != 15 ? triad_f_err(frame, 16) :',
              "verify-e2e-triad"),
        Mutant("M119", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_domain_bind",
              "Drop d0 <= 0 domain binding check (rc=17)",
              '(d0 <= 0 || d1 <= 0 || d2 <= 0) ? triad_f_err(frame, triad_act_err_domain_bind()) :',
              '(d1 <= 0 || d2 <= 0) ? triad_f_err(frame, triad_act_err_domain_bind()) :',
              "verify-e2e-triad"),
        Mutant("M120", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_identity_prev",
              "Drop prev_ok != 1 check (rc=18)",
              '(cons_fp <= 0 || idem_fp <= 0 || prev_ok != 1) ? triad_f_err(frame, triad_act_err_identity()) :',
              '(cons_fp <= 0 || idem_fp <= 0) ? triad_f_err(frame, triad_act_err_identity()) :',
              "verify-e2e-triad"),
        # ---- Domain I: scripts/gs-symbol-store.py (20 mutations: locks, conflicts, snapshot, replay) ----
        Mutant("M121", "symstore", "scripts/gs-symbol-store.py", "lock_order_strict",
              "Relax strict ascending lock order (<= -> <)",
              'if sid <= prev:\n            raise StoreError(ERR_BAD_LOCK_ORDER',
              'if sid < prev:\n            raise StoreError(ERR_BAD_LOCK_ORDER',
              "gs-symbol-store-selftest"),
        Mutant("M122", "symstore", "scripts/gs-symbol-store.py", "shard_id_bound",
              "Off-by-one upper bound on shard_id (>= SHARD_COUNT -> > SHARD_COUNT)",
              'shard_id < 0 or shard_id >= SHARD_COUNT:',
              'shard_id < 0 or shard_id > SHARD_COUNT:',
              "gs-symbol-store-selftest"),
        Mutant("M123", "symstore", "scripts/gs-symbol-store.py", "acquire_shard_locks_order",
              "Drop validate_lock_order call in acquire_shard_locks",
              '"""Acquire per-shard exclusive locks in strict ascending order without global cas.lock."""\n    validate_lock_order(shard_ids)',
              '"""Acquire per-shard exclusive locks in strict ascending order without global cas.lock."""\n    pass',
              "gs-symbol-store-selftest"),
        Mutant("M124", "symstore", "scripts/gs-symbol-store.py", "shard_head_mode_guard",
              "Allow expected_root in commit_mode=shard_head",
              'if expected_root is not None or len(lock_list) != 1 or lock_list[0] != sid:',
              'if len(lock_list) != 1 or lock_list[0] != sid:',
              "gs-symbol-store-selftest"),
        Mutant("M125", "symstore", "scripts/gs-symbol-store.py", "auto_shard_head_select",
              "Disable auto shard_head fast commit path",
              'use_shard_head = (expected_root is None and len(lock_list) == 1 and lock_list[0] == sid)',
              'use_shard_head = False',
              "gs-symbol-store-selftest"),
        Mutant("M126", "symstore", "scripts/gs-symbol-store.py", "stale_shard_root_cas",
              "Bypass expected_shard_root CAS check",
              'if expected_shard_root is not None and expected_shard_root != cur_shard_root:',
              'if False:',
              "gs-symbol-store-selftest"),
        Mutant("M127", "symstore", "scripts/gs-symbol-store.py", "stale_global_root_cas",
              "Bypass expected_root global CAS check",
              'if expected_root is not None and expected_root != cur_root:',
              'if False:',
              "gs-symbol-store-selftest"),
        Mutant("M128", "symstore", "scripts/gs-symbol-store.py", "conflict_divergent",
              "Bypass ERR_CONFLICT_DIVERGENT check on divergent patch",
              'if base_sym_hash != 0 and cur_sym_h != 0:\n                    raise StoreError(\n                        ERR_CONFLICT_DIVERGENT,',
              'if False:\n                    raise StoreError(\n                        ERR_CONFLICT_DIVERGENT,',
              "gs-symbol-store-selftest"),
        Mutant("M129", "symstore", "scripts/gs-symbol-store.py", "idempotent_dup_patch",
              "Disable idempotent duplicate patch fast return",
              'elif cur_sym_h == new_sym_h:',
              'elif False:',
              "gs-symbol-store-selftest"),
        Mutant("M130", "symstore", "scripts/gs-symbol-store.py", "effect_widen_guard",
              "Bypass ERR_EFFECT_WIDEN check",
              'if prev_eff_mask is not None and (eff_mask & ~prev_eff_mask) != 0:',
              'if False:',
              "gs-symbol-store-selftest"),
        Mutant("M131", "symstore", "scripts/gs-symbol-store.py", "cycle_self_edge",
              "Bypass self-edge ERR_CYCLE check",
              'if sym_id in edge_dsts:',
              'if False:',
              "gs-symbol-store-selftest"),
        Mutant("M132", "symstore", "scripts/gs-symbol-store.py", "epoch_overlay_seq",
              "Skip seq+1 shard head overlay in load_effective_dag",
              'if head["seq"] > shard_seqs[sid] or (',
              'if head["seq"] >= shard_seqs[sid] + 2 or (',
              "gs-symbol-store-selftest"),
        Mutant("M133", "symstore", "scripts/gs-symbol-store.py", "epoch_dirty_flag",
              "Always report epoch_dirty=False in load_effective_dag",
              'return effective, (dirty_count > 0), dirty_count',
              'return effective, False, dirty_count',
              "gs-symbol-store-selftest"),
        Mutant("M134", "symstore", "scripts/gs-symbol-store.py", "epoch_snapshot_root",
              "Return GENESIS_ROOT instead of dag root in cmd_snapshot_epoch",
              'global_root = dag["root"]',
              'global_root = GENESIS_ROOT',
              "gs-symbol-store-selftest"),
        Mutant("M135", "symstore", "scripts/gs-symbol-store.py", "epoch_snapshot_seq",
              "Freeze epoch_seq at 0 in cmd_snapshot_epoch",
              'prev_ref = read_refs_main(store_root)\n        epoch_seq = (prev_ref.get("epoch_seq", 0) + 1) if prev_ref else 1\n        global_root = dag["root"]',
              'prev_ref = read_refs_main(store_root)\n        epoch_seq = 0\n        global_root = dag["root"]',
              "gs-symbol-store-selftest"),
        Mutant("M136", "symstore", "scripts/gs-symbol-store.py", "replay_txlog_truncated",
              "Drop trailing newline truncation check in cmd_replay",
              'if not raw or not raw.endswith(b"\\n"):',
              'if not raw:',
              "gs-symbol-store-selftest"),
        Mutant("M137", "symstore", "scripts/gs-symbol-store.py", "replay_txlog_monotonic",
              "Drop seq != prev_seq + 1 monotonicity check in cmd_replay",
              'if rec_prev_seq != prev_seq or seq != prev_seq + 1:',
              'if rec_prev_seq != prev_seq:',
              "gs-symbol-store-selftest"),
        Mutant("M138", "symstore", "scripts/gs-symbol-store.py", "replay_txlog_record_hash",
              "Bypass record_hash verification in cmd_replay",
              'if rec_h != expected_h:',
              'if False:',
              "gs-symbol-store-selftest"),
        Mutant("M139", "symstore", "scripts/gs-symbol-store.py", "replay_rebuild_root",
              "Return GENESIS_ROOT instead of compute_global_root in cmd_replay",
              'global_root = compute_global_root(reconstructed_roots)',
              'global_root = GENESIS_ROOT',
              "gs-symbol-store-selftest"),
        Mutant("M140", "symstore", "scripts/gs-symbol-store.py", "replay_shard_root_mismatch",
              "Bypass shard_root_mismatch verification in cmd_replay",
              'if shard_obj.get("shard_root") != new_r:',
              'if False:',
              "gs-symbol-store-selftest"),

        # ---- Domain J: integration/pkg-cli-gs/gs_pkg_cli.gs (20 mutations) ----
        Mutant("M141", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "has_dotdot_empty",
              "Allow empty path in has_dotdot (should fail closed 1)",
              'buf_byte(b, off) == 0 ? 1 : (',
              'buf_byte(b, off) == 0 ? 0 : (',
              "test-pkg-cli-contracts"),
        Mutant("M142", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "read_file_nofollow_dotdot",
              "Bypass has_dotdot rejection in read_file_nofollow",
              'has_dotdot(b, path) != 0 ? (0 - 22) : (',
              '(0 == 1) ? (0 - 22) : (',
              "test-pkg-cli-contracts"),
        Mutant("M143", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "read_file_nofollow_open_neg",
              "Swallow negative open fd in read_file_nofollow",
              'fd < 0 ? fd : (',
              'fd < 0 ? 0 : (',
              "test-pkg-cli-contracts"),
        Mutant("M144", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "validate_json_brace",
              "Drop opening brace '{' check in validate_json_object",
              '(p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (',
              '(p >= blen) ? 0 : (',
              "test-pkg-cli-contracts"),
        Mutant("M145", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "validate_json_ok_flag",
              "Relax ok == 1 check to >= 0 in validate_json_object",
              'rd64(k8, 157372) == 1 ? (',
              'rd64(k8, 157372) >= 0 ? (',
              "test-pkg-cli-contracts"),
        Mutant("M146", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "is_json_container_empty",
              "Accept empty buffer in is_json_container",
              'fn is_json_container(b:int, start_off:int, n:int) -> int =\n  n <= 0 ? 0 : (',
              'fn is_json_container(b:int, start_off:int, n:int) -> int =\n  n <= 0 ? 1 : (',
              "test-pkg-cli-contracts"),
        Mutant("M147", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "is_json_container_arr",
              "Accept non-object/non-array byte in is_json_container",
              'c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 0)',
              'c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 1)',
              "test-pkg-cli-contracts"),
        Mutant("M148", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "dir_skip_dot",
              "Count '..' as real directory entry in step_ev_dir_inner",
              '(is_dot == 1 || is_dotdot == 1) ? z0 : wr64(z0, 198072, rd64(z0, 198072) + 1)',
              '(is_dot == 1) ? z0 : wr64(z0, 198072, rd64(z0, 198072) + 1)',
              "test-pkg-cli-contracts"),
        Mutant("M149", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "dir_open_fail",
              "Return 0 instead of -1 on open failure in count_dir_entries",
              'dfd < 0 ? (0 - 1) : (',
              'dfd < 0 ? 0 : (',
              "test-pkg-cli-contracts"),
        Mutant("M150", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "work_argc4_guard",
              "Return rc=0 instead of rc=1 when wrk_cmd_with_req misses payload arg",
              'argc != 4 ? (put_e(b, 172080, 67) != 999999999 ? 1 : 1) : (',
              'argc != 4 ? (put_e(b, 172080, 67) != 999999999 ? 0 : 0) : (',
              "test-pkg-cli-contracts"),
        Mutant("M151", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "work_json_validate",
              "Bypass invalid JSON rejection in wrk_cmd_with_req",
              'validate_json_object(b, 0, sz) == 0 ? (\n          put_e(b, 172216, 61)',
              'validate_json_object(b, 0, sz) < 0 ? (\n          put_e(b, 172216, 61)',
              "test-pkg-cli-contracts"),
        Mutant("M152", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "work_key_required",
              "Bypass schema/key error rejection in wrk_cmd_with_req",
              'pr == 3 ? (put_e(b, 200000, 88) != 999999999 ? 1 : 1) : (',
              'pr == 99 ? (put_e(b, 200000, 88) != 999999999 ? 1 : 1) : (',
              "test-pkg-cli-contracts"),
        Mutant("M153", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_known_op_guard",
              "Bypass unknown op rejection in cmd_evolution_store",
              'is_ev_known_op(b) == 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (',
              'is_ev_known_op(b) < 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (',
              "test-pkg-cli-contracts"),
        Mutant("M154", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_dotdot_guard",
              "Bypass dotdot store path rejection in cmd_evolution_store",
              'has_dotdot(b, 150528) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (',
              '(0 == 1) ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (',
              "test-pkg-cli-contracts"),
        Mutant("M155", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_query_argc_cap",
              "Loosen query op argc > 5 cap in cmd_evolution_store",
              'argc > 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)',
              'argc > 9 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)',
              "test-pkg-cli-contracts"),
        Mutant("M156", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_req1_guard",
              "Loosen req1 op argc < 5 guard in cmd_evolution_store",
              '(is_ev_req1_op(b) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (',
              '(is_ev_req1_op(b) == 1 && argc < 4) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (',
              "test-pkg-cli-contracts"),
        Mutant("M157", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_pair_argc_guard",
              "Loosen pair op argc != 6 guard in cmd_evolution_store",
              '(st_eq(b, 151552, 202160) == 1 && argc != 6) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (',
              '(st_eq(b, 151552, 202160) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (',
              "test-pkg-cli-contracts"),
        Mutant("M158", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "mig_plan_validate",
              "Drop required marker check in cmd_migration_plan",
              '(validate_json_object(b, 0, sz) == 0 || find_sub(b, 0, sz, 202232, 18) == 0) ? (',
              '(validate_json_object(b, 0, sz) == 0) ? (',
              "test-pkg-cli-contracts"),
        Mutant("M159", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "mig_verify_container",
              "Bypass JSON container validation in cmd_migration_verify",
              'is_json_container(b, 262144, csz) == 0 ? (',
              'is_json_container(b, 262144, csz) < 0 ? (',
              "test-pkg-cli-contracts"),
        Mutant("M160", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "mig_verify_fail_rc",
              "Return rc=0 instead of fail-closed rc=3 in cmd_migration_verify",
              'p != 999999999 ? 3 : 3',
              'p != 999999999 ? 0 : 0',
              "test-pkg-cli-contracts"),

        # ---- Domain K: scripts/gs-run.sh + slteshka_security_engine_v102.gs (20 mutations) ----
        Mutant("M161", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_hex_len",
              "Accept short hex fingerprint in is_sha256_hex",
              '[ "${#_h}" -eq 64 ] || return 1',
              '[ "${#_h}" -ge 8 ] || return 1',
              "test-gs-run-tcfp-cache"),
        Mutant("M162", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_hex_charset",
              "Accept non-hex [g-z] chars in is_sha256_hex",
              '*[!0-9a-f]*) return 1 ;;',
              '*[!0-9a-z]*) return 1 ;;',
              "test-gs-run-tcfp-cache"),
        Mutant("M163", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_cache_version",
              "Accept arbitrary v* cache format header instead of v1",
              "'v1 '*)",
              "'v'*)",
              "test-gs-run-tcfp-cache"),
        Mutant("M164", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_corrupt_header_fail",
              "Bypass corrupt TC_FP cache header fail-closed check",
              'if ! is_sha256_hex "$_cached_fp"; then',
              'if false; then',
              "test-gs-run-tcfp-cache"),
        Mutant("M165", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_empty_manifest_fail",
              "Bypass missing manifest fail-closed check in TC_FP cache",
              'if [ -z "$_cached_mf" ]; then',
              'if false; then',
              "test-gs-run-tcfp-cache"),
        Mutant("M166", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_bad_format_fail",
              "Warn instead of failing closed on bad TC_FP cache format",
              'echo "ERR: corrupt TC_FP cache format in $TC_FP_CACHE (fail-closed)" >&2\n        return 1',
              'echo "WARN: skipping format" >&2\n        _cached_ok=0',
              "test-gs-run-tcfp-cache"),
        Mutant("M167", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_verify_mismatch_guard",
              "Bypass --verify-toolchain same-mtime mismatch guard",
              'if [ "$_cached_ok" = "1" ] && [ "$_cached_mf" = "$_live_mf" ] && [ "$_cached_fp" != "$_fresh_fp" ]; then',
              'if false; then',
              "test-gs-run-tcfp-cache"),
        Mutant("M168", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_manifest_compare",
              "Ignore live manifest drift on TC_FP cache hit",
              'if [ "$_cached_ok" = "1" ] && [ "$_cached_mf" = "$_live_mf" ]; then',
              'if [ "$_cached_ok" = "1" ]; then',
              "test-gs-run-tcfp-cache"),
        Mutant("M169", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_manifest_size",
              "Drop file size (%s) from toolchain_manifest",
              "stat -c '%n|%.9Y|%s' \"$@\" 2>/dev/null",
              "stat -c '%n|%.9Y' \"$@\" 2>/dev/null",
              "test-gs-run-tcfp-cache"),
        Mutant("M170", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_manifest_mtime",
              "Drop mtime_ns (%.9Y) from toolchain_manifest",
              "stat -c '%n|%.9Y|%s' \"$@\" 2>/dev/null",
              "stat -c '%n|%s' \"$@\" 2>/dev/null",
              "test-gs-run-tcfp-cache"),
        Mutant("M171", "gs_run_tcfp", "scripts/gs-run.sh", "batch_positional_reject",
              "Allow positional args with --batch",
              'if [ $# -gt 0 ]; then\n    echo "ERR: --batch reads space-separated decimal i64 args per line from stdin (do not pass positional args)." >&2\n    exit 2\n  fi',
              'if false; then\n    exit 2\n  fi',
              "test-gs-run-tcfp-cache"),
        Mutant("M172", "gs_run_tcfp", "scripts/gs-run.sh", "batch_skip_comments",
              "Stop skipping '#' comment lines in --batch",
              "''|'#'*) continue ;;",
              "'') continue ;;",
              "test-gs-run-tcfp-cache"),
        Mutant("M173", "gs_run_tcfp", "scripts/gs-run.sh", "batch_i64_validate",
              "Bypass is_i64 validation in --batch",
              'if ! is_i64 "$_tok"; then',
              'if false; then',
              "test-gs-run-tcfp-cache"),
        Mutant("M174", "gs_run_tcfp", "scripts/gs-run.sh", "batch_fields_empty_err",
              "Bypass empty field name rejection in --batch",
              'if [ -z "$_b_fk" ]; then',
              'if false; then',
              "test-gs-run-tcfp-cache"),
        Mutant("M175", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v86_let_prev_fanout",
              "Re-introduce 2x eager-ternary fanout in slt_v86_post",
              "  let prev = slt_v85_post(r, v26_word, quorum_word) in\n"
              "  r != 3000051 ? r :\n"
              "    (v24_word >= 4611686018427387904 ?\n"
              "      let b = slt_v86_v24_b24_b23(v24_word) in\n"
              "      (b != 0 ?\n"
              "        let e = slt_v76_enforce(quorum_word) in\n"
              "        (b >= 2 ? (e == 1 ? 4840100 : 4840101) : (e == 1 ? 4830100 : 4830101)) :\n"
              "        prev) :\n"
              "      prev);",
              "  let prev = slt_v85_post(r, v26_word, quorum_word) in\n"
              "  r != 3000051 ? r :\n"
              "    (v24_word >= 4611686018427387904 ?\n"
              "      let b = slt_v86_v24_b24_b23(v24_word) in\n"
              "      (b != 0 ?\n"
              "        let e = slt_v76_enforce(quorum_word) in\n"
              "        (b >= 2 ? (e == 1 ? 4840100 : 4840101) : (e == 1 ? 4830100 : 4830101)) :\n"
              "        slt_v85_post(r, v26_word, quorum_word)) :\n"
              "      prev);",
              "test-slteshka-sec-guard"),
        Mutant("M176", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_let_prev_fanout",
              "Re-introduce 2x eager-ternary fanout in slt_v102_post",
              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\n"
              "  r != 3000051 ? r :\n"
              "    (v22_word >= 6917529027641081856 ?\n"
              "      let b = slt_v102_v22_b10_b9(v22_word) in\n"
              "      (b != 0 ?\n"
              "        let e = slt_v76_enforce(quorum_word) in\n"
              "        (b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101)) :\n"
              "        prev) :\n"
              "      prev);",
              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\n"
              "  r != 3000051 ? r :\n"
              "    (v22_word >= 6917529027641081856 ?\n"
              "      let b = slt_v102_v22_b10_b9(v22_word) in\n"
              "      (b != 0 ?\n"
              "        let e = slt_v76_enforce(quorum_word) in\n"
              "        (b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101)) :\n"
              "        slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word)) :\n"
              "      prev);",
              "test-slteshka-sec-guard"),
        Mutant("M177", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_neg_sentinel",
              "Drop v26_word < 0 guard in slteshka_security_engine_v102",
              "(v22_word < 0 || v24_word < 0 || v26_word < 0) ? 99000 :\n    slt_v102_post(",
              "(v22_word < 0 || v24_word < 0) ? 99000 :\n    slt_v102_post(",
              "test-slteshka-sec-guard"),
        Mutant("M178", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_early_guard",
              "Return prev instead of r on early guard in slt_v102_post",
              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\n  r != 3000051 ? r :",
              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\n  r != 3000051 ? prev :",
              "test-slteshka-sec-guard"),
        Mutant("M179", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_enforce_bit",
              "Collapse enforce bit 5160101 -> 5160100 in slt_v102_post",
              '(b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101))',
              '(b >= 2 ? (e == 1 ? 5160100 : 5160100) : (e == 1 ? 5150100 : 5150101))',
              "test-slteshka-sec-guard"),
        Mutant("M180", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_strip_v22",
              "Pass unstripped v22_word to base engine in slteshka_security_engine_v102",
              'slt_v102_strip_v22(v22_word),',
              'v22_word,',
              "test-slteshka-sec-guard"),
        # ---- Domain L: std/session_loop.gs (7) + src/selfhost/record-emitter.gs (7) + gs_symstore_engine.gs (6) ----
        Mutant('M181', 'session_loop', 'std/session_loop.gs', 'sloop_hdr_slot_count',
              'Bypass slot_count check in sloop_hdr_ok',
              '  (sc == expected_slots && fl == expected_flags) ? 1 : 0;',
              '  (fl == expected_flags) ? 1 : 0;',
              'verify-session-loop-mut'),
        Mutant('M182', 'session_loop', 'std/session_loop.gs', 'sloop_hdr_flags',
              'Bypass flags check in sloop_hdr_ok',
              '  (sc == expected_slots && fl == expected_flags) ? 1 : 0;',
              '  (sc == expected_slots) ? 1 : 0;',
              'verify-session-loop-mut'),
        Mutant('M183', 'session_loop', 'std/session_loop.gs', 'sloop_read_exact_clean_eof',
              'Return error (-1) instead of clean EOF (0) on first==0 in sloop_read_exact',
              '  (first == 0 ? 0 :',
              '  (first == 0 ? (0 - 1) :',
              'verify-session-loop-mut'),
        Mutant('M184', 'session_loop', 'std/session_loop.gs', 'sloop_read_exact_trunc_eof',
              'Accept truncated EOF as full frame (1) in sloop_read_exact',
              '  err != 0 ? (0 - 1) : (got == want ? 1 : (0 - 1)))));',
              '  err != 0 ? (0 - 1) : (got == want ? 1 : 0)))));',
              'verify-session-loop-mut'),
        Mutant('M185', 'session_loop', 'std/session_loop.gs', 'sloop_read_step_accum',
              'Drop byte count accumulation (+ n) in sloop_read_step partial I/O loop',
              '  sloop_wr64(c, 24, got + n);',
              '  sloop_wr64(c, 24, got);',
              'verify-session-loop-mut'),
        Mutant('M186', 'session_loop', 'std/session_loop.gs', 'sloop_write_exact_err',
              'Return success (0) on write error (first <= 0) in sloop_write_exact',
              '  (first <= 0 ? (0 - 1) :',
              '  (first <= 0 ? 0 :',
              'verify-session-loop-mut'),
        Mutant('M187', 'session_loop', 'std/session_loop.gs', 'sloop_exit_code_eof',
              'Return rc=1 instead of rc=0 on clean EOF stop_code==1 in sloop_exit_code',
              '  stop_code == 1 ? 0 : stop_code;',
              '  stop_code == 1 ? 1 : stop_code;',
              'verify-session-loop-mut'),
        Mutant('M188', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_tref_cap_8_regression',
              'Regress rs_tref from rs_hop256 back to 8-hop cap rs_hop4(rs_hop4)',
              '  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;',
              '  op>=4&&op<=5 ? rs_hop4(g,rs_hop4(g,ref,count),count) : ref;',
              'verify-rs-hop256-mut'),
        Mutant('M189', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_tref_cap_4_regression',
              'Regress rs_tref from rs_hop256 to 4-hop rs_hop4',
              '  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;',
              '  op>=4&&op<=5 ? rs_hop4(g,ref,count) : ref;',
              'verify-rs-hop256-mut'),
        Mutant('M190', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_tref_cap_1_regression',
              'Regress rs_tref from rs_hop256 to 1-hop rs_hop',
              '  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;',
              '  op>=4&&op<=5 ? rs_hop(g,ref,count) : ref;',
              'verify-rs-hop256-mut'),
        Mutant('M191', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_hop4_no_hop',
              'Disable hopping in rs_hop4 (return r immediately)',
              'fn rs_hop4(g:ints,r:int,c:int) -> int =\n  let r1=rs_hop(g,r,c) in r1==r ? r :',
              'fn rs_hop4(g:ints,r:int,c:int) -> int =\n  let r1=rs_hop(g,r,c) in r1==r ? r : r;\nfn _rs_hop4_unused(g:ints,r:int,c:int) -> int =\n  let r1=rs_hop(g,r,c) in r1==r ? r :',
              'verify-rs-hop256-mut'),
        Mutant('M192', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_hop_disable',
              'Return r instead of trampoline target rs_tok(g,r+1,3) in rs_hop',
              '  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? rs_tok(g,r+1,3) : r;',
              '  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? r : r;',
              'verify-rs-hop256-mut'),
        Mutant('M193', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_hop_wrong_next_op',
              'Match op==5 instead of op==4 for trampoline target in rs_hop',
              '  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? rs_tok(g,r+1,3) : r;',
              '  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==5 ? rs_tok(g,r+1,3) : r;',
              'verify-rs-hop256-mut'),
        Mutant('M194', 'record_emitter', 'src/selfhost/record-emitter.gs', 'rs_tref_disable_op4',
              'Disable rs_hop256 for op==4 (jz) in rs_tref',
              '  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;',
              '  op>=5&&op<=5 ? rs_hop256(g,ref,count) : ref;',
              'verify-rs-hop256-mut'),
        Mutant('M195', 'symstore_incr', 'tools/gs-symbol-store/gs_symstore_engine.gs', 'sarr_bubble_left_cmp',
              'Flip sort comparison (a <= cur -> a >= cur) in sarr_bubble_left',
              '    a <= cur ?\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\n      (let z = wr64(b, base + (idx - 1) * 8, cur) + wr64(b, base + idx * 8, a) + wr64(b, 496, idx - 1) in',
              '    a >= cur ?\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\n      (let z = wr64(b, base + (idx - 1) * 8, cur) + wr64(b, base + idx * 8, a) + wr64(b, 496, idx - 1) in',
              'verify-symstore-incr-mut'),
        Mutant('M196', 'symstore_incr', 'tools/gs-symbol-store/gs_symstore_engine.gs', 'sarr_bubble_right_cmp',
              'Flip sort comparison (cur <= nxt -> cur >= nxt) in sarr_bubble_right',
              '    cur <= nxt ?\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\n      (let z = wr64(b, base + idx * 8, nxt) + wr64(b, base + (idx + 1) * 8, cur) + wr64(b, 496, idx + 1) in',
              '    cur >= nxt ?\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\n      (let z = wr64(b, base + idx * 8, nxt) + wr64(b, base + (idx + 1) * 8, cur) + wr64(b, 496, idx + 1) in',
              'verify-symstore-incr-mut'),
        Mutant('M197', 'symstore_incr', 'tools/gs-symbol-store/gs_symstore_engine.gs', 'sarr_find_old_noop',
              'Keep old_h (480) instead of writing new_h (488) in sarr_find_old',
              '     (let z = wr64(b, base + i * 8, rd64(b, 488)) + wr64(b, 496, i) + wr64(b, 504, 1) in',
              '     (let z = wr64(b, base + i * 8, rd64(b, 480)) + wr64(b, 496, i) + wr64(b, 504, 1) in',
              'verify-symstore-incr-mut'),
        Mutant('M198', 'symstore_incr', 'tools/gs-symbol-store/gs_symstore_engine.gs', 'sarr_incr_new_cnt',
              'Drop +1 count increment on insert in compute_shard_root_incr',
              '   let cnt = is_new != 0 ? old_cnt + 1 : old_cnt in',
              '   let cnt = old_cnt in',
              'verify-symstore-incr-mut'),
        Mutant('M199', 'symstore_incr', 'tools/gs-symbol-store/gs_symstore_engine.gs', 'sarr_incr_dir_flip',
              'Flip bubble direction (new_h < old_h -> new_h > old_h) in compute_shard_root_incr',
              '          (new_h < old_h ?\n            (pos > 0 ? iterate(sarr_bubble_left, pos, bf) : bf) :',
              '          (new_h > old_h ?\n            (pos > 0 ? iterate(sarr_bubble_left, pos, bf) : bf) :',
              'verify-symstore-incr-mut'),
        Mutant('M200', 'symstore_incr', 'tools/gs-symbol-store/gs_symstore_engine.gs', 'sarr_incr_cnt1_skip',
              'Return GENESIS (1) instead of single hash when cnt==1 in compute_shard_root_incr',
              '   (cnt == 1 ? rd64(b1, base) :',
              '   (cnt == 1 ? 1 :',
              'verify-symstore-incr-mut'),
        # ---- Domain M: scripts/gs_mini_lower.py (6 mutations) ----
        Mutant('M201', 'gs_mini_lower', 'scripts/gs_mini_lower.py', 'uleb128_neg_guard',
              'Return empty bytes instead of raising LowerError on negative uleb128',
              '    if val < 0:\n        raise LowerError(f"negative uleb128: {val}")',
              '    if val < 0:\n        return b""',
              'test-multiarch-gs-lower'),
        Mutant('M202', 'gs_mini_lower', 'scripts/gs_mini_lower.py', 'uleb128_cont_bit',
              'Corrupt ULEB128 continuation bit (0x80 -> 0x40)',
              '            out.append(b | 0x80)',
              '            out.append(b | 0x40)',
              'test-multiarch-gs-lower'),
        Mutant('M203', 'gs_mini_lower', 'scripts/gs_mini_lower.py', 'sleb128_sign_bit',
              'Corrupt SLEB128 sign extension bit (0x40 -> 0x20)',
              '        if (val == 0 and (byte & 0x40) == 0) or (val == -1 and (byte & 0x40) != 0):',
              '        if (val == 0 and (byte & 0x20) == 0) or (val == -1 and (byte & 0x20) != 0):',
              'test-multiarch-gs-lower'),
        Mutant('M204', 'gs_mini_lower', 'scripts/gs_mini_lower.py', 'empty_module_guard',
              'Disable empty .gs module fail-closed check',
              '        if not fns:\n            raise LowerError("empty .gs module: expected at least one fn")',
              '        if False:\n            raise LowerError("empty .gs module: expected at least one fn")',
              'test-multiarch-gs-lower'),
        Mutant('M205', 'gs_mini_lower', 'scripts/gs_mini_lower.py', 'unterminated_block_guard',
              'Return partial block instead of raising LowerError on EOF',
              '            if t.kind == "EOF":\n                raise LowerError("unterminated block \'{\'")',
              '            if t.kind == "EOF":\n                return stmts',
              'test-multiarch-gs-lower'),
        Mutant('M206', 'gs_mini_lower', 'scripts/gs_mini_lower.py', 'parse_mut_kw_skip',
              'Drop mut keyword handling in let declarations',
              '                if self.peek().kind == "KW" and self.peek().val == "mut":',
              '                if False:',
              'test-multiarch-gs-lower'),
        # ---- Domain M: scripts/frame_session_pool.py (6 mutations) ----
        Mutant('M207', 'frame_session_pool', 'scripts/frame_session_pool.py', 'sha256_mismatch_guard',
              'Bypass binary SHA-256 verification check',
              '    if actual != expected_sha256.lower():',
              '    if False:',
              'verify-frame-session-pool-mut'),
        Mutant('M208', 'frame_session_pool', 'scripts/frame_session_pool.py', 'frame_len_guard',
              'Allow oversized frames (!= -> <)',
              '    if len(frame) != expected_len:',
              '    if len(frame) < expected_len:',
              'verify-frame-session-pool-mut'),
        Mutant('M209', 'frame_session_pool', 'scripts/frame_session_pool.py', 'frame_slots_guard',
              'Bypass slot_count mismatch check',
              '    if slot_count != expected_slots:',
              '    if False:',
              'verify-frame-session-pool-mut'),
        Mutant('M210', 'frame_session_pool', 'scripts/frame_session_pool.py', 'frame_flags_guard',
              'Bypass frame flags mismatch check',
              '    if flags != expected_flags:',
              '    if False:',
              'verify-frame-session-pool-mut'),
        Mutant('M211', 'frame_session_pool', 'scripts/frame_session_pool.py', 'read_timeout_guard',
              'Bypass deadline check in _read_exact',
              'def _read_exact(fd: int, n: int, deadline: float) -> bytes:\n    buf = bytearray()\n    while len(buf) < n:\n        rem = deadline - time.monotonic()\n        if rem <= 0:',
              'def _read_exact(fd: int, n: int, deadline: float) -> bytes:\n    buf = bytearray()\n    while len(buf) < n:\n        rem = deadline - time.monotonic()\n        if False:',
              'verify-frame-session-pool-mut'),
        Mutant('M212', 'frame_session_pool', 'scripts/frame_session_pool.py', 'eof_short_read_guard',
              'Disable EOF detection on short read in _read_exact',
              '        if not chunk:\n            raise EOFError(',
              '        if len(chunk) < 0:\n            raise EOFError(',
              'verify-frame-session-pool-mut'),
    ]


def _git_show_bytes(rel: str) -> bytes | None:
    proc = subprocess.run(
        ["git", "show", f"{GIT_REF}:{rel}"],
        cwd=str(ROOT),
        capture_output=True,
    )
    if proc.returncode == 0:
        return proc.stdout
    return None


def _materialize_file_from_ref(iso: Path, rel: str) -> None:
    if GIT_REF.upper() == "WORKTREE":
        return
    dest = iso / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.is_symlink() or dest.exists():
        dest.unlink()
    data = _git_show_bytes(rel)
    if data is not None:
        dest.write_bytes(data)
    else:
        src = ROOT / rel
        if src.is_file():
            shutil.copy2(src, dest)
    # Preserve executable bit when present on disk
    src = ROOT / rel
    if src.is_file() and os.access(src, os.X_OK):
        os.chmod(dest, 0o755)


def _make_isolated_root(tmp_parent: Path, copy_dirs: set[str], ref_files: list[str]) -> Path:
    iso = tmp_parent / "repo"
    iso.mkdir()
    for item in ROOT.iterdir():
        dest = iso / item.name
        if item.name in copy_dirs:
            shutil.copytree(item, dest, symlinks=True)
        else:
            dest.symlink_to(item)
    for rel in ref_files:
        _materialize_file_from_ref(iso, rel)
    # Remove stale pre-move copies in iso/std/ when materializing from a git ref
    if GIT_REF.upper() != "WORKTREE" and (iso / "std").is_dir() and not (iso / "std").is_symlink():
        for moved in (
            "office_exact_contract.gs",
            "office_2048_contract.gs",
            "greenchat_e2e_contract.gs",
            "slteshka_e2e_contract.gs",
            "frame_abi_triad_verifier.gs",
        ):
            stale = iso / "std" / moved
            if stale.exists() or stale.is_symlink():
                stale.unlink()
    # Ensure E2E scripts resolve ROOT relative to the isolated copy
    for rel_e2e in (
        "scripts/test-office-2048-e2e.py",
        "scripts/test-greenchat-e2e.py",
        "scripts/test-slteshka-e2e.py",
        "scripts/verify-e2e-triad.py",
    ):
        e2e = iso / rel_e2e
        if e2e.is_file() and not e2e.is_symlink():
            txt = e2e.read_text(encoding="utf-8")
            old_root = 'ROOT = Path("/srv/projects/gs-code")'
            if old_root in txt:
                e2e.write_text(txt.replace(old_root, "ROOT = Path(__file__).resolve().parent.parent", 1), encoding="utf-8")
    # Isolate REPO and GS_RUN_SRC in scripts/test-gs-run-tcfp-cache.py
    tcfp = iso / "scripts" / "test-gs-run-tcfp-cache.py"
    if tcfp.is_file() and not tcfp.is_symlink():
        txt = tcfp.read_text(encoding="utf-8")
        txt = txt.replace('REPO = Path("/srv/projects/gs-code")', 'REPO = Path(__file__).resolve().parent.parent', 1)
        txt = txt.replace('GS_RUN_SRC = Path("/tmp/gs_tcfp_patch/gs-run.sh")', 'GS_RUN_SRC = REPO / "scripts" / "gs-run.sh"', 1)
        tcfp.write_text(txt, encoding="utf-8")
    # Isolate ELF_A/ELF_B in scripts/test-std-office-exact-contract.py to avoid shared /tmp/ races
    oec = iso / "scripts" / "test-std-office-exact-contract.py"
    if oec.is_file() and not oec.is_symlink():
        txt = oec.read_text(encoding="utf-8")
        old_a = 'ELF_A = Path("/tmp/gs_office_exact_contract_a.elf")'
        old_b = 'ELF_B = Path("/tmp/gs_office_exact_contract_b.elf")'
        if old_a in txt and old_b in txt:
            txt = txt.replace(old_a, f'ELF_A = Path({str(tmp_parent / "oec_a.elf")!r})', 1)
            txt = txt.replace(old_b, f'ELF_B = Path({str(tmp_parent / "oec_b.elf")!r})', 1)
            oec.write_text(txt, encoding="utf-8")
    return iso


def _apply_json_mutator(path: Path, kind: str) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    checks = data["checks"]
    if kind == "dup_id":
        match = next(c for c in checks if c.get("id") == "test-std-schema")
        checks.append(dict(match))
    elif kind == "drop_field":
        for c in checks:
            if c.get("id") == "pkg-cli-test":
                c.pop("real_failures", None)
                break
    elif kind == "bad_input":
        for c in checks:
            if c.get("id") == "test-std-office-exact-contract":
                c["inputs"] = list(c["inputs"]) + ["std/nonexistent_mutant.gs"]
                break
    elif kind == "drop_check":
        data["checks"] = [c for c in checks if c.get("id") != "test-std-office-exact-contract"]
    elif kind == "bad_tool":
        for c in checks:
            if c.get("id") == "driver-p3":
                c["tool"] = "scripts/missing_tool_mutant.elf"
                break
    else:
        raise ValueError(f"unknown json mutator: {kind}")
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


_SESSION_LOOP_RUNNER = '\nimport os, struct, subprocess, sys, tempfile, time\nfrom pathlib import Path\n\niso = Path(sys.argv[1])\ndriver = iso / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"\nsess_lib = iso / "std" / "session_loop.gs"\ngame_gs = iso / "examples" / "universal-game-exam" / "game_session.gs"\ngame_core = iso / "examples" / "universal-game-exam" / "game_core.elf"\n\nwith tempfile.TemporaryDirectory(prefix="gs_mut_sloop_") as td:\n    bundle = Path(td) / "bundle.gs"\n    bundle.write_bytes(sess_lib.read_bytes() + game_gs.read_bytes())\n    elf = Path(td) / "sess.elf"\n    res = subprocess.run(\n        [str(driver), "--det-compile", str(bundle), str(elf), "--cli", "--no-isolate"],\n        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,\n        env={"PATH": "/usr/bin:/bin"},\n    )\n    assert res.returncode == 0, f"compile failed: {res.stderr} {res.stdout}"\n    os.chmod(elf, 0o755)\n    r = subprocess.run([str(elf)], input=b"", stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\n    assert r.returncode == 0, f"clean_eof rc={r.returncode} != 0"\n    r = subprocess.run([str(elf)], input=b"\\x40\\x00\\x00\\x00", stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\n    assert r.returncode == 2, f"trunc_hdr rc={r.returncode} != 2"\n    r = subprocess.run([str(elf)], input=struct.pack("<II", 64, 0) + b"\\x00" * 100, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\n    assert r.returncode == 2, f"trunc_payload rc={r.returncode} != 2"\n    r = subprocess.run([str(elf)], input=struct.pack("<II", 63, 0), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\n    assert r.returncode == 3, f"bad_slot_count rc={r.returncode} != 3"\n    r = subprocess.run([str(elf)], input=struct.pack("<II", 64, 1), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\n    assert r.returncode == 3, f"bad_flags rc={r.returncode} != 3"\n    req = [0] * 64\n    req[0] = 3\n    cold = subprocess.run([str(game_core)], input=struct.pack("<II64i", 64, 0, *req), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, check=True)\n    raw_req = struct.pack("<II64i", 64, 0, *req)\n    proc = subprocess.Popen([str(elf)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={})\n    try:\n        proc.stdin.write(raw_req[:3]); proc.stdin.flush(); time.sleep(0.01)\n        proc.stdin.write(raw_req[3:11]); proc.stdin.flush(); time.sleep(0.01)\n        proc.stdin.write(raw_req[11:]); proc.stdin.flush()\n        import select\n        out = b""\n        deadline = time.monotonic() + 3.0\n        while len(out) < 256:\n            rem = deadline - time.monotonic()\n            assert rem > 0, f"partial_io timeout: {len(out)}/256"\n            rdy, _, _ = select.select([proc.stdout], [], [], rem)\n            assert rdy, f"partial_io timeout: {len(out)}/256"\n            ch = os.read(proc.stdout.fileno(), 256 - len(out))\n            assert ch, f"short read: {len(out)}/256"\n            out += ch\n        assert out == cold.stdout, "partial_io parity mismatch"\n        proc.stdin.close()\n        assert proc.wait(timeout=5) == 0, f"partial_io exit rc={proc.returncode}"\n    finally:\n        if proc.poll() is None:\n            proc.kill()\n    if Path("/dev/full").exists():\n        with open("/dev/full", "wb") as df:\n            r = subprocess.run([str(elf)], input=raw_req, stdout=df, stderr=subprocess.PIPE, env={}, timeout=5)\n        assert r.returncode == 4, f"write_err rc={r.returncode} != 4"\nprint("SESSION_LOOP_MUT_PASS")\n'
_SYMSTORE_INCR_RUNNER = '\nimport os, subprocess, sys, tempfile\nfrom pathlib import Path\n\niso = Path(sys.argv[1])\nseed = iso / "bootstrap" / "gs-seed.x86_64.elf"\nsrc = iso / "tools" / "gs-symbol-store" / "gs_symstore_engine.gs"\nHASH_MOD = 2147483647\nHASH_MUL = 65599\n\ndef norm_hash(x):\n    r = x % HASH_MOD\n    return r + HASH_MOD if r < 0 else r\n\ndef mix_step(acc, val):\n    return norm_hash((norm_hash(acc) * HASH_MUL) + norm_hash(val) + 17)\n\ndef combine_pair(a, b):\n    a, b = norm_hash(a), norm_hash(b)\n    lo, hi = (a, b) if a <= b else (b, a)\n    h = mix_step(mix_step(911382323, lo), hi)\n    return 1 if h == 0 else h\n\ndef ref_shard_root(vals):\n    if not vals:\n        return 1\n    s = sorted(vals)\n    acc = s[0]\n    for v in s[1:]:\n        acc = combine_pair(acc, v)\n    return acc\n\nwith tempfile.TemporaryDirectory(prefix="gs_mut_symi_") as td:\n    elf = Path(td) / "engine.elf"\n    res = subprocess.run(\n        [str(seed), "--det-compile", str(src), str(elf), "--cli", "--no-isolate"],\n        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,\n        env={"PATH": "/usr/bin:/bin"},\n    )\n    assert res.returncode == 0, f"compile failed: {res.stderr} {res.stdout}"\n    os.chmod(elf, 0o755)\n    st = subprocess.run([str(elf), "--self-test"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)\n    assert st.returncode == 0 and "PASS 7" in st.stdout, f"selftest failed rc={st.returncode} out={st.stdout}"\n    store = Path(td) / "store"\n    proc = subprocess.Popen([str(elf), "serve", str(store)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)\n    try:\n        def patch(sym_id, body_hash):\n            line = f"PATCH {sym_id} 1 101 1 1 {body_hash} -1 -1 -1 -1 {1000 + sym_id + body_hash} 0\\n"\n            proc.stdin.write(line); proc.stdin.flush()\n            resp = proc.stdout.readline().strip().split()\n            assert resp and resp[0] == "OK", f"PATCH failed: {resp}"\n            return int(resp[4]), int(resp[5])\n        syms = {}\n        for sid_sym, bh in [(0, 9000), (64, 100), (128, 5000), (192, 50)]:\n            sroot, sh = patch(sid_sym, bh)\n            syms[sid_sym] = sh\n            exp = ref_shard_root(list(syms.values()))\n            assert sroot == exp, f"insert sym={sid_sym}: got sroot={sroot} exp={exp}"\n        sroot, sh = patch(128, 1)\n        syms[128] = sh\n        assert sroot == ref_shard_root(list(syms.values())), "update_left mismatch"\n        sroot, sh = patch(192, 999999)\n        syms[192] = sh\n        assert sroot == ref_shard_root(list(syms.values())), "update_right mismatch"\n        proc.stdin.write("REPLAY 1\\n"); proc.stdin.flush()\n        rr = proc.stdout.readline().strip().split()\n        assert rr and rr[0] == "OK", f"REPLAY failed: {rr}"\n        proc.stdin.close()\n        assert proc.wait(timeout=10) == 0\n    finally:\n        if proc.poll() is None:\n            proc.kill()\nprint("SYMSTORE_INCR_MUT_PASS")\n'

_GS_MINI_LOWER_RUNNER = r"""
import sys
from pathlib import Path
iso = Path(sys.argv[1])
sys.path.insert(0, str(iso / "scripts"))
import gs_mini_lower as gml

# 1. negative uleb128 guard
try:
    gml.encode_uleb128(-1)
    raise AssertionError("encode_uleb128(-1) must raise LowerError")
except gml.LowerError:
    pass

# 2. uleb128 continuation bit
assert gml.encode_uleb128(128) == bytes([0x80, 0x01]), f"uleb(128)={gml.encode_uleb128(128)!r}"

# 3. canonical sleb128 sign bit
assert gml.encode_sleb128(63) == bytes([0x3F]), f"sleb(63)={gml.encode_sleb128(63)!r}"
assert gml.encode_sleb128(64) == bytes([0xC0, 0x00]), f"sleb(64)={gml.encode_sleb128(64)!r}"
assert gml.encode_sleb128(-1) == bytes([0x7F]), f"sleb(-1)={gml.encode_sleb128(-1)!r}"
assert gml.encode_sleb128(-64) == bytes([0x40]), f"sleb(-64)={gml.encode_sleb128(-64)!r}"

# 4. empty module & unterminated block fail-closed guards
for label, src in [("empty_module", ""), ("unterminated_block", "fn f() -> int { return 1;")]:
    try:
        gml._Parser(gml.tokenize(src)).parse_module()
        raise AssertionError(f"{label} must raise LowerError")
    except gml.LowerError:
        pass

# 5. let mut parsing succeeds
fns = gml._Parser(gml.tokenize("fn f(n: int) -> int { let mut x: int = n; x = x + 1; return x; }")).parse_module()
assert len(fns) == 1 and fns[0].name == "f"
print("GS_MINI_LOWER_MUT_OK")
"""

_FRAME_POOL_RUNNER = r"""
import os, struct, sys, tempfile, time
from pathlib import Path
iso = Path(sys.argv[1])
sys.path.insert(0, str(iso / "scripts"))
import frame_session_pool as fsp

with tempfile.NamedTemporaryFile(delete=False) as tf:
    tf.write(b"payload")
    tp = Path(tf.name)
try:
    try:
        fsp.verify_binary_sha256(tp, "0" * 64)
        raise AssertionError("sha256 mismatch did not raise BinaryIntegrityError")
    except fsp.BinaryIntegrityError:
        pass
finally:
    tp.unlink(missing_ok=True)

good = struct.pack("<IIii", 2, 0, 10, 20)
fsp.validate_frame(good, 2, 0)
for name, buf, slots, flags in [
    ("oversized", good + b"\x00", 2, 0),
    ("bad_slots", struct.pack("<IIii", 3, 0, 10, 20), 2, 0),
    ("bad_flags", struct.pack("<IIii", 2, 1, 10, 20), 2, 0),
]:
    try:
        fsp.validate_frame(buf, slots, flags)
        raise AssertionError(f"{name} did not raise FrameProtocolError")
    except fsp.FrameProtocolError:
        pass

r_fd, w_fd = os.pipe()
try:
    try:
        fsp._read_exact(r_fd, 4, time.monotonic() - 1.0)
        raise AssertionError("expired deadline did not raise FrameTimeoutError")
    except fsp.FrameTimeoutError:
        pass
    os.write(w_fd, b"ab")
    os.close(w_fd)
    w_fd = -1
    try:
        fsp._read_exact(r_fd, 4, time.monotonic() + 2.0)
        raise AssertionError("short EOF did not raise EOFError")
    except EOFError:
        pass
finally:
    if w_fd >= 0:
        os.close(w_fd)
    os.close(r_fd)
print("FRAME_POOL_MUT_OK")
"""


def _run_check(iso: Path, check_id: str) -> subprocess.CompletedProcess[str]:
    if check_id == "test-std-office-exact-contract":
        cmd = ["python3", "scripts/test-std-office-exact-contract.py"]
    elif check_id == "test-office-2048-e2e":
        cmd = ["python3", "scripts/test-office-2048-e2e.py"]
    elif check_id == "mandatory-catalog-validate":
        cmd = ["python3", "scripts/verify-mandatory-catalog.py"]
    elif check_id == "mandatory-catalog-selftest":
        cmd = ["python3", "scripts/verify-mandatory-catalog.py", "--self-test"]
    elif check_id == "test-greenchat-e2e":
        cmd = ["python3", "scripts/test-greenchat-e2e.py"]
    elif check_id == "test-slteshka-e2e":
        cmd = ["python3", "scripts/test-slteshka-e2e.py"]
    elif check_id == "test-phase4-prc1-replay":
        cmd = ["python3", "scripts/test-phase4-prc1-replay.py"]
    elif check_id == "local-activation-selftest":
        cmd = ["python3", "scripts/gs-local-activate.py", "--self-test"]
    elif check_id == "verify-e2e-triad":
        cmd = ["python3", "scripts/verify-e2e-triad.py", "--cache-dir", str(iso.parent / "triad_cache")]
    elif check_id == "gs-symbol-store-selftest":
        cmd = ["python3", "scripts/gs-symbol-store.py", "--self-test"]
    elif check_id == "test-pkg-cli-contracts":
        cmd = ["python3", "scripts/test-pkg-cli-contracts.py"]
    elif check_id == "test-gs-run-tcfp-cache":
        cmd = ["python3", "scripts/test-gs-run-tcfp-cache.py"]
    elif check_id == "test-slteshka-sec-guard":
        cmd = ["scripts/pure-gs/gs_test_slteshka_sec_guard.elf"]
    elif check_id == "verify-session-loop-mut":
        cmd = ["python3", "-c", _SESSION_LOOP_RUNNER, str(iso)]
    elif check_id == "verify-rs-hop256-mut":
        cmd = ["python3", "scripts/verify-ternary-and-chain.py"]
    elif check_id == "verify-symstore-incr-mut":
        cmd = ["python3", "-c", _SYMSTORE_INCR_RUNNER, str(iso)]
    elif check_id == "test-multiarch-gs-lower":
        cmd = ["python3", "-c", _GS_MINI_LOWER_RUNNER, str(iso)]
    elif check_id == "verify-frame-session-pool-mut":
        cmd = ["python3", "-c", _FRAME_POOL_RUNNER, str(iso)]
    else:
        raise ValueError(f"unknown check_id: {check_id}")
    return subprocess.run(cmd, cwd=str(iso), capture_output=True, text=True, timeout=120)


def _run_single_mutant(m: Mutant) -> dict:
    t0 = time.monotonic()
    copy_dirs = {m.target_rel.split("/", 1)[0]}
    ref_files = [m.target_rel]
    if m.check_id == "test-office-2048-e2e":
        copy_dirs.update({"scripts", "std"})
        ref_files.append("scripts/test-office-2048-e2e.py")
        ref_files.append("std/frame_abi_contract_core.gs")
    elif m.check_id == "test-std-office-exact-contract":
        copy_dirs.add("scripts")
        ref_files.append("scripts/test-std-office-exact-contract.py")
    elif m.check_id == "mandatory-catalog-validate":
        copy_dirs.add("scripts")
        ref_files.append("scripts/verify-mandatory-catalog.py")
    elif m.check_id == "test-greenchat-e2e":
        copy_dirs.update({"scripts", "std"})
        ref_files.append("scripts/test-greenchat-e2e.py")
        ref_files.append("std/frame_abi_contract_core.gs")
    elif m.check_id == "test-slteshka-e2e":
        copy_dirs.update({"scripts", "std"})
        ref_files.append("scripts/test-slteshka-e2e.py")
        ref_files.append("std/frame_abi_contract_core.gs")
    elif m.check_id == "test-phase4-prc1-replay":
        copy_dirs.add("scripts")
        ref_files.extend(["scripts/test-phase4-prc1-replay.py", "scripts/gs-arena-runner.py"])
    elif m.check_id == "local-activation-selftest":
        copy_dirs.add("scripts")
    elif m.check_id == "verify-e2e-triad":
        copy_dirs.update({"scripts", "std"})
        ref_files.append("scripts/verify-e2e-triad.py")
        ref_files.append("std/frame_abi_contract_core.gs")
        ref_files.extend([
            "integration/e2e-contracts/office_2048_contract.gs",
            "integration/e2e-contracts/greenchat_e2e_contract.gs",
            "integration/e2e-contracts/slteshka_e2e_contract.gs",
        ])
    elif m.check_id == "gs-symbol-store-selftest":
        copy_dirs.add("scripts")
    elif m.check_id == "test-pkg-cli-contracts":
        copy_dirs.update({"scripts", "integration"})
        ref_files.append("scripts/test-pkg-cli-contracts.py")
    elif m.check_id == "test-gs-run-tcfp-cache":
        copy_dirs.add("scripts")
        ref_files.append("scripts/test-gs-run-tcfp-cache.py")
    elif m.check_id == "test-slteshka-sec-guard":
        copy_dirs.update({"scripts", "integration"})
        ref_files.append("scripts/pure-gs/gs_test_slteshka_sec_guard.gs")
    elif m.check_id == "verify-session-loop-mut":
        copy_dirs.update({"std", "examples"})
        ref_files.append("examples/universal-game-exam/game_session.gs")
    elif m.check_id == "verify-rs-hop256-mut":
        copy_dirs.update({"src", "scripts"})
        ref_files.append("scripts/verify-ternary-and-chain.py")
    elif m.check_id == "verify-symstore-incr-mut":
        copy_dirs.add("tools")
    elif m.check_id == "test-multiarch-gs-lower":
        copy_dirs.update({"scripts", "ci"})
        ref_files.extend(["scripts/test-multiarch-gs-lower.py", "scripts/gs-target-emit.py", "ci/platform-capabilities.json"])
    elif m.check_id == "verify-frame-session-pool-mut":
        copy_dirs.add("scripts")

    with tempfile.TemporaryDirectory(prefix=f"gs_mut100_{m.mid}_") as td:
        iso = _make_isolated_root(Path(td), copy_dirs, ref_files)
        target = iso / m.target_rel
        if not target.is_file():
            return {
                "id": m.mid,
                "domain": m.domain,
                "category": m.category,
                "target": m.target_rel,
                "description": m.description,
                "check_id": m.check_id,
                "status": "ERROR",
                "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
                "reason": f"target missing: {m.target_rel}",
            }

        if m.use_json_mutator:
            _apply_json_mutator(target, m.use_json_mutator)
        else:
            src = target.read_text(encoding="utf-8")
            count = src.count(m.search)
            if count != 1:
                return {
                    "id": m.mid,
                    "domain": m.domain,
                    "category": m.category,
                    "target": m.target_rel,
                    "description": m.description,
                    "check_id": m.check_id,
                    "status": "ERROR",
                    "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
                    "reason": f"search string matched {count} times (expected 1)",
                }
            target.write_text(src.replace(m.search, m.replace, 1), encoding="utf-8")

        proc = _run_check(iso, m.check_id)
        combined = (proc.stdout + "\n" + proc.stderr).strip()
        killed = proc.returncode != 0
        if killed and m.expected_marker:
            killed = m.expected_marker in combined
        reason_line = ""
        for line in combined.splitlines():
            line_s = line.strip()
            if not line_s:
                continue
            if m.expected_marker and m.expected_marker in line_s:
                reason_line = line_s
                break
            if any(k in line_s for k in ("FAIL", "AssertionError", "RuntimeError", "ERROR", "DUPLICATE_ID", "MISSING_", "UNCATALOGUED_")):
                reason_line = line_s
                break
        if not reason_line and combined:
            reason_line = combined.splitlines()[-1].strip()
        # Prefer actual AssertionError/RuntimeError exception message over traceback source lines
        for line in reversed(combined.splitlines()):
            ls = line.strip()
            if ls.startswith(("AssertionError:", "RuntimeError:", "SELFTEST_FAIL[", "MANDATORY_CATALOG_FAIL")):
                if not m.expected_marker or m.expected_marker in ls:
                    reason_line = ls
                    break
        return {
            "id": m.mid,
            "domain": m.domain,
            "category": m.category,
            "target": m.target_rel,
            "description": m.description,
            "check_id": m.check_id,
            "status": "KILLED" if killed else "SURVIVED",
            "rc": proc.returncode,
            "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
            "reason": reason_line[:200],
        }


def _select_mutants(mutants: list[Mutant], only: str, domain: str, changed_files: list[str], changed_since: str) -> tuple[list[Mutant], int]:
    """Filter mutants by ID, domain, or changed files (returns (selected, rc_override))."""
    all_domains = sorted({m.domain for m in mutants})
    selected = list(mutants)
    if only:
        wanted = {x.strip() for x in only.split(",") if x.strip()}
        selected = [m for m in selected if m.mid in wanted]
    if domain:
        wanted_doms = {x.strip() for x in domain.split(",") if x.strip()}
        unknown = sorted(wanted_doms - set(all_domains))
        if unknown:
            sys.stderr.write(f"UNKNOWN_DOMAIN: {','.join(unknown)} (valid: {','.join(all_domains)})\n")
            return [], 2
        selected = [m for m in selected if m.domain in wanted_doms]
    paths: set[str] = set()
    for p in changed_files:
        norm = p.strip().lstrip("./").replace("\\", "/")
        if norm:
            paths.add(norm)
    if changed_since:
        proc = subprocess.run(
            ["git", "diff", "--name-only", changed_since, "HEAD"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            sys.stderr.write(f"GIT_DIFF_FAIL ({changed_since}): {proc.stderr.strip()}\n")
            return [], 2
        for line in proc.stdout.splitlines():
            norm = line.strip().lstrip("./").replace("\\", "/")
            if norm:
                paths.add(norm)
    if changed_files or changed_since:
        if not paths:
            print("NO_CHANGED_FILES: 0 mutants selected")
            return [], 0
        selected = [m for m in selected if m.target_rel in paths]
        if not selected:
            print(f"NO_MATCHING_MUTANTS for {len(paths)} changed file(s)")
            return [], 0
    return selected, -1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json-out", default="", help="Write structured JSON report to path")
    ap.add_argument("--only", default="", help="Comma-separated mutant IDs to run")
    ap.add_argument("--domain", default="", help="Comma-separated domain keys to run (fast targeted mode)")
    ap.add_argument("--changed-files", nargs="*", default=[], help="Run only mutants targeting these repo-relative files")
    ap.add_argument("--changed-since", default="", help="Run only mutants targeting files changed since this git ref")
    ap.add_argument("--list-domains", action="store_true", help="List available mutation domains and exit 0")
    ap.add_argument("--jobs", type=int, default=4, help="Parallel worker count")
    args = ap.parse_args()

    all_mutants = _build_mutants()
    if args.list_domains:
        counts: dict[str, int] = {}
        targets: dict[str, set[str]] = {}
        for m in all_mutants:
            counts[m.domain] = counts.get(m.domain, 0) + 1
            targets.setdefault(m.domain, set()).add(m.target_rel)
        for dm in counts:
            print(f"{dm:20s} {counts[dm]:3d}  {', '.join(sorted(targets[dm]))}")
        print(f"TOTAL                {len(all_mutants):3d}")
        return 0

    mutants, rc_override = _select_mutants(all_mutants, args.only, args.domain, args.changed_files, args.changed_since)
    if rc_override >= 0:
        return rc_override
    if not mutants:
        sys.stderr.write("NO_MUTANTS_SELECTED\n")
        return 2

    t_start = time.monotonic()
    domains = {m.domain for m in mutants}
    baseline = {}
    with tempfile.TemporaryDirectory(prefix="gs_mut100_baseline_") as td:
        iso = _make_isolated_root(
            Path(td),
{"std", "scripts", "ci", "integration", "src", "tools", "examples"},
            [
                "std/frame_abi_contract_core.gs",
                "integration/e2e-contracts/office_exact_contract.gs",
                "integration/e2e-contracts/office_2048_contract.gs",
                "ci/mandatory-checks.json",
                "scripts/verify-mandatory-catalog.py",
                "scripts/test-std-office-exact-contract.py",
                "scripts/test-office-2048-e2e.py",
                "integration/e2e-contracts/greenchat_e2e_contract.gs",
                "integration/e2e-contracts/slteshka_e2e_contract.gs",
                "std/proof_receipt.gs",
                "scripts/test-greenchat-e2e.py",
                "scripts/test-slteshka-e2e.py",
                "scripts/test-phase4-prc1-replay.py",
                "scripts/gs-arena-runner.py",
                "scripts/gs-local-activate.py",
                "integration/e2e-triad/frame_abi_triad_verifier.gs",
                "scripts/verify-e2e-triad.py",
                "scripts/gs-symbol-store.py",
                "integration/pkg-cli-gs/gs_pkg_cli.gs",
                "scripts/test-pkg-cli-contracts.py",
                "scripts/gs-run.sh",
                "scripts/test-gs-run-tcfp-cache.py",
                "integration/slteshka/slteshka_security_engine_v102.gs",
                "scripts/pure-gs/gs_test_slteshka_sec_guard.gs",
                "std/session_loop.gs",
                "examples/universal-game-exam/game_session.gs",
                "src/selfhost/record-emitter.gs",
                "scripts/verify-ternary-and-chain.py",
                "tools/gs-symbol-store/gs_symstore_engine.gs",
                "scripts/gs_mini_lower.py",
                "scripts/gs-target-emit.py",
                "scripts/test-multiarch-gs-lower.py",
                "ci/platform-capabilities.json",
                "scripts/frame_session_pool.py",
            ],
        )
        for dom, cid in [
            ("office_exact", "test-std-office-exact-contract"),
            ("office_2048", "test-office-2048-e2e"),
            ("catalog", "mandatory-catalog-selftest"),
            ("greenchat_e2e", "test-greenchat-e2e"),
            ("slteshka_e2e", "test-slteshka-e2e"),
            ("proof_receipt", "test-phase4-prc1-replay"),
            ("local_activate", "local-activation-selftest"),
            ("triad_verifier", "verify-e2e-triad"),
            ("symstore", "gs-symbol-store-selftest"),
            ("pkg_cli", "test-pkg-cli-contracts"),
            ("gs_run_tcfp", "test-gs-run-tcfp-cache"),
            ("slteshka_sec_guard", "test-slteshka-sec-guard"),
            ("session_loop", "verify-session-loop-mut"),
            ("record_emitter", "verify-rs-hop256-mut"),
            ("symstore_incr", "verify-symstore-incr-mut"),
            ("gs_mini_lower", "test-multiarch-gs-lower"),
            ("frame_session_pool", "verify-frame-session-pool-mut"),
        ]:
            if dom in domains:
                p = _run_check(iso, cid)
                baseline[cid] = p.returncode
                if p.returncode != 0:
                    sys.stderr.write(f"BASELINE_FAIL {cid} rc={p.returncode}\n{p.stdout}\n{p.stderr}\n")
                    return 2

    if args.jobs <= 1:
        results = [_run_single_mutant(m) for m in mutants]
    else:
        with ThreadPoolExecutor(max_workers=args.jobs) as ex:
            results = list(ex.map(_run_single_mutant, mutants))
    for res in results:
        print(f"[{res['status']:8s}] {res['id']} ({res['domain']:14s} | {res['category']:24s}) rc={res.get('rc', -1)} {res['elapsed_ms']:7.1f}ms  {res['reason']}")

    killed = sum(1 for r in results if r["status"] == "KILLED")
    survived = [r for r in results if r["status"] == "SURVIVED"]
    errors = [r for r in results if r["status"] == "ERROR"]
    total = len(results)
    total_ms = round((time.monotonic() - t_start) * 1000, 1)

    summary = {
        "schema": "gs-cross-module-mutations/v1",
        "git_ref": GIT_REF,
        "total": total,
        "killed": killed,
        "survived": len(survived),
        "errors": len(errors),
        "kill_rate_pct": round(100.0 * killed / total, 2) if total else 0.0,
        "total_elapsed_ms": total_ms,
        "baseline": baseline,
        "results": results,
    }

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print(f"\nMUTATION_TESTING_SUMMARY killed={killed}/{total} survived={len(survived)} errors={len(errors)} kill_rate={summary['kill_rate_pct']}% elapsed_ms={total_ms}")
    return 0 if (killed == total and not survived and not errors) else 1


# --- merged scripts/test-phase4-mutation-runner.py (--selftest-phase4-mutation-runner) ---
if '--selftest-phase4-mutation-runner' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-phase4-mutation-runner']
    _ns = {'__name__': '__main__', '__file__': 'scripts/test-cross-module-mutations.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Phase 4 deterministic mutation runner for std/proof_receipt.gs.\n\nGenerates exactly 100 deterministic single-site mutants of std/proof_receipt.gs\ninside a temporary /tmp/gs_p4_mut_<pid>/ directory (always deleted in finally:),\ncompiles each mutant with selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile,\nruns it under an empty environment (`env={}`), and asserts:\n  - Baseline is deterministic (DET=true), zero-libc (INTERP=0 DYN_SEC=0 NEEDED=0),\n    and passes all positive + fail-closed negative PRC1 receipt checks.\n  - Strict mutation catch threshold: total >= 100 and caught * 100 > total * 95.\n  - Zero .elf files are written into the repository.\n"""\n\nimport hashlib\nimport json\nimport os\nimport re\nimport shutil\nimport struct\nimport subprocess\nimport sys\n\nREPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\nDRIVER = next(\n    (\n        c for c in (\n            os.path.join(REPO, ".gs-cache", "cas", "gs_driver_p3.elf"),\n            os.path.join(REPO, "selfhost-pure-gs", "bin", "gs_driver_p3.elf"),\n        )\n        if os.path.isfile(c) and os.access(c, os.X_OK)\n    ),\n    os.path.join(REPO, "scripts", "gs-selfhost-compile.sh"),\n)\nTARGET_REL = "std/proof_receipt.gs"\nTARGET_PATH = os.path.join(REPO, TARGET_REL)\n\nHARNESS_GS = """\nfn chk_consts() -> int =\n  prc_magic() != 1347568433 ? 101 :\n  prc_version() != 1 ? 102 :\n  prc_header_words() != 8 ? 103 :\n  prc_min_mutations() != 100 ? 104 :\n  prc_min_catch_pct_floor() != 95 ? 105 :\n  prc_ok() != 0 ? 106 :\n  prc_err_bad_magic() != 1 ? 107 :\n  prc_err_bad_version() != 2 ? 108 :\n  prc_err_law_code() != 3 ? 109 :\n  prc_err_machine_code() != 4 ? 110 :\n  prc_err_effect_mask() != 5 ? 111 :\n  prc_err_mutation_pct() != 6 ? 112 :\n  prc_err_witness_tag() != 7 ? 113 :\n  prc_err_sig_tag() != 8 ? 114 :\n  0;\n\nfn chk_bounds() -> int =\n  prc_law_code_valid(0) != 0 ? 120 :\n  prc_law_code_valid(1) != 1 ? 121 :\n  prc_law_code_valid(999) != 1 ? 122 :\n  prc_law_code_valid(1000) != 0 ? 123 :\n  prc_law_code_valid(0 - 1) != 0 ? 124 :\n  prc_machine_code_valid(0) != 0 ? 125 :\n  prc_machine_code_valid(1) != 1 ? 126 :\n  prc_machine_code_valid(999) != 1 ? 127 :\n  prc_machine_code_valid(1000) != 0 ? 128 :\n  prc_machine_code_valid(0 - 5) != 0 ? 129 :\n  0;\n\nfn chk_mask() -> int =\n  prc_effect_mask_valid(7, 5) != 1 ? 130 :\n  prc_effect_mask_valid(7, 0) != 1 ? 131 :\n  prc_effect_mask_valid(7, 7) != 1 ? 132 :\n  prc_effect_mask_valid(7, 8) != 0 ? 133 :\n  prc_effect_mask_valid(5, 3) != 0 ? 134 :\n  prc_effect_mask_valid(0 - 1, 0) != 0 ? 135 :\n  prc_effect_mask_valid(7, 0 - 1) != 0 ? 136 :\n  prc_effect_mask_valid(0, 0) != 1 ? 137 :\n  0;\n\nfn chk_mut() -> int =\n  prc_mutation_ok(95, 100) != 0 ? 140 :\n  prc_mutation_ok(96, 100) != 1 ? 141 :\n  prc_mutation_ok(100, 100) != 1 ? 142 :\n  prc_mutation_ok(99, 99) != 0 ? 143 :\n  prc_mutation_ok(101, 100) != 0 ? 144 :\n  prc_mutation_ok(0 - 1, 100) != 0 ? 145 :\n  prc_mutation_ok(190, 200) != 0 ? 146 :\n  prc_mutation_ok(191, 200) != 1 ? 147 :\n  prc_mutation_ok(0, 97088126703734483) != 1 ? 148 :\n  0;\n\nfn chk_tags() -> int =\n  let t0 = prc_compute_tag(10, 20, 3, 98, 100) in\n  let t1 = prc_compute_tag(11, 20, 3, 98, 100) in\n  let t2 = prc_compute_tag(10, 21, 3, 98, 100) in\n  let t3 = prc_compute_tag(10, 20, 2, 98, 100) in\n  let t4 = prc_compute_tag(10, 20, 3, 99, 100) in\n  let t5 = prc_compute_tag(10, 20, 3, 98, 101) in\n  t0 <= 0 ? 150 :\n  t0 != prc_compute_tag(10, 20, 3, 98, 100) ? 151 :\n  t0 == t1 ? 152 :\n  t0 == t2 ? 153 :\n  t0 == t3 ? 154 :\n  t0 == t4 ? 155 :\n  t0 == t5 ? 156 :\n  prc_mix_step(1347568433, 42) <= 0 ? 157 :\n  prc_mix_step(1347568433, 42) != 209691521 ? 158 :\n  prc_witness_valid(0, 0) != 0 ? 160 :\n  prc_witness_valid(t0, t0) != 1 ? 161 :\n  prc_witness_valid(t0, t1) != 0 ? 162 :\n  prc_sig_valid(0, 0) != 0 ? 163 :\n  prc_sig_valid(777, 777) != 1 ? 164 :\n  prc_sig_valid(777, 778) != 0 ? 165 :\n  0;\n\nfn chk_verify() -> int =\n  let m = prc_magic() in\n  let v = prc_version() in\n  prc_verify_header(m, v, 10, 20, 7, 3) != 0 ? 170 :\n  prc_verify_header(0, v, 10, 20, 7, 3) != 1 ? 171 :\n  prc_verify_header(m, 2, 10, 20, 7, 3) != 2 ? 172 :\n  prc_verify_header(m, v, 0, 20, 7, 3) != 3 ? 173 :\n  prc_verify_header(m, v, 10, 1000, 7, 3) != 4 ? 174 :\n  prc_verify_header(m, v, 10, 20, 7, 8) != 5 ? 175 :\n  prc_verify_proof(98, 100, 1, 1) != 0 ? 180 :\n  prc_verify_proof(95, 100, 1, 1) != 6 ? 181 :\n  prc_verify_proof(98, 100, 0, 1) != 7 ? 182 :\n  prc_verify_proof(98, 100, 1, 0) != 8 ? 183 :\n  prc_verify_all(0, 0) != 0 ? 190 :\n  prc_verify_all(3, 8) != 3 ? 191 :\n  prc_verify_all(0, 6) != 6 ? 192 :\n  prc_verify_all(5, 0) != 5 ? 193 :\n  0;\n\nfn main(x:int) -> int =\n  let r1 = chk_consts() in\n  r1 != 0 ? r1 :\n  let r2 = chk_bounds() in\n  r2 != 0 ? r2 :\n  let r3 = chk_mask() in\n  r3 != 0 ? r3 :\n  let r4 = chk_mut() in\n  r4 != 0 ? r4 :\n  let r5 = chk_tags() in\n  r5 != 0 ? r5 :\n  chk_verify();\n"""\n\n\ndef inspect_elf_static(elf_path):\n    with open(elf_path, "rb") as f:\n        data = f.read()\n    if data[:4] != b"\\x7fELF" or data[4] != 2:\n        raise AssertionError(f"Not an ELF64 binary: {elf_path}")\n    e_phoff = struct.unpack_from("<Q", data, 32)[0]\n    e_shoff = struct.unpack_from("<Q", data, 40)[0]\n    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)\n    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1\n    interp = dyn_ph = dyn_sec = needed = 0\n    for i in range(e_phnum):\n        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]\n        if p_type == PT_INTERP:\n            interp += 1\n        elif p_type == PT_DYNAMIC:\n            dyn_ph += 1\n    for i in range(e_shnum):\n        off = e_shoff + i * e_shentsize\n        if struct.unpack_from("<I", data, off + 4)[0] == SHT_DYNAMIC:\n            dyn_sec += 1\n            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]\n            sh_size = struct.unpack_from("<Q", data, off + 32)[0]\n            for d_off in range(sh_offset, sh_offset + sh_size, 16):\n                d_tag = struct.unpack_from("<q", data, d_off)[0]\n                if d_tag == DT_NEEDED:\n                    needed += 1\n                elif d_tag == 0:\n                    break\n    return interp, max(dyn_sec, dyn_ph), needed\n\n\ndef det_compile(src_path, out_path):\n    if DRIVER.endswith(".sh"):\n        cmd = [\n            "bash",\n            DRIVER,\n            src_path,\n            out_path,\n            "--no-isolate",\n            "--regions",\n            "0",\n            "--scalars",\n            "0",\n        ]\n    else:\n        cmd = [\n            DRIVER,\n            "--det-compile",\n            src_path,\n            out_path,\n            "--no-isolate",\n            "--regions",\n            "0",\n            "--scalars",\n            "0",\n        ]\n    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)\n    if r.returncode != 0:\n        return False, 0, "", (r.stdout + r.stderr).strip()\n    with open(out_path, "rb") as f:\n        b = f.read()\n    return True, len(b), hashlib.sha256(b).hexdigest(), ""\n\n\ndef run_elf(elf_path, arg=0):\n    r = subprocess.run(\n        [elf_path],\n        input=struct.pack("<q", arg),\n        env={},\n        capture_output=True,\n        timeout=10,\n    )\n    if r.returncode != 0 or len(r.stdout) != 8:\n        return False, None\n    return True, struct.unpack("<q", r.stdout)[0]\n\n\ndef strip_comment(line):\n    idx = line.find("//")\n    return line if idx == -1 else line[:idx]\n\n\ndef generate_mutants(src_text, target_count=100):\n    """Deterministically generate exactly `target_count` single-site mutants."""\n    lines = src_text.splitlines(keepends=True)\n    # Build (line_idx, start, end, orig, repl, category)\n    candidates = []\n\n    rel_ops = [\n        ("<=", "<"),\n        (">=", ">"),\n        ("<=", "=="),\n        (">=", "=="),\n        ("==", "!="),\n        ("!=", "=="),\n        ("<", "<="),\n        (">", ">="),\n    ]\n    bool_ops = [\n        ("&&", "||"),\n        ("||", "&&"),\n    ]\n    arith_bit_ops = [\n        (" & ", " | "),\n        (" ^ ", " | "),\n        (" * ", " + "),\n        (" ^ ", " & "),\n    ]\n\n    for i, line in enumerate(lines):\n        code = strip_comment(line)\n        if not code.strip():\n            continue\n        # 1. Relational boundary flips\n        for op, repl in rel_ops:\n            if op in ("<", ">"):\n                # avoid matching <=, >=, ->\n                pat = re.compile(rf"(?<![<>=\\-]){re.escape(op)}(?![=>])")\n            else:\n                pat = re.compile(re.escape(op))\n            for m in pat.finditer(code):\n                candidates.append((i, m.start(), m.end(), m.group(0), repl, "rel_flip"))\n        # 2. Boolean operator swaps\n        for op, repl in bool_ops:\n            for m in re.finditer(re.escape(op), code):\n                candidates.append((i, m.start(), m.end(), m.group(0), repl, "bool_swap"))\n        # 3. Arithmetic / bitwise swaps\n        for op, repl in arith_bit_ops:\n            for m in re.finditer(re.escape(op), code):\n                candidates.append((i, m.start(), m.end(), m.group(0), repl, "arith_bit_swap"))\n        # 4. Constant off-by-one / zero perturbations (skip type annotations)\n        if "->" not in code or "=" in code:\n            rhs_start = code.find("=") + 1 if "=" in code else 0\n            for m in re.finditer(r"(?<![A-Za-z0-9_])(\\d+)(?![A-Za-z0-9_])", code[rhs_start:]):\n                s = rhs_start + m.start()\n                e = rhs_start + m.end()\n                val = int(m.group(1))\n                repls = [str(val + 1)]\n                if val > 0:\n                    repls.append(str(val - 1))\n                if val != 0:\n                    repls.append("0")\n                for rv in repls:\n                    if rv != m.group(1):\n                        candidates.append((i, s, e, m.group(1), rv, "const_obo"))\n\n    # Deduplicate by resulting mutant text and select deterministically\n    seen_texts = {src_text}\n    mutants = []\n    # Interleave categories so all operator classes are represented cleanly\n    by_cat = {}\n    for cand in candidates:\n        by_cat.setdefault(cand[5], []).append(cand)\n    order = ["rel_flip", "const_obo", "bool_swap", "arith_bit_swap"]\n    idx_map = {k: 0 for k in order}\n\n    while len(mutants) < target_count:\n        progressed = False\n        for cat in order:\n            items = by_cat.get(cat, [])\n            while idx_map[cat] < len(items):\n                i, s, e, orig, repl, c = items[idx_map[cat]]\n                idx_map[cat] += 1\n                new_line = lines[i][:s] + repl + lines[i][e:]\n                new_lines = lines[:]\n                new_lines[i] = new_line\n                mut_text = "".join(new_lines)\n                if mut_text not in seen_texts:\n                    seen_texts.add(mut_text)\n                    mutants.append((len(mutants) + 1, c, i + 1, orig, repl, mut_text))\n                    progressed = True\n                    break\n            if len(mutants) >= target_count:\n                break\n        if not progressed:\n            break\n    return mutants\n\n\ndef main():\n    if not os.path.isfile(DRIVER):\n        raise RuntimeError(f"Missing compiler driver: {DRIVER}")\n    if not os.path.isfile(TARGET_PATH):\n        raise RuntimeError(f"Missing target module: {TARGET_PATH}")\n\n    with open(TARGET_PATH, "r", encoding="utf-8") as f:\n        src_text = f.read()\n\n    tmp_dir = f"/tmp/gs_p4_mut_{os.getpid()}"\n    os.makedirs(tmp_dir, exist_ok=True)\n    try:\n        base_gs = os.path.join(tmp_dir, "baseline.gs")\n        base_elf1 = os.path.join(tmp_dir, "baseline_1.elf")\n        base_elf2 = os.path.join(tmp_dir, "baseline_2.elf")\n        with open(base_gs, "w", encoding="utf-8") as f:\n            f.write(src_text + "\\n" + HARNESS_GS)\n\n        ok1, sz1, sha1, err1 = det_compile(base_gs, base_elf1)\n        if not ok1:\n            raise RuntimeError(f"Baseline compile 1 failed: {err1}")\n        ok2, sz2, sha2, err2 = det_compile(base_gs, base_elf2)\n        if not ok2:\n            raise RuntimeError(f"Baseline compile 2 failed: {err2}")\n        if sz1 != sz2 or sha1 != sha2:\n            raise RuntimeError(f"Baseline non-deterministic: {sha1} != {sha2}")\n\n        interp, dyn_sec, needed = inspect_elf_static(base_elf1)\n        if interp != 0 or dyn_sec != 0 or needed != 0:\n            raise RuntimeError(\n                f"Baseline not zero-libc: INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}"\n            )\n\n        run_ok, val = run_elf(base_elf1, 0)\n        if not run_ok or val != 0:\n            raise RuntimeError(f"Baseline test failed: run_ok={run_ok} val={val}")\n\n        mutants = generate_mutants(src_text, target_count=100)\n        total = len(mutants)\n        if total < 100:\n            raise RuntimeError(f"Expected >= 100 deterministic mutants, generated {total}")\n\n        caught = 0\n        caught_compile = 0\n        caught_runtime = 0\n        survived = []\n        by_cat = {}\n\n        for mid, cat, lineno, orig, repl, mut_text in mutants:\n            by_cat.setdefault(cat, {"total": 0, "caught": 0})\n            by_cat[cat]["total"] += 1\n            m_gs = os.path.join(tmp_dir, f"mut_{mid:03d}.gs")\n            m_elf = os.path.join(tmp_dir, f"mut_{mid:03d}.elf")\n            try:\n                with open(m_gs, "w", encoding="utf-8") as f:\n                    f.write(mut_text + "\\n" + HARNESS_GS)\n                c_ok, _, _, _ = det_compile(m_gs, m_elf)\n                if not c_ok:\n                    caught += 1\n                    caught_compile += 1\n                    by_cat[cat]["caught"] += 1\n                else:\n                    r_ok, m_val = run_elf(m_elf, 0)\n                    if not r_ok or m_val != 0:\n                        caught += 1\n                        caught_runtime += 1\n                        by_cat[cat]["caught"] += 1\n                    else:\n                        survived.append(\n                            {"id": mid, "cat": cat, "line": lineno, "orig": orig, "repl": repl}\n                        )\n            finally:\n                for p in (m_gs, m_elf):\n                    if os.path.exists(p):\n                        os.remove(p)\n\n        strict_ok = (total >= 100) and (caught * 100 > total * 95)\n        summary = {\n            "target": TARGET_REL,\n            "baseline_bytes": sz1,\n            "baseline_sha256": sha1,\n            "det": True,\n            "interp": interp,\n            "dyn_sec": dyn_sec,\n            "needed": needed,\n            "total": total,\n            "caught": caught,\n            "caught_compile": caught_compile,\n            "caught_runtime": caught_runtime,\n            "survived_count": len(survived),\n            "survived": survived,\n            "catch_pct": round(caught * 100.0 / total, 2),\n            "strict_gt_95_ok": strict_ok,\n            "by_operator": by_cat,\n            "prc_receipt_rc": 0 if strict_ok else 6,\n        }\n        print(json.dumps(summary, indent=2, sort_keys=True))\n        if not strict_ok:\n            sys.exit(1)\n    finally:\n        shutil.rmtree(tmp_dir, ignore_errors=True)\n\n\nif __name__ == "__main__":\n    main()\n', 'scripts/test-phase4-mutation-runner.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    raise SystemExit(main())
