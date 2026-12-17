/**
 * One path for scope lookup and for the mesh, memory, and session dispatchers.
 * Lowercase, strip a trailing slash, collapse duplicate slashes, and decode
 * a percent-encoded character once. A test probe can skip this so the test
 * sees the raw path reach the dispatcher. The probe stays off unless the
 * test setter armed this process. The worker entry does not import that setter.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
function scopeProbeSkips(id) {
  if (process.env.AZIEL_SCOPE_PROBES !== "1") return false;
  const skip = globalThis[Symbol.for("aziel.scopeMutant")];
  return skip === id || skip === "*";
}

export function routePath(pathname) {
  const raw = String(pathname || "").split("?")[0].split("#")[0];
  if (scopeProbeSkips("route-path")) return raw || "/";
  let path = raw;
  try {
    path = decodeURIComponent(path);
  } catch {
    /* A broken escape stays as written, then the other rules still apply. */
  }
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/{2,}/g, "/");
  path = path.replace(/\/+$/, "");
  path = path.toLowerCase();
  return path || "/";
}
