
import { NextResponse } from "next/server";

import { getAvailableAIEquipment } from "@/lib/gemini/equipment-service";
import { rankEquipment } from "@/lib/gemini/recommendation";
import { requireApiRole } from "@/lib/auth/require-api-role";
import { generateRecommendationExplanation } from "@/lib/gemini/recommendation-explainer";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-body";
import { validateRecommendationInput } from "@/lib/security/ai-validation";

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
      "ai_recommendations"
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
    const validation = validateRecommendationInput(body.data);

    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const input = validation.data;

    // Retrieve available equipment
    const equipment = await getAvailableAIEquipment();

    // Rank equipment based on validated criteria
    const recommendations = rankEquipment(
      equipment,
      input,
      5
    );

    let aiExplanation: string | null = null;
    let aiModel: string | null = null;
    let aiAvailable = false;

    // Generate AI explanation
    if (recommendations.length > 0) {
      try {
        const aiResult =
          await generateRecommendationExplanation(
            input,
            recommendations
          );

        aiExplanation = aiResult.explanation;
        aiModel = aiResult.model;
        aiAvailable = true;
      } catch (error) {
        console.error(
          "Gemini recommendation explanation failed:",
          error
        );

        // Gemini failure must not destroy
        // the factual recommendations.
        aiExplanation = null;
        aiModel = null;
        aiAvailable = false;
      }
    }

    return NextResponse.json({
      totalAvailableEquipment: equipment.length,

      recommendationCount: recommendations.length,

      recommendations,

      message:
        recommendations.length === 0
          ? "No available equipment matches all of the requested requirements."
          : "Matching equipment found.",

      ai: {
        available: aiAvailable,
        model: aiModel,
        explanation: aiExplanation,
      },
    });
  } catch (error) {
    console.error("Recommendation API error:", error);

    return NextResponse.json(
      {
        error: "Unable to generate recommendations.",
      },
      { status: 500 }
    );
  }
}
