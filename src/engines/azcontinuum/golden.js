/**
 * Embedded AZContinuum v0.1 golden vector.
 * RFC 8032 Ed25519 test key 1. Not a production identity key.
 * Worker isolate has no filesystem, so the fixture lives in source.
 *
 * Author: Aziel Eliab only.
 */

export const GOLDEN = Object.freeze({
  schema: "azc.golden.v1",
  public_key: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
  node: "21fe31dfa154a261626bf854046fd2271b7bed4b6abe45aa58877ef47f9721b9",
  salt_hex: "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
  commitment: "b5e5d3ad4de07559a52bd561333a3e283403a6236373b9f122de5967ab4acdbf",
  event_id: "d36bbbd7fe1a1c6ef495c94b1f538ad3c044e9f0f12bf08d04ba24d78019761c",
  set_root: "184b198691597f0b02b104903364a9a3a360a2f0decebdd187e1d599dea5f10c",
  sig: "4978a0d31a1991df53e76475f2a63b85ae9b6bf0a55d18aa26bde0f4bf78045f42fa9f3c4358aaaef9679d4de8e185f96b2a38be927f8eb3acb5e5b0f028060f",
  canonical_core:
    '{"commitment":"b5e5d3ad4de07559a52bd561333a3e283403a6236373b9f122de5967ab4acdbf","consent":true,"kind":"release","node":"21fe31dfa154a261626bf854046fd2271b7bed4b6abe45aa58877ef47f9721b9","prev":null,"projection":{"class":"held","country":"unknown","domain":"INF","layer":"golden-vector","year":"unknown"},"refs":[],"schema":"azc.event.v1","scope":"public","seq":0,"software":"azcontinuum"}',
  payload: Object.freeze({
    class: "held",
    country: "unknown",
    domain: "INF",
    layer: "golden-vector",
    rail: "held",
    selector: "local:synthetic",
    year: "unknown",
  }),
  core: Object.freeze({
    commitment: "b5e5d3ad4de07559a52bd561333a3e283403a6236373b9f122de5967ab4acdbf",
    consent: true,
    kind: "release",
    node: "21fe31dfa154a261626bf854046fd2271b7bed4b6abe45aa58877ef47f9721b9",
    prev: null,
    projection: Object.freeze({
      class: "held",
      country: "unknown",
      domain: "INF",
      layer: "golden-vector",
      year: "unknown",
    }),
    refs: Object.freeze([]),
    schema: "azc.event.v1",
    scope: "public",
    seq: 0,
    software: "azcontinuum",
  }),
  event: Object.freeze({
    core: Object.freeze({
      commitment: "b5e5d3ad4de07559a52bd561333a3e283403a6236373b9f122de5967ab4acdbf",
      consent: true,
      kind: "release",
      node: "21fe31dfa154a261626bf854046fd2271b7bed4b6abe45aa58877ef47f9721b9",
      prev: null,
      projection: Object.freeze({
        class: "held",
        country: "unknown",
        domain: "INF",
        layer: "golden-vector",
        year: "unknown",
      }),
      refs: Object.freeze([]),
      schema: "azc.event.v1",
      scope: "public",
      seq: 0,
      software: "azcontinuum",
    }),
    id: "d36bbbd7fe1a1c6ef495c94b1f538ad3c044e9f0f12bf08d04ba24d78019761c",
    sig: "4978a0d31a1991df53e76475f2a63b85ae9b6bf0a55d18aa26bde0f4bf78045f42fa9f3c4358aaaef9679d4de8e185f96b2a38be927f8eb3acb5e5b0f028060f",
  }),
  checkpoint: Object.freeze({
    core: Object.freeze({
      count: 1,
      frontier: "d36bbbd7fe1a1c6ef495c94b1f538ad3c044e9f0f12bf08d04ba24d78019761c",
      node: "21fe31dfa154a261626bf854046fd2271b7bed4b6abe45aa58877ef47f9721b9",
      root: "184b198691597f0b02b104903364a9a3a360a2f0decebdd187e1d599dea5f10c",
      schema: "azc.checkpoint.v1",
      scope: "public",
    }),
    id: "509f26ec4a9f28a3b3dbcd91fcc4955f0a44980954ba29ce9ca9b0aa5b2ce04f",
    sig: "b37e9f3451bb63ec433ec74b6fed9a6547fd3e83a666b203ae16a64bd5ac1082ba3ecf876fea53519a6e7c8b986e6cd7a0dc4d3eca9126ad042e1dc7b34bcd05",
  }),
});
