import type { EnvironmentVariable } from "../../hooks/useEnvironments";
import type {
  EnvironmentVariableDeclaration,
  MCPServer,
} from "../../hooks/useMCPServers";

export type VariableRow = {
  id: string;
  index: number | null;
  variable: EnvironmentVariable;
  declaration?: EnvironmentVariableDeclaration;
};

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function isBlankVariable({ key, value }: EnvironmentVariable): boolean {
  return !key && !value;
}

export function filledVariablesOf(
  variables: EnvironmentVariable[]
): EnvironmentVariable[] {
  return variables.filter((variable) => !isBlankVariable(variable));
}

export function keyErrorOf(
  variables: EnvironmentVariable[],
  index: number
): string {
  const { key, serverId } = variables[index];
  if (isBlankVariable(variables[index])) return "";
  if (!key) return "Enter a key";
  if (!KEY_PATTERN.test(key)) return "Use letters, digits and _";
  const isDuplicate = variables.some(
    (other, otherIndex) =>
      otherIndex !== index && other.key === key && other.serverId === serverId
  );
  return isDuplicate ? "This key is already used" : "";
}

export function isSameVariables(
  left: EnvironmentVariable[],
  right: EnvironmentVariable[]
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function referenceOf(key: string): string {
  return `environment.${key}`;
}

function hasStoredValue({ value, hasValue }: EnvironmentVariable): boolean {
  return value === null ? hasValue !== false : value !== "";
}

export function hasSharedValue(
  variables: EnvironmentVariable[],
  key: string
): boolean {
  return variables.some(
    (variable) =>
      !variable.serverId && variable.key === key && hasStoredValue(variable)
  );
}

export function rowsOf({
  variables,
  serverId,
  declarations,
}: {
  variables: EnvironmentVariable[];
  serverId?: string;
  declarations: EnvironmentVariableDeclaration[];
}): VariableRow[] {
  const scoped = variables
    .map((variable, index) => ({ variable, index }))
    .filter(({ variable }) => variable.serverId === serverId);

  const declared = declarations.map((declaration) => {
    const stored = scoped.find(
      ({ variable }) => variable.key === declaration.name
    );

    return {
      id: `declared:${declaration.name}`,
      index: stored?.index ?? null,
      declaration,
      variable: stored?.variable ?? {
        key: declaration.name,
        value: "",
        secret: declaration.isSecret ?? false,
        ...(serverId && { serverId }),
      },
    };
  });

  const declaredIndexes = new Set(declared.map(({ index }) => index));

  return [
    ...declared,
    ...scoped
      .filter(({ index }) => !declaredIndexes.has(index))
      .map(({ variable, index }) => ({ id: String(index), variable, index })),
  ];
}

export function hasMissingRequired({
  variables,
  server,
}: {
  variables: EnvironmentVariable[];
  server: MCPServer;
}): boolean {
  return (server.environmentVariables ?? []).some(
    ({ name, isRequired, default: defaultValue }) =>
      isRequired &&
      defaultValue === undefined &&
      !hasSharedValue(variables, name) &&
      !variables.some(
        (variable) =>
          variable.serverId === server.id &&
          variable.key === name &&
          hasStoredValue(variable)
      )
  );
}
