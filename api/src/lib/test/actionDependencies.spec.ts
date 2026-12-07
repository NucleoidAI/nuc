import { describe, it } from "bun:test";
import assert from "assert";

import { actionDependencyErrors } from "../actionDependencies";
import actions from "../../actions/actions.json";

const node = (id: string, action?: string) => ({
  id,
  properties: { label: id, action },
});

const dependenciesOf = (action: string) =>
  ({ "PLATFORM:create_vm": ["PLATFORM:message_user"] })[action];

describe("actionDependencyErrors", () => {
  it("accepts a blueprint that contains the required action", () => {
    assert.deepStrictEqual(
      actionDependencyErrors({
        nodes: [
          node("Create VM", "PLATFORM:create_vm"),
          node("Share VM Details", "PLATFORM:message_user"),
        ],
        dependenciesOf,
      }),
      [],
    );
  });

  it("reports a node whose required action is missing from the blueprint", () => {
    assert.deepStrictEqual(
      actionDependencyErrors({
        nodes: [node("Create VM", "PLATFORM:create_vm")],
        dependenciesOf,
      }),
      [
        'Node "Create VM" uses PLATFORM:create_vm, which requires a PLATFORM:message_user node in the same blueprint',
      ],
    );
  });

  it("ignores nodes without an action", () => {
    assert.deepStrictEqual(
      actionDependencyErrors({ nodes: [node("Start")], dependenciesOf }),
      [],
    );
  });
});

describe("actions.json dependsOn", () => {
  it("only references actions that exist", () => {
    const known = new Set(actions.map(({ action }) => action));
    const unknown = actions
      .flatMap(({ dependsOn }: { dependsOn?: string[] }) => dependsOn ?? [])
      .filter((action) => !known.has(action));

    assert.deepStrictEqual(unknown, []);
  });
});
