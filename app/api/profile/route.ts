import { apiOk, parseJsonBody, withSupabase } from "@/lib/server/api";
import { getProfileState, patchProfileState } from "@/lib/server/repository";
import { profilePatchPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const bundle = await getProfileState();
    return apiOk({
      profile: bundle.profile,
      preferences: bundle.preferences,
      readNotificationIds: bundle.readNotificationIds,
    });
  });
}

export async function PATCH(request: Request) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, profilePatchPayloadSchema);
    if (!body.ok) return body.response;
    return apiOk(await patchProfileState(body.data));
  });
}
