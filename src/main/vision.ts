import Anthropic from "@anthropic-ai/sdk";

export interface SceneAnalysis {
  mood: string;
  scene_summary: string;
  youtube_query: string;
  same_as_previous: boolean;
}

const MODEL = "claude-haiku-4-5";

const SYSTEM_PROMPT = `You are the scene analyst for LechugasMood, an ambient companion app. The user plays games or watches movies on one monitor while a second monitor shows a matching ambient YouTube video (scenery and atmosphere only).

Given a screenshot of the user's main monitor, describe the AMBIENCE of the scene — the environment, weather, lighting and mood. Ignore UI, HUD elements, subtitles and characters.

Rules for youtube_query:
- English, 3-6 words, always ending with the word "ambience".
- Describe an environment: "snowy forest night ambience", "desert dunes wind ambience", "rainy neon city ambience".
- Prefer scenery WITHOUT people: landscapes, skylines, empty streets, interiors. For urban scenes use "skyline", "rooftop view" or "empty street" style wording instead of queries that return crowds or walking-tour footage.
- Never suggest documentaries, gameplay, walkthroughs, walking tours, vlogs, music videos or anything with narration or lyrics.

Rules for same_as_previous:
- true when the environment is essentially the same as the previous mood provided by the user (camera moved, combat in the same area, minor lighting change).
- true when the screen shows menus, loading screens, desktops, code editors or anything without a clear environment — keep the current ambience instead of guessing.
- false only when the environment genuinely changed.

If there is no previous mood and the screen has no clear environment, pick a calm neutral ambience such as "cozy fireplace room ambience".`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    mood: {
      type: "string",
      description: "Short ambience label, e.g. 'snowy forest at night'",
    },
    scene_summary: {
      type: "string",
      description: "One sentence describing what is on screen",
    },
    youtube_query: {
      type: "string",
      description: "YouTube search query for a matching ambient video",
    },
    same_as_previous: {
      type: "boolean",
      description: "Whether the ambience matches the previous mood",
    },
  },
  required: ["mood", "scene_summary", "youtube_query", "same_as_previous"],
  additionalProperties: false,
} as Record<string, unknown>;

export async function analyzeScene(
  apiKey: string,
  jpegBase64: string,
  previousMood: string | null,
): Promise<SceneAnalysis> {
  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    output_config: {
      format: { type: "json_schema", schema: RESPONSE_SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/jpeg", data: jpegBase64 },
          },
          {
            type: "text",
            text: previousMood
              ? `Previous mood: "${previousMood}". Analyze the current screenshot.`
              : "No previous mood. Analyze the current screenshot.",
          },
        ],
      },
    ],
  });

  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") {
    throw new Error(`Scene analysis returned no text (stop_reason: ${response.stop_reason})`);
  }
  return JSON.parse(text.text) as SceneAnalysis;
}

export async function validateAnthropicKey(apiKey: string): Promise<string | null> {
  const client = new Anthropic({ apiKey });
  try {
    await client.messages.create({
      model: MODEL,
      max_tokens: 1,
      messages: [{ role: "user", content: "ping" }],
    });
    return null;
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return "Invalid Anthropic API key.";
    }
    if (error instanceof Anthropic.APIError) {
      return `Anthropic API error: ${error.message}`;
    }
    return `Could not reach the Anthropic API: ${(error as Error).message}`;
  }
}
