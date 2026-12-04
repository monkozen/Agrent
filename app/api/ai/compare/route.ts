
import { NextResponse } from "next/server";

import { getAvailableAIEquipment } from "@/lib/gemini/equipment-service";
import { compareEquipmentFacts } from "@/lib/gemini/comparison";
import { generateComparisonExplanation } from "@/lib/gemini/comparison-explainer";
import { requireApiRole } from "@/lib/auth/require-api-role";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-body";
import { validateComparisonInput } from "@/lib/security/ai-validation";

export async function POST(request: Request) {
  try {
    // Authentication and authorization
    const authorization = await requireApiRole([
      "farmer",
      "owner",
    ]);

    if (!authorization.ok) {
      return authorization.response;
    }

    // Persistent rate limiting
    const rateLimit = await enforceRateLimit(
      authorization.userId,
      "ai_compare"
    );

    if (!rateLimit.allowed) {
      return rateLimit.response;
    }

    // Request body protection
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    // Runtime input validation
    const validation = validateComparisonInput(body.data);

    if (!validation.ok) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error,
        },
        { status: 400 }
      );
    }

    const { equipmentAId, equipmentBId } = validation.data;

    // Only load equipment with available status.
    const availableEquipment =
      await getAvailableAIEquipment();

    // Verify that both equipment items exist
    // and are currently available.
    const equipmentA = availableEquipment.find(
      (equipment) => equipment.id === equipmentAId
    );

    const equipmentB = availableEquipment.find(
      (equipment) => equipment.id === equipmentBId
    );

    if (!equipmentA || !equipmentB) {
      return NextResponse.json(
        {
          success: false,
          error:
            "One or both selected equipment items are unavailable or do not exist.",
        },
        { status: 404 }
      );
    }

    // Generate factual equipment comparison
    const comparison = compareEquipmentFacts(
      equipmentA,
      equipmentB
    );

    let aiExplanation: string | null = null;
    let aiModel: string | null = null;
    let aiAvailable = false;

    // Generate AI explanation
    try {
      const aiResult =
        await generateComparisonExplanation(
          comparison
        );

      aiExplanation = aiResult.explanation;
      aiModel = aiResult.model;
      aiAvailable = true;
    } catch (error) {
      console.error(
        "Gemini comparison explanation failed:",
        error
      );

      // Factual comparison must still work
      // even if Gemini is unavailable.
      aiExplanation = null;
      aiModel = null;
      aiAvailable = false;
    }

    return NextResponse.json({
      success: true,

      comparison,

      ai: {
        available: aiAvailable,
        model: aiModel,
        explanation: aiExplanation,
      },
    });
  } catch (error) {
    console.error("Equipment comparison error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to compare equipment.",
      },
      { status: 500 }
    );
  }
}
