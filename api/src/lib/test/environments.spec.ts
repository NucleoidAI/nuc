import { describe, it } from "bun:test";
import assert from "assert";

import {
  isReservedProcessKey,
  maskVariables,
  mergeVariables,
  processEnvOf,
  valuesOf,
  variablesFor,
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

describe("MCP server scoped variables", () => {
  const variables = [
    { key: "SAME_API_KEY", value: "for-a", secret: true, serverId: "server_a" },
    { key: "SAME_API_KEY", value: "for-b", secret: true, serverId: "server_b" },
    { key: "SAME_API_KEY", value: "shared", secret: true },
    { key: "BASE_URL", value: "https://dev.example", secret: false },
  ];

  it("gives each server its own value for the same key", () => {
    assert.deepEqual(
      valuesOf(variablesFor({ variables, serverId: "server_a" })),
      { SAME_API_KEY: "for-a", BASE_URL: "https://dev.example" }
    );
    assert.deepEqual(
      valuesOf(variablesFor({ variables, serverId: "server_b" })),
      { SAME_API_KEY: "for-b", BASE_URL: "https://dev.example" }
    );
  });

  it("falls back to shared values without a matching server", () => {
    const shared = { SAME_API_KEY: "shared", BASE_URL: "https://dev.example" };

    assert.deepEqual(
      valuesOf(variablesFor({ variables, serverId: "server_c" })),
      shared
    );
    assert.deepEqual(valuesOf(variablesFor({ variables })), shared);
  });

  it("keeps the stored secret of each server apart", () => {
    assert.deepEqual(
      mergeVariables({
        previous: variables,
        next: variables.map((variable) => ({ ...variable, value: null })),
      }).slice(0, 3),
      variables.slice(0, 3)
    );
  });

  it("does not hand one server's secret to another", () => {
    assert.deepEqual(
      mergeVariables({
        previous: variables.slice(0, 1),
        next: [
          {
            key: "SAME_API_KEY",
            value: null,
            secret: true,
            serverId: "server_b",
          },
        ],
      }),
      [{ key: "SAME_API_KEY", value: "", secret: true, serverId: "server_b" }]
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
