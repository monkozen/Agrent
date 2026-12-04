
import type { RecommendationInput } from "@/lib/gemini/types";

type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

type ComparisonInput = {
  equipmentAId: string;
  equipmentBId: string;
};

const textFields = [
  "crop",
  "activity",
  "category",
  "location",
] as const;

const numericFields = [
  "maxBudget",
  "minHorsepower",
] as const;

const allowedRecommendationFields = new Set<string>([
  ...textFields,
  ...numericFields,
]);

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function validateRecommendationInput(
  value: unknown
): ValidationResult<RecommendationInput> {
  if (!isObject(value)) {
    return {
      ok: false,
      error: "Invalid recommendation request.",
    };
  }

  for (const key of Object.keys(value)) {
    if (!allowedRecommendationFields.has(key)) {
      return {
        ok: false,
        error: "Unexpected recommendation field.",
      };
    }
  }

  const input: RecommendationInput = {};

  for (const field of textFields) {
    const fieldValue = value[field];

    if (fieldValue === undefined) continue;

    if (typeof fieldValue !== "string") {
      return {
        ok: false,
        error: `${field} must be a string.`,
      };
    }

    const cleaned = fieldValue.trim();
    const maxLength = field === "location" ? 150 : 100;

    if (cleaned.length > maxLength) {
      return {
        ok: false,
        error: `${field} must not exceed ${maxLength} characters.`,
      };
    }

    if (cleaned.length > 0) {
      input[field] = cleaned;
    }
  }

  for (const field of numericFields) {
    const fieldValue = value[field];

    if (fieldValue === undefined) continue;

    const maximum =
      field === "maxBudget" ? 1000000000 : 10000;

    if (
      typeof fieldValue !== "number" ||
      !Number.isFinite(fieldValue) ||
      fieldValue <= 0 ||
      fieldValue > maximum
    ) {
      return {
        ok: false,
        error: `${field} must be a positive number within the allowed range.`,
      };
    }

    input[field] = fieldValue;
  }

  if (Object.keys(input).length === 0) {
    return {
      ok: false,
      error: "Please provide at least one recommendation criterion.",
    };
  }

  return {
    ok: true,
    data: input,
  };
}

export function validateComparisonInput(
  value: unknown
): ValidationResult<ComparisonInput> {
  if (!isObject(value)) {
    return {
      ok: false,
      error: "Invalid comparison request.",
    };
  }

  if (
    Object.keys(value).some(
      (key) =>
        key !== "equipmentAId" &&
        key !== "equipmentBId"
    )
  ) {
    return {
      ok: false,
      error: "Unexpected comparison field.",
    };
  }

  const { equipmentAId, equipmentBId } = value;

  if (
    typeof equipmentAId !== "string" ||
    typeof equipmentBId !== "string"
  ) {
    return {
      ok: false,
      error: "Please select two equipment items to compare.",
    };
  }

  const idA = equipmentAId.trim().toLowerCase();
  const idB = equipmentBId.trim().toLowerCase();

  if (
    !uuidPattern.test(idA) ||
    !uuidPattern.test(idB)
  ) {
    return {
      ok: false,
      error: "Invalid equipment ID.",
    };
  }

  if (idA === idB) {
    return {
      ok: false,
      error: "Please select two different equipment items.",
    };
  }

  return {
    ok: true,
    data: {
      equipmentAId: idA,
      equipmentBId: idB,
    },
  };
}
