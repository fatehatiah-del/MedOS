import { AI_PROVIDER_NAMES } from "@medos/ai";
import { z } from "zod";

/**
 * Server-side environment configuration.
 *
 * Every variable the application reads is declared and validated here, so a
 * misconfigured deployment fails loudly at startup instead of misbehaving
 * later. Nothing here is specific to a hosting provider.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /**
   * AI is optional: "none" (the default) sends nothing anywhere. "gemini" or
   * "deepseek" with AI_API_KEY enables Ask AI; "openai-compatible" also needs
   * AI_BASE_URL and AI_MODEL. See @medos/ai.
   */
  AI_PROVIDER: z.enum(AI_PROVIDER_NAMES).default("none"),
  /** The AI service's key. Server-side only; never sent to the browser. */
  AI_API_KEY: z.string().optional(),
  /** Overrides the provider's default model (e.g. "gemini-2.5-pro"). */
  AI_MODEL: z.string().optional(),
  /** The service's OpenAI-compatible address, for AI_PROVIDER=openai-compatible. */
  AI_BASE_URL: z.url().optional(),
  /**
   * Ask AI questions each account may send per day (the semester's time zone), so an open
   * sign-up cannot spend the key without bound. 0 turns Ask AI off for every account.
   */
  AI_DAILY_LIMIT: z.coerce.number().int().nonnegative().default(50),
  /**
   * Natural voices for lecture podcasts (optional). With an ElevenLabs key, episodes are voiced
   * as a two-host conversation by ElevenLabs; without one, the browser's own voices read them.
   */
  ELEVENLABS_API_KEY: z.string().optional(),
  /** The ElevenLabs Text to Dialogue model. */
  ELEVENLABS_MODEL: z.string().default("eleven_v3"),
  /** ElevenLabs voice IDs for the two hosts (defaults: the premade voices Sarah and George). */
  ELEVENLABS_VOICE_A: z.string().default("EXAVITQu4vr4xnSDxMaL"),
  ELEVENLABS_VOICE_B: z.string().default("JBFqnCBsd6RMkjVDRZzb"),
  /** Public base URL of the deployment. */
  APP_URL: z.url().optional(),
  /**
   * Where MedOS keeps its copies of originals and extracted images, shared
   * with MedOS Sync, when STORAGE_PROVIDER is local (the default). Defaults to
   * `.medos/objects` in the repository. The STORAGE_* variables for an
   * S3-compatible bucket are read by @medos/storage (storageConfigFromEnv).
   */
  MEDOS_STORAGE_DIR: z.string().optional(),
  /**
   * Development aid: give an account with no weeks a set of placeholder weeks
   * and lectures. Leave it off wherever real material will be imported.
   */
  DEV_FIXTURE_LECTURES: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  // Treat empty strings ("AI_PROVIDER=") as unset so defaults apply.
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value !== ""),
  );
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid MedOS environment configuration:\n${details}\nSee .env.example for the supported variables.`,
    );
  }
  return result.data;
}
