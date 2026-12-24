export function serverIdOf(action: string): string {
  return action.split(":")[0].toLowerCase();
}
