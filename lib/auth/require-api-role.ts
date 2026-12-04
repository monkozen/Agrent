
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/auth/require-role";

type ApiAuthorizationResult =
  | {
      ok: true;
      userId: string;
      role: AppRole;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireApiRole(
  allowedRoles: readonly AppRole[]
): Promise<ApiAuthorizationResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, account_status")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.error("API authorization profile lookup failed.");

    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to verify account permissions." },
        { status: 503 }
      ),
    };
  }

  if (!profile || profile.account_status !== "active") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Your account is not authorized." },
        { status: 403 }
      ),
    };
  }

  const role = profile.role as AppRole;

  if (!allowedRoles.includes(role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "You do not have permission to access this resource." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    userId: user.id,
    role,
  };
}
