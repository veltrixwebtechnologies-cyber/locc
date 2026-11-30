import test from "node:test";
import assert from "node:assert/strict";
import { nextCallStatus } from "../supabase/functions/_shared/call-status.mjs";

test("maps answered and terminal Exotel events", () => {
  assert.equal(nextCallStatus("ringing", { EventType: "answered", Status: "in-progress" }), "in_progress");
  for (const [provider, expected] of [["completed", "completed"], ["failed", "failed"], ["busy", "busy"], ["no-answer", "no_answer"], ["cancelled", "cancelled"]]) {
    assert.equal(nextCallStatus("ringing", { Status: provider }), expected);
  }
});

test("terminal events are idempotent and cannot regress", () => {
  assert.equal(nextCallStatus("completed", { EventType: "answered" }), "completed");
  assert.equal(nextCallStatus("failed", { Status: "completed" }), "failed");
  assert.equal(nextCallStatus("ringing", { Status: "unexpected" }), null);
});
