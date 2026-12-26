/**
 * Test helper. Existing verify scripts POST mutating HTTP doors.
 * Production now requires confirm:true on those doors, matching MCP.
 * This helper adds confirm:true when a test omitted it. dry_run stays a preview.
 * Author: Aziel Eliab.
 */
const MUTATING_HTTP =
  /\/v1\/fraggate\/call|\/v1\/ark\/account|\/v1\/memory\/(observe|resolve|calibrate)|\/v1\/mesh\/(join|leave|heartbeat|enable|broadcast)(?:\/|$|\?)/;

export function withHttpConfirm(path, body) {
  const p = String(path || "");
  if (!MUTATING_HTTP.test(p)) return body;
  if (body == null || typeof body !== "object" || Array.isArray(body)) {
    return { confirm: true };
  }
  if (body.confirm === true || body.dry_run === true || body.dry_run === "true") return body;
  return { ...body, confirm: true };
}
