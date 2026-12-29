import { NextResponse } from "next/server";
import { isPlanet, selectPrompt } from "@/lib/prompts";
import { resolvePlanetSessionPrompt } from "@/lib/sessions/resolvePrompt";
import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ planet: string }>;
};

/** Pick another planet question without starting a session. */
export async function GET(request: Request, context: RouteContext) {
  const { planet } = await context.params;
  if (!isPlanet(planet)) {
    return NextResponse.json({ error: "Unknown planet." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const url = new URL(request.url);
  const exclude = (url.searchParams.get("exclude") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 12);

  try {
    if (!user) {
      const prompt = selectPrompt({
        planet,
        planetLevel: 1,
        recentPromptIds: exclude,
        excludePromptId: exclude[0],
      });
      if (!prompt) {
        return NextResponse.json(
          { error: "Could not load another question." },
          { status: 500 },
        );
      }
      return NextResponse.json({ id: prompt.id, text: prompt.prompt });
    }

    const resolved = await resolvePlanetSessionPrompt(user.id, planet, exclude);
    return NextResponse.json({
      id: resolved.prompt.id,
      text: resolved.prompt.prompt,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load another question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
