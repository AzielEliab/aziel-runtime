/**
 * Regression: workerd's DurableObjectStub exposes stub.take even when
 * RateQuota does not extend DurableObject. That call throws
 * "does not support RPC". The limiter must count through stub.fetch.
 * A fetch throw or HTTP 5xx on a sensitive bucket stays 429 RATE-DEGRADED.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import assert from "node:assert/strict";
import { RateQuota, takeDistributedRateSlot } from "../src/rate-quota.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { memoryMeshKv, resetMeshStore } from "../src/mesh.js";
import { CODE_RATE_LIMIT } from "../src/request-limits.js";

const handler = (await import("../src/index.js")).default.fetch;
const origin = "https://aziel-runtime.example";
const TOKEN = "rate-rpc-operator-token";
const RPC_MESSAGE =
  "The receiving Durable Object does not support RPC, because its class was not declared with extends DurableObject";

resetMeshStore();

function memoryStorage(store) {
  return {
    get: async (k) => (store.has(k) ? store.get(k) : undefined),
    put: async (k, v) => {
      store.set(k, v);
    },
    delete: async (k) => {
      store.delete(k);
    },
  };
}

/** Same shape workerd gives a class that does not extend DurableObject. */
function nonRpcRateNamespace() {
  const objects = new Map();
  const shared = new Map();
  const stats = { takes: 0, fetches: 0 };
  function stubFor(name) {
    const key = String(name && name.toString ? name.toString() : name);
    if (!objects.has(key)) {
      let store = shared.get(key);
      if (!store) {
        store = new Map();
        shared.set(key, store);
      }
      const quota = new RateQuota({ storage: memoryStorage(store) }, {});
      let tail = Promise.resolve();
      objects.set(key, {
        take() {
          stats.takes += 1;
          throw new Error(RPC_MESSAGE);
        },
        fetch(request) {
          stats.fetches += 1;
          const run = tail.then(() => quota.fetch(request), () => quota.fetch(request));
          tail = run.then(
            () => {},
            () => {},
          );
          return run;
        },
      });
    }
    return objects.get(key);
  }
  return {
    idFromName(name) {
      return {
        name: String(name),
        toString() {
          return String(name);
        },
      };
    },
    getByName(name) {
      return stubFor(name);
    },
    get(id) {
      return stubFor(id);
    },
    stats,
  };
}

function outageNamespace(mode) {
  const stats = { takes: 0, fetches: 0 };
  const stub = {
    take() {
      stats.takes += 1;
      throw new Error(RPC_MESSAGE);
    },
    async fetch() {
      stats.fetches += 1;
      if (mode === "throw") throw new Error("RATE durable object down");
      return new Response(JSON.stringify({ ok: true, error: "do down" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      });
    },
  };
  return {
    idFromName(name) {
      return {
        name: String(name),
        toString() {
          return String(name);
        },
      };
    },
    getByName() {
      return stub;
    },
    stats,
  };
}

function baseEnv(RATE, extra = {}) {
  const env = {
    RATE,
    RUNTIME_TOKEN: TOKEN,
    USES: memoryMeshKv(),
    ...extra,
  };
  env.SESSION = memorySessionNamespace(env);
  return env;
}

async function post(env, path, body, headers = {}) {
  const res = await handler(
    new Request(origin + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Mozilla/5.0",
        "CF-Connecting-IP": "203.0.113.77",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    env,
  );
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

function assertDegraded(res, scope) {
  assert.equal(res.status, 429, JSON.stringify(res.data));
  assert.equal(res.data.ok, false);
  assert.equal(res.data.code, "RATE-DEGRADED");
  assert.equal(res.data.scope, scope);
  assert.equal(res.data.error, "quota degraded; privileged write refused");
  assert.equal(res.data.enforcement, "fail-closed");
  assert.equal(res.data.degraded, true);
  assert.equal(res.data.degradation_explicit, true);
}

const live = nonRpcRateNamespace();
assert.throws(() => live.getByName("probe").take({ limit: 1 }), /does not support RPC/);
assert.equal(live.stats.takes, 1);
assert.equal(live.stats.fetches, 0);

const env = baseEnv(live);
const mcp = await post(env, "/mcp", { jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
assert.equal(mcp.status, 200, JSON.stringify(mcp.data));
assert.equal(mcp.data.jsonrpc, "2.0");
assert.ok(mcp.data.result && mcp.data.result.protocolVersion, JSON.stringify(mcp.data));
assert.notEqual(mcp.data.code, "RATE-DEGRADED");

const opened = await post(env, "/v1/session/open", {}, { authorization: "Bearer " + TOKEN });
assert.equal(opened.status, 200, JSON.stringify(opened.data));
assert.equal(opened.data.ok, true);
assert.match(opened.data.session.id, /^sess_[a-f0-9]{32}$/);
assert.notEqual(opened.data.code, "RATE-DEGRADED");

const site = await post(env, "/v1/mesh/site-presence", {
  host: "godlock.uk",
  viewers: 4,
  kind: "human-page",
});
assert.equal(site.status, 200, JSON.stringify(site.data));
assert.equal(site.data.site_live_viewers, 4);
assert.notEqual(site.data.code, "RATE-DEGRADED");

assert.equal(live.stats.takes, 4, "each door tried stub.take");
assert.equal(live.stats.fetches, 3, "RPC refusal fell through to stub.fetch once per door");

const counted = nonRpcRateNamespace();
const limited = baseEnv(counted, { __aziel_rate_limits: { mcp: 1, open: 1, mesh_mutate: 1 } });
const ip = { "CF-Connecting-IP": "203.0.113.90" };
const mcpOk = await post(limited, "/mcp", { jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, ip);
assert.equal(mcpOk.status, 200, JSON.stringify(mcpOk.data));
const mcpStop = await post(limited, "/mcp", { jsonrpc: "2.0", id: 2, method: "initialize", params: {} }, ip);
assert.equal(mcpStop.status, 429, JSON.stringify(mcpStop.data));
assert.equal(mcpStop.data.code, CODE_RATE_LIMIT);
assert.equal(mcpStop.data.enforcement, "durable-object");
assert.notEqual(mcpStop.data.code, "RATE-DEGRADED");

const openOk = await post(limited, "/v1/session/open", {}, { ...ip, authorization: "Bearer " + TOKEN });
assert.equal(openOk.status, 200, JSON.stringify(openOk.data));
const openStop = await post(limited, "/v1/session/open", {}, { ...ip, authorization: "Bearer " + TOKEN });
assert.equal(openStop.status, 429, JSON.stringify(openStop.data));
assert.equal(openStop.data.code, CODE_RATE_LIMIT);
assert.equal(openStop.data.enforcement, "durable-object");

const siteOk = await post(limited, "/v1/mesh/site-presence", { host: "azieleliab.com", viewers: 2, kind: "human-page" }, ip);
assert.equal(siteOk.status, 200, JSON.stringify(siteOk.data));
const siteStop = await post(limited, "/v1/mesh/site-presence", { host: "azieleliab.com", viewers: 2, kind: "human-page" }, ip);
assert.equal(siteStop.status, 429, JSON.stringify(siteStop.data));
assert.equal(siteStop.data.code, CODE_RATE_LIMIT);
assert.equal(siteStop.data.scope, "mesh_mutate");
assert.equal(siteStop.data.enforcement, "durable-object");

for (const mode of ["throw", "http-503"]) {
  const down = outageNamespace(mode);
  const downEnv = baseEnv(down);
  const headers = { "CF-Connecting-IP": mode === "throw" ? "203.0.113.41" : "203.0.113.42" };
  assertDegraded(
    await post(downEnv, "/mcp", { jsonrpc: "2.0", id: 9, method: "initialize", params: {} }, headers),
    "mcp",
  );
  assertDegraded(
    await post(downEnv, "/v1/session/open", {}, { ...headers, authorization: "Bearer " + TOKEN }),
    "open",
  );
  assertDegraded(
    await post(downEnv, "/v1/mesh/site-presence", { host: "godlock.uk", viewers: 1, kind: "human-page" }, headers),
    "mesh_mutate",
  );
  assert.ok(down.stats.takes >= 3, mode + " still entered the non-RPC take");
  assert.ok(down.stats.fetches >= 3, mode + " reached stub.fetch");
  const read = await takeDistributedRateSlot(downEnv, "fraggate_read", "203.0.113.41", 5);
  assert.equal(read.ok, true);
  assert.equal(read.rate_backend, "isolate-fallback");
  assert.equal(read.degraded, true);
  assert.notEqual(read.code, "RATE-DEGRADED");
}

const genericDown = {
  RATE: {
    getByName() {
      return {
        take() {
          throw new Error("durable object down");
        },
      };
    },
  },
};
const sensitiveDown = await takeDistributedRateSlot(genericDown, "mcp", "203.0.113.9", 5);
assert.equal(sensitiveDown.ok, false);
assert.equal(sensitiveDown.code, "RATE-DEGRADED");
assert.equal(sensitiveDown.enforcement, "fail-closed");
const direct = {
  RATE: {
    getByName() {
      return {
        async take(body) {
          return {
            ok: true,
            limit: body.limit,
            remaining: body.limit - 1,
            count: 1,
            retry_after: 0,
            window_seconds: 60,
            enforcement: "durable-object",
          };
        },
      };
    },
  },
};
const viaTake = await takeDistributedRateSlot(direct, "mcp", "203.0.113.10", 5);
assert.equal(viaTake.ok, true);
assert.equal(viaTake.rate_backend, "durable-object");
assert.equal(viaTake.enforcement, "durable-object");

console.log("ok rate-quota rpc: non-RPC stub.fetch admits mcp, session open, and site-presence; fetch outage stays RATE-DEGRADED");
