export const terminalStatuses = new Set(["completed", "failed", "busy", "no_answer", "cancelled"]);

export function nextCallStatus(current, event) {
  if (terminalStatuses.has(current)) return current;
  const status = String(event.Status ?? "").toLowerCase();
  const type = String(event.EventType ?? "").toLowerCase();
  if (type === "answered" || status === "in-progress") return "in_progress";
  return { completed: "completed", failed: "failed", busy: "busy", "no-answer": "no_answer", cancelled: "cancelled" }[status] ?? null;
}
