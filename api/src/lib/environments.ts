export type EnvironmentVariable = {
  key: string;
  value: string;
  secret: boolean;
};

export type EnvironmentVariableInput = {
  key: string;
  value?: string | null;
  secret?: boolean;
};

export type MaskedEnvironmentVariable = {
  key: string;
  value: string | null;
  secret: boolean;
  hasValue: boolean;
};

export const ENVIRONMENT_REF_PREFIX = "environment";

export function maskVariables(
  variables: EnvironmentVariable[]
): MaskedEnvironmentVariable[] {
  return variables.map(({ key, value, secret }) => ({
    key,
    secret,
    value: secret ? null : value,
    hasValue: value !== "",
  }));
}

export function mergeVariables({
  previous,
  next,
}: {
  previous: EnvironmentVariable[];
  next: EnvironmentVariableInput[];
}): EnvironmentVariable[] {
  const previousByKey = new Map(
    previous.map((variable) => [variable.key, variable])
  );

  return next.map(({ key, value, secret = false }) => {
    const kept = previousByKey.get(key);
    const isUnchangedSecret = secret && value == null && kept?.secret === true;

    return {
      key,
      secret,
      value: isUnchangedSecret ? kept.value : value ?? "",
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

export function valuesOf(
  variables: EnvironmentVariable[] | null | undefined
): Record<string, string> {
  return Object.fromEntries(
    (variables ?? []).map(({ key, value }) => [key, value])
  );
}
