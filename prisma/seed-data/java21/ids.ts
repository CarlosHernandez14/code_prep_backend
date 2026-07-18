export function stableQuestionId(sequence: number): string {
  return stableUuid("4000", sequence);
}

export function stableInitialRevisionId(sequence: number): string {
  return stableUuid("4001", sequence);
}

export function stableOptionId(sequence: number, position: number, version = 1): string {
  if (!Number.isSafeInteger(version) || version < 1 || version > 255) {
    throw new Error(`Option version must be between 1 and 255; received ${version}`);
  }
  if (!Number.isSafeInteger(position) || position < 0 || position > 255) {
    throw new Error(`Option position must be between 0 and 255; received ${position}`);
  }
  const value = version === 1
    ? BigInt(sequence * 16 + position)
    : (BigInt(version) << 40n) | (BigInt(sequence) << 8n) | BigInt(position);
  return stableUuid("4002", value);
}

function stableUuid(group: "4000" | "4001" | "4002", value: number | bigint): string {
  const suffix = value.toString(16).padStart(12, "0");
  return `21a08300-0000-${group}-8000-${suffix}`;
}
