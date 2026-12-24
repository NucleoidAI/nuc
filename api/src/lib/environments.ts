export type EnvironmentVariable = {
  key: string;
  value: string;
  secret: boolean;
  serverId?: string;
};

export type EnvironmentVariableInput = {
  key: string;
  value?: string | null;
  secret?: boolean;
  serverId?: string | null;
};

export type MaskedEnvironmentVariable = {
  key: string;
  value: string | null;
  secret: boolean;
  hasValue: boolean;
  serverId?: string;
};

export type EnvironmentVariableDeclaration = {
  name: string;
  description?: string;
  isRequired?: boolean;
  isSecret?: boolean;
  default?: string;
};

export const ENVIRONMENT_REF_PREFIX = "environment";

export function scopedKeyOf({
  key,
  serverId,
}: {
  key: string;
  serverId?: string | null;
}): string {
  return `${serverId ?? ""}:${key}`;
}

export function maskVariables(
  variables: EnvironmentVariable[]
): MaskedEnvironmentVariable[] {
  return variables.map(({ key, value, secret, serverId }) => ({
    key,
    secret,
    value: secret ? null : value,
    hasValue: value !== "",
    ...(serverId && { serverId }),
  }));
}

export function mergeVariables({
  previous,
  next,
}: {
  previous: EnvironmentVariable[];
  next: EnvironmentVariableInput[];
}): EnvironmentVariable[] {
  const previousByScopedKey = new Map(
    previous.map((variable) => [scopedKeyOf(variable), variable])
  );

  return next.map(({ key, value, secret = false, serverId }) => {
    const kept = previousByScopedKey.get(scopedKeyOf({ key, serverId }));
    const isUnchangedSecret = secret && value == null && kept?.secret === true;

    return {
      key,
      secret,
      value: isUnchangedSecret ? kept.value : value ?? "",
      ...(serverId && { serverId }),
    };
  });
}

const RESERVED_PROCESS_KEYS = new Set([
  "PATH",
  "IFS",
  "HOME",
  "SHELL",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "PYTHONPATH",
  "PYTHONSTARTUP",
  "GCONV_PATH",
]);

const RESERVED_PROCESS_PREFIXES = ["LD_", "DYLD_", "BUN_", "NODE_"];

export function isReservedProcessKey(key: string): boolean {
  const upper = key.toUpperCase();

  return (
    RESERVED_PROCESS_KEYS.has(upper) ||
    RESERVED_PROCESS_PREFIXES.some((prefix) => upper.startsWith(prefix))
  );
}

export function processEnvOf(
  values: Record<string, string>
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => !isReservedProcessKey(key))
  );
}

export function variablesFor({
  variables,
  serverId,
}: {
  variables: EnvironmentVariable[] | null | undefined;
  serverId?: string | null;
}): EnvironmentVariable[] {
  const all = variables ?? [];
  const shared = all.filter((variable) => !variable.serverId);

  if (!serverId) return shared;

  return [
    ...shared,
    ...all.filter((variable) => variable.serverId === serverId),
  ];
}

export function defaultsOf(
  declarations: EnvironmentVariableDeclaration[] | null | undefined
): Record<string, string> {
  return Object.fromEntries(
    (declarations ?? []).flatMap(({ name, default: value }) =>
      value === undefined ? [] : [[name, value]]
    )
  );
}

export function valuesOf(
  variables: EnvironmentVariable[] | null | undefined
): Record<string, string> {
  return Object.fromEntries(
    (variables ?? []).map(({ key, value }) => [key, value])
  );
}
