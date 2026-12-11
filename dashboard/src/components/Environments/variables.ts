import type { EnvironmentVariable } from "../../hooks/useEnvironments";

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
  const { key } = variables[index];
  if (isBlankVariable(variables[index])) return "";
  if (!key) return "Enter a key";
  if (!KEY_PATTERN.test(key)) return "Use letters, digits and _";
  const isDuplicate = variables.some(
    (other, otherIndex) => otherIndex !== index && other.key === key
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
