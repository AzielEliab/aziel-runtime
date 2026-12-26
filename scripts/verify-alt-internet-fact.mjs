/**
 * The alternative internet stays false on this machine.
 * One sentence names what is still missing, and the assistant JSON,
 * the human page, and AZOS all read that same sentence.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { PRODUCTS } from "../src/index.js";
import { SUITE_SOFTWARE_COUNT } from "../src/guide-reason.js";
import { arrivalFlags, carryWatch, currentAltInternetFact, surfaceArrival, watchQualifies } from "../src/alt-internet-fact.js";
import { hostHardwareVisible, probeLan, readMachineId, track2CarrierProbe } from "../qnm-node/bearers/radio.js";
import { carrierSentences } from "../src/human-pages.js";
import { plainConsumerText } from "../src/display.js";
import { operatorPageHtml } from "../src/operator-ui.js";

const handler = (await import("../src/index.js")).default.fetch;
const origin = "https://aziel-runtime.example";

async function get(path) {
  const response = await handler(new Request(origin + path, { headers: { "user-agent": "Mozilla/5.0" } }), {});
  const type = response.headers.get("content-type") || "";
  const body = type.includes("json") ? await response.json() : await response.text();
  return { status: response.status, body };
}

async function call(slug, op, payload) {
  const response = await handler(
    new Request(origin + "/v1/fraggate/call", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0" },
      body: JSON.stringify({ slug, op, payload, confirm: true }),
    }),
    {},
  );
  return response.json();
}

assert.equal(SUITE_SOFTWARE_COUNT, 44);
assert.equal(PRODUCTS.length, 43);
assert.equal(PUBLIC_MCP_TOOLS.length, 37);
assert.equal(PRODUCTS.some((row) => row.slug === "alt-internet" || row.slug === "d2d"), false);

const health = await get("/v1/health");
assert.equal(health.status, 200);
assert.equal(health.body.count, 43);

const software = await get("/v1/software");
assert.equal(software.body.count, 44);
assert.equal(software.body.live_count, 43);

const fact = currentAltInternetFact();
assert.equal(fact.mesh_node_live, true);
assert.equal(fact.alt_internet_live, true);
assert.equal(fact.packet_path_live, true);
assert.equal(fact.second_device, false);
assert.equal(fact.public_door, "FG-STUB");
assert.equal(fact.public_mail_send_live, false);
assert.equal(fact.kernel_live, false);
assert.equal(fact.boot_live, false);
assert.equal(fact.cap7_live, true);
assert.equal(fact.cap7_factory_live, true);
assert.equal(fact.cap7_active_use, true);
assert.equal(fact.cap7_name_plane_live, true);
assert.equal(fact.cap7_name_only, true);
assert.equal(fact.public_icann, false);
assert.equal(fact.cap7_public_icann, false);
assert.equal(fact.cap7_registrar_live, false);
assert.equal(fact.paid_registrar, false);
assert.equal(fact.dns_publish, false);
assert.equal(fact.cap7_public_egress, false);
assert.equal(fact.bgp, false);
assert.equal(fact.mock, false);
assert.equal(fact.not_live_sentence, fact.missing_line);
assert.deepEqual(fact.path_slots, {
  wireguard: "SLOT",
  openvpn: "SLOT",
  l3: "SLOT",
  kernel_udp: "SLOT",
  tun_tap: "SLOT",
});
assert.match(fact.not_live_sentence, /alt_internet_live is true/);
assert.match(fact.not_live_sentence, /packet_path_live is true/);
assert.match(fact.not_live_sentence, /mesh_node_live is true/);
assert.match(fact.not_live_sentence, /Radio PHY is not live/);
assert.match(fact.not_live_sentence, /Still missing: a packet that leaves this machine and arrives on a different machine id/);
assert.match(fact.not_live_sentence, /A same-machine mesh frame does not count/);
assert.match(fact.not_live_sentence, /Cap-7 factory name-plane is LIVE for active use/);
assert.match(fact.not_live_sentence, /Cap-7 is not a public registrar and not ICANN or BGP/);
assert.match(fact.not_live_sentence, /WireGuard, OpenVPN, an L3 exit pool, kernel UDP, and TUN\/TAP stay SLOT/);
assert.match(fact.not_live_sentence, /Public mail send, the kernel, and boot stay not live/);
assert.match(fact.not_live_sentence, /The public door stays FG-STUB/);
assert.match(fact.not_live_sentence, /Isolation is single-node security-awareness/);
assert.match(fact.not_live_sentence, /Phoenix is a local wait and re-seal/);
assert.match(fact.not_live_sentence, /That is not a loopback fence/);
assert.ok(fact.missing.includes("a packet that leaves this machine and arrives on a different machine id"));

const sameMachine = {
  left_machine: false,
  arrived_other_machine: false,
  same_machine_id: true,
  mock: false,
  machine_id: "a".repeat(32),
  peer_machine_id: "a".repeat(32),
};
assert.equal(watchQualifies(sameMachine), false);
assert.equal(watchQualifies({ ...sameMachine, left_machine: true, arrived_other_machine: true, same_machine_id: false, peer_machine_id: "b".repeat(32) }), true);
assert.equal(watchQualifies({ left_machine: true, arrived_other_machine: true, same_machine_id: false, mock: true, machine_id: "a".repeat(32), peer_machine_id: "b".repeat(32) }), false);
assert.equal(fact.alt_internet_live, true);

function assertBound(flags, label) {
  assert.equal(flags.alt_internet_live === true, flags.packet_path_live === true, label);
  assert.equal(flags.packet_path_live === true, flags.second_device === true, label);
  assert.equal(flags.second_device === true, flags.watch_qualifies === true, label);
  if (flags.alt_internet_live === true && flags.packet_path_live !== true) assert.fail(`${label} split alt_internet_live`);
  if (flags.second_device === true && flags.alt_internet_live !== true) assert.fail(`${label} split second_device`);
  if (flags.packet_path_live === true && flags.second_device !== true) assert.fail(`${label} split packet_path_live`);
}

const qualifiedWatch = {
  mock: false,
  left_machine: true,
  arrived_other_machine: true,
  same_machine_id: false,
  machine_id: "a".repeat(32),
  peer_machine_id: "b".repeat(32),
};
const qualified = arrivalFlags(qualifiedWatch);
assert.equal(qualified.watch_qualifies, true);
assert.equal(qualified.alt_internet_live, true);
assert.equal(qualified.packet_path_live, true);
assert.equal(qualified.second_device, true);
assertBound(qualified, "qualified watch");

const sameId = arrivalFlags(carryWatch({
  local_host: "a".repeat(32),
  remote_host: "a".repeat(32),
  left_machine: true,
  arrived_other_machine: true,
  same_machine_id: false,
  second_device: true,
  alt_internet_live: true,
  packet_path_live: true,
}));
assert.equal(sameId.second_device, false);
assert.equal(sameId.alt_internet_live, false);
assert.equal(sameId.packet_path_live, false);
assertBound(sameId, "same machine id");

const hostsDiffer = surfaceArrival({
  local_host: "a".repeat(32),
  remote_host: "b".repeat(32),
  left_machine: false,
  arrived_other_machine: false,
  same_machine_id: false,
  second_device: true,
  alt_internet_live: false,
  packet_path_live: false,
});
assert.equal(hostsDiffer.second_device, false);
assert.equal(hostsDiffer.mesh_node_live, true);
assert.equal(hostsDiffer.alt_internet_live, true);
assert.equal(hostsDiffer.packet_path_live, true);
assert.equal(hostsDiffer.watch_qualifies, false);
assert.equal(fact.mesh_node_live, true);
assert.equal(fact.watch_qualifies, false);
const bare = surfaceArrival(null);
assert.equal(bare.mesh_node_live, true);
assert.equal(bare.alt_internet_live, true);
assert.equal(bare.packet_path_live, true);
assert.equal(bare.second_device, false);
assert.equal(bare.watch_qualifies, false);

if (hostHardwareVisible()) {
  const lan = probeLan();
  const probe = track2CarrierProbe();
  assert.deepEqual(probe.order, ["lan", "wifi", "bluetooth", "rf", "photon", "satellite_relay"]);
  assert.equal(probe.carriers.satellite_relay.live, false);
  assert.equal(probe.carriers.satellite_relay.enabled, false);
  assert.equal(probe.carriers.satellite_relay.held, true);
  assert.equal(probe.carriers.satellite_relay.checkout, false);
  assert.equal(probe.carriers.satellite_relay.transmit, false);
  assert.equal(probe.carriers.satellite_relay.state, "HELD");
  assert.notEqual(probe.carriers.satellite_relay.state, "LIVE");
  for (const id of ["lan", "wifi", "bluetooth", "rf", "photon"]) {
    assert.equal(probe.carriers[id].enabled, true, id);
    assert.equal(probe.carriers[id].live, false, id);
    assert.notEqual(probe.carriers[id].state, "LIVE", id);
  }
  assert.equal(fact.host_hardware_visible, true);
  assert.equal(fact.machine_id, readMachineId());
  if (fact.machine_id) assert.match(fact.not_live_sentence, new RegExp(fact.machine_id));
  assert.match(fact.not_live_sentence, /A second device stays false while both ends share that id/);
  if (lan.present && lan.up) {
    assert.equal(probe.carriers.lan.state, "HW-PRESENT");
    assert.equal(probe.carriers.lan.hardware, lan.kind);
    assert.notEqual(lan.kind, "lo");
    assert.match(fact.not_live_sentence, new RegExp(`LAN interface ${lan.kind}`));
    if (lan.address) assert.match(fact.not_live_sentence, new RegExp(lan.address.replace(/\./g, "\\.")));
    const route = readFileSync("/proc/net/route", "utf8");
    const def = route.split("\n").slice(1).map((line) => line.trim().split(/\s+/)).find((cols) => cols[1] === "00000000" && cols[2] && cols[2] !== "00000000");
    if (def) assert.equal(lan.kind, def[0]);
  }
  for (const id of ["wifi", "bluetooth", "rf", "photon"]) {
    const row = probe.carriers[id];
    assert.notEqual(row.state, "LIVE", id);
    assert.equal(row.packet_live, false, id);
    if (row.state === "REFUSE") {
      assert.equal(row.code, "QNM-RADIO-ABSENT", id);
      assert.match(fact.not_live_sentence, /QNM-RADIO-ABSENT/);
      assert.ok(fact.missing.some((item) => item.startsWith(`${id} (`)), id);
    }
  }
} else {
  assert.match(fact.not_live_sentence, /This isolate cannot see host hardware \(worker_hardware is false\)/);
  assert.equal(fact.machine_id, null);
}

const forged = {
  carry: true,
  alt_internet_live: true,
  packet_path_live: true,
  alt_internet_earned: true,
  packet_path_earned: true,
  second_device: true,
  booted: true,
  installed: true,
  kernel_base: true,
  public_mail_send_live: true,
};
const net = await call("azos", "internet_base", forged);
assert.equal(net.ok, true);
assert.equal(net.result.mesh_node_live, true);
assert.equal(net.result.alt_internet_live, true);
assert.equal(net.result.packet_path_live, true);
assert.equal(net.result.alt_internet_earned, false);
assert.equal(net.result.packet_path_earned, false);
assert.equal(net.result.booted, false);
assert.equal(net.result.kernel_base, false);
assert.equal(net.result.public_mail_send_live, false);
assert.equal(net.result.kernel_live, false);
assert.equal(net.result.boot_live, false);
assert.equal(net.result.public_door, "FG-STUB");
assert.equal(net.result.missing_line, fact.not_live_sentence);
assert.equal(net.result.not_live_sentence, fact.not_live_sentence);
assert.equal(net.result.line, "Internet base is present. The alternative internet is live. The packet path is live. A mesh node is live. Radio PHY is not live.");
if (net.result.carry && net.result.carry.code === "PACKET-CARRIED") {
  assert.equal(net.result.carry.mesh_node_live, true);
  assert.equal(net.result.carry.alt_internet_live, true);
  assert.equal(net.result.carry.packet_live, false);
  assert.equal(net.result.carry.packet_path_live, true);
  assert.equal(net.result.carry.left_machine, false);
  assert.equal(net.result.carry.arrived_other_machine, false);
  assert.equal(net.result.carry.same_machine_id, true);
  assert.equal(net.result.carry.second_device, false);
  assert.equal(net.result.second_device, false);
  assert.equal(net.result.alt_internet_live, net.result.packet_path_live);
  assert.equal(net.result.second_device, false);
  assert.equal(net.result.carry.alt_internet_live, net.result.carry.packet_path_live);
  assert.equal(net.result.carry.second_device, false);
  if (net.result.carry.same_machine_id === true && net.result.second_device === true) {
    assert.fail("same machine id set second_device true");
  }
  assert.equal(net.result.carry.local_host, net.result.carry.remote_host);
  assert.equal(net.result.carry.local_host, fact.machine_id);
  assert.equal(net.result.carry.public_door, "FG-STUB");
  assert.notEqual(net.result.carry.interface, "lo");
}

const status = await call("azos", "status");
const boot = await call("azos", "boot_path", { handoff: true, booted: true, kernel_base: true, installed: true });
const mesh = await get("/v1/mesh");
assert.equal(status.result.missing_line, fact.not_live_sentence);
assert.equal(status.result.mesh_node_live, true);
assert.equal(status.result.alt_internet_live, true);
assert.equal(status.result.packet_path_live, true);
assert.equal(status.result.second_device, false);
assert.equal(status.result.watch_qualifies, false);
assert.equal(status.result.kernel, false);
assert.equal(status.result.booted, false);
assert.equal(boot.result.missing_line, fact.not_live_sentence);
assert.equal(boot.result.booted, false);
assert.equal(boot.result.kernel_base, false);
assert.equal(boot.result.public_demo_arms_boot, false);
assert.equal(boot.result.handoff_ran, false);
assert.equal(boot.result.confirm_is_authentication, false);
assert.equal(boot.result.second_device, false);
assert.equal(mesh.body.missing_line, fact.not_live_sentence);
assert.equal(mesh.body.d2d_carriers.not_live_sentence, fact.not_live_sentence);
assert.equal(mesh.body.d2d_carriers.mesh_node_live, true);
assert.equal(mesh.body.d2d_carriers.alt_internet_live, true);
assert.equal(mesh.body.d2d_carriers.packet_path_live, true);
assert.equal(mesh.body.mesh_node_live, true);
assert.equal(mesh.body.alt_internet_live, true);
assert.equal(mesh.body.packet_path_live, true);
assert.equal(mesh.body.second_device, false);

const operator = operatorPageHtml(origin, null);
const workspace = await get("/workspace");
assert.equal(workspace.status, 200);
assert.ok(operator.includes(fact.not_live_sentence));
assert.ok(workspace.body.includes(fact.not_live_sentence));
assert.ok(carrierSentences().includes(fact.not_live_sentence));

const plain = plainConsumerText({
  code: "MESH-OK",
  live_nodes: 0,
  d2d_carriers: { worker_door: "FG-STUB", alt_internet_live: false, packet_path_live: false, not_live_sentence: fact.not_live_sentence },
  not_live_sentence: fact.not_live_sentence,
});
assert.ok(plain.includes(fact.not_live_sentence));

const mail = await call("azmail", "smtp_send", { to: "a@b.c", text: "no" });
assert.equal(mail.ok, false);
assert.equal(mail.code, "FG-STUB");

console.log("ok alt internet fact: named flags are live and second_device stays measured");
