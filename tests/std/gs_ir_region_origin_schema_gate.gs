// tests/std/gs_ir_region_origin_schema_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-REGION-ORIGIN-SCHEMA.

/// Verify binder scope and origin ids are explicitly separated and nonzero.
fn irros_ids_valid(binder_id: int, origin_id: int, confirmed: int) -> int =
  confirmed == 0 ? 0 :
  binder_id <= 0 ? 0 :
  origin_id <= 0 ? 0 :
  binder_id == origin_id ? 0 : 1;

/// Validate freshness epoch strictly increases on region re-binding.
fn irros_fresh_ok(prev_epoch: int, next_epoch: int) -> int =
  prev_epoch >= 0 && next_epoch > prev_epoch ? 1 : 0;

/// Reject stale origin escape outside owning binder depth.
fn irros_scope_ok(binder_depth: int, use_depth: int) -> int =
  binder_depth >= 0 && use_depth >= binder_depth ? 1 : 0;

/// Verify binder/origin separation and unknown rejection.
fn irros_test_identity() -> int =
  irros_ids_valid(10, 20, 1) != 1 ? 1 :
  irros_ids_valid(10, 10, 1) != 0 ? 2 :
  irros_ids_valid(0, 20, 1) != 0 ? 3 :
  irros_ids_valid(10, 0, 1) != 0 ? 4 :
  irros_ids_valid(10, 20, 0) != 0 ? 5 :
  0;

/// Verify explicit freshness epochs and binder-depth escape checks.
fn irros_test_fresh_scope() -> int =
  irros_fresh_ok(1, 2) != 1 ? 6 :
  irros_fresh_ok(2, 2) != 0 ? 7 :
  irros_scope_ok(1, 2) != 1 ? 8 :
  irros_scope_ok(2, 1) != 0 ? 9 :
  0;

/// Run all GS-IR-REGION-ORIGIN-SCHEMA gate checks.
effect(pure) fn main() -> int =
  let r1 = irros_test_identity();
  r1 != 0 ? r1 :
  irros_test_fresh_scope();
