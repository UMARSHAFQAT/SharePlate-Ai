import { apiOk, parseJsonBody, withSupabase } from "@/lib/server/api";
import { getProfileState, patchProfileState } from "@/lib/server/repository";
import { profilePatchPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const auth = await requireViewer(undefined, { allowInactive: true });
    if (!auth.ok) return auth.response;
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
    const auth = await requireViewer(undefined, { allowInactive: true });
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, profilePatchPayloadSchema);
    if (!body.ok) return body.response;
    return apiOk(await patchProfileState(body.data));
  });
}
