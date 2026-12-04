
import { NextResponse, connection } from "next/server";

import { getAvailableAIEquipment } from "@/lib/gemini/equipment-service";
import { requireApiRole } from "@/lib/auth/require-api-role";

export async function GET() {
  // Prevent execution during prerendering because
  // the Supabase server client reads request cookies.
  await connection();

  try {
    // Authentication and authorization
    const authorization = await requireApiRole([
      "farmer",
      "owner",
    ]);

    if (!authorization.ok) {
      return authorization.response;
    }

    const equipment = await getAvailableAIEquipment();

    return NextResponse.json({
      success: true,
      count: equipment.length,
      equipment,
    });
  } catch (error) {
    console.error(
      "Failed to load available equipment:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "Unable to load available equipment.",
      },
      { status: 500 }
    );
  }
}
