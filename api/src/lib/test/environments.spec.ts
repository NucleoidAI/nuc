import { describe, it } from "bun:test";
import assert from "assert";

import {
  isReservedProcessKey,
  maskVariables,
  mergeVariables,
  processEnvOf,
  valuesOf,
} from "../environments";
import { resolveParameterRefs } from "../parameterRefs";

describe("maskVariables", () => {
  it("hides the value of a secret variable", () => {
    assert.deepEqual(
      maskVariables([{ key: "API_KEY", value: "s3cr3t", secret: true }]),
      [{ key: "API_KEY", value: null, secret: true, hasValue: true }]
    );
  });

  it("reports an empty secret as having no value", () => {
    assert.deepEqual(
      maskVariables([{ key: "API_KEY", value: "", secret: true }]),
      [{ key: "API_KEY", value: null, secret: true, hasValue: false }]
    );
  });

  it("keeps the value of a plain variable", () => {
    assert.deepEqual(
      maskVariables([
        { key: "BASE_URL", value: "https://dev.example", secret: false },
      ]),
      [
        {
          key: "BASE_URL",
          value: "https://dev.example",
          secret: false,
          hasValue: true,
        },
      ]
    );
  });
});

describe("mergeVariables", () => {
  const previous = [
    { key: "API_KEY", value: "s3cr3t", secret: true },
    { key: "BASE_URL", value: "https://dev.example", secret: false },
  ];

  it("keeps a stored secret when the update sends no value", () => {
    assert.deepEqual(
      mergeVariables({
        previous,
        next: [{ key: "API_KEY", value: null, secret: true }],
      }),
      [{ key: "API_KEY", value: "s3cr3t", secret: true }]
    );
  });

  it("replaces a stored secret when the update sends a value", () => {
    assert.deepEqual(
      mergeVariables({
        previous,
        next: [{ key: "API_KEY", value: "rotated", secret: true }],
      }),
      [{ key: "API_KEY", value: "rotated", secret: true }]
    );
  });

  it("does not reveal a plain value as a secret that was never stored", () => {
    assert.deepEqual(
      mergeVariables({
        previous,
        next: [{ key: "BASE_URL", value: null, secret: true }],
      }),
      [{ key: "BASE_URL", value: "", secret: true }]
    );
  });

  it("drops variables missing from the update", () => {
    assert.deepEqual(
      mergeVariables({
        previous,
        next: [{ key: "BASE_URL", value: "https://prod.example" }],
      }),
      [{ key: "BASE_URL", value: "https://prod.example", secret: false }]
    );
  });
});

describe("valuesOf", () => {
  it("maps variables to a key value record", () => {
    assert.deepEqual(
      valuesOf([
        { key: "API_KEY", value: "s3cr3t", secret: true },
        { key: "BASE_URL", value: "https://dev.example", secret: false },
      ]),
      { API_KEY: "s3cr3t", BASE_URL: "https://dev.example" }
    );
  });

  it("returns an empty record without variables", () => {
    assert.deepEqual(valuesOf(null), {});
  });
});

describe("environment references", () => {
  it("resolves an environment variable through $ref", () => {
    assert.deepEqual(
      resolveParameterRefs(
        { url: { $ref: "environment.BASE_URL" } },
        { environment: { BASE_URL: "https://staging.example" } }
      ),
      { url: "https://staging.example" }
    );
  });

  it("fails when the selected environment lacks the variable", () => {
    assert.throws(() =>
      resolveParameterRefs(
        { url: { $ref: "environment.BASE_URL" } },
        { environment: {} }
      )
    );
  });
});

describe("processEnvOf", () => {
  it("passes every environment variable to the MCP process", () => {
    assert.deepEqual(
      processEnvOf({
        FEDEX_API_URL: "https://ship.nuc.land",
        STRIPE_API_URL: "https://pay.nuc.land",
      }),
      {
        FEDEX_API_URL: "https://ship.nuc.land",
        STRIPE_API_URL: "https://pay.nuc.land",
      }
    );
  });

  it("drops keys that would change how the process runs", () => {
    assert.deepEqual(
      processEnvOf({
        PATH: "/tmp",
        path: "/tmp",
        NODE_OPTIONS: "--require x",
        LD_PRELOAD: "x.so",
        FEDEX_API_URL: "https://ship.nuc.land",
      }),
      { FEDEX_API_URL: "https://ship.nuc.land" }
    );
  });
});

describe("isReservedProcessKey", () => {
  it("matches reserved names and prefixes in any case", () => {
    assert.equal(isReservedProcessKey("Home"), true);
    assert.equal(isReservedProcessKey("dyld_insert_libraries"), true);
    assert.equal(isReservedProcessKey("NODEPOOL_URL"), false);
  });
});
