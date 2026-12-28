/**
 * Best-effort analytics person deletion.
 * Requires POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID.
 * If those are unset, Halo does not claim analytics copies were deleted.
 */

export async function deleteAnalyticsPerson(
  distinctId: string,
): Promise<{ attempted: boolean; ok: boolean; message?: string }> {
  const personalKey = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = process.env.POSTHOG_PROJECT_ID?.trim();
  const host =
    process.env.POSTHOG_API_HOST?.trim() ||
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() ||
    "https://us.posthog.com";

  if (!personalKey || !projectId) {
    return { attempted: false, ok: true };
  }

  try {
    const response = await fetch(
      `${host.replace(/\/$/, "")}/api/projects/${projectId}/persons/?distinct_id=${encodeURIComponent(distinctId)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${personalKey}` },
      },
    );
    if (!response.ok) {
      return {
        attempted: true,
        ok: false,
        message: "Could not look up analytics data for deletion.",
      };
    }
    const payload = (await response.json()) as {
      results?: Array<{ id?: string | number }>;
    };
    const personId = payload.results?.[0]?.id;
    if (personId == null) {
      return { attempted: true, ok: true };
    }

    const del = await fetch(
      `${host.replace(/\/$/, "")}/api/projects/${projectId}/persons/${personId}/`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${personalKey}` },
      },
    );
    if (!del.ok) {
      return {
        attempted: true,
        ok: false,
        message: "Could not delete analytics data.",
      };
    }
    return { attempted: true, ok: true };
  } catch {
    return {
      attempted: true,
      ok: false,
      message: "Could not delete analytics data.",
    };
  }
}
