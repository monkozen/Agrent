
import "server-only";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type RateLimitScope =
  | "ai_recommendations"
  | "ai_compare"
  | "equipment_available";

type RateLimitResult =
  | {
      allowed: true;
    }
  | {
      allowed: false;
      response: NextResponse;
    };

export async function enforceRateLimit(
  userId: string,
  scope: RateLimitScope
): Promise<RateLimitResult> {
  try {
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc(
      "consume_api_rate_limit",
      {
        p_user_id: userId,
        p_scope: scope,
      }
    );

    // Check for database RPC errors.
    if (error) {
      console.error("Rate limit RPC error:", {
        code: error.code,
        message: error.message,
      });

      throw new Error("Rate limit RPC failed.");
    }

    const result = data?.[0];

    // Validate the database response.
    if (!result || typeof result.allowed !== "boolean") {
      console.error("Invalid rate limit response.");

      throw new Error("Invalid rate limit response.");
    }

    // Reject requests that exceed the allowed quota.
    if (!result.allowed) {
      const retryAfter = Math.max(
        1,
        Number(result.retry_after) || 60
      );

      return {
        allowed: false,
        response: NextResponse.json(
          {
            error: "Too many requests. Please try again later.",
            retryAfter,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(retryAfter),
              "Cache-Control": "no-store",
            },
          }
        ),
      };
    }

    return { allowed: true };
  } catch (error) {
    console.error(
      "API rate limit verification failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    // Fail closed if rate limit verification is unavailable.
    return {
      allowed: false,
      response: NextResponse.json(
        {
          error:
            "Service temporarily unavailable. Please try again later.",
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      ),
    };
  }
}
