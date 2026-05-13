import { NextRequest, NextResponse } from "next/server";
import { MentalState } from "@/lib/themes";
import { analyzeThemeLocally, TriageData } from "@/lib/analyzeTheme";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

const VALID_THEMES: MentalState[] = [
  "crisis", "depression", "anxiety", "trauma", "bipolar_manic",
  "grief", "gambling", "neurodiversity", "wellbeing", "mild_challenges",
  "moderate_support", "default",
];

export async function POST(req: NextRequest) {
  const { triageData, wellbeingScore }: { triageData: TriageData; wellbeingScore: number } =
    await req.json();

  if (!GEMINI_API_KEY) {
    const theme = analyzeThemeLocally(triageData, wellbeingScore);
    return NextResponse.json({ theme, source: "local" });
  }

  const prompt = `You are a mental health triage analyst. Analyze this user's responses and return the most appropriate UI theme.

USER DATA:
- Safety check (suicidal ideation): ${triageData.safetyA} ${triageData.safetyB ? `(acted: ${triageData.safetyB})` : ""}
- Age group: ${triageData.ageGroup}
- Gender: ${triageData.gender}
- Wellbeing score: ${wellbeingScore}/100
- Mood ratings (0=Never, 1=Sometimes, 2=Often, 3=Always):
  - Overwhelmed/stressed: ${triageData.mood.m1}
  - Sad/depressed: ${triageData.mood.m2}
  - Anxious/worried: ${triageData.mood.m3}
  - Irritable/angry: ${triageData.mood.m4}
  - Lonely/isolated: ${triageData.mood.m5}
- Stressors selected: ${triageData.stressors.join(", ") || "none"}
- Previous support experience: ${triageData.prevSupport}
- NDIS: ${triageData.isNDIS}

AVAILABLE THEMES (return EXACTLY one of these strings):
- "crisis" — immediate safety risk
- "depression" — persistent sadness, low energy, isolation, score < 45
- "anxiety" — overwhelmed, anxious, worried dominant, score 40-70
- "trauma" — past trauma/abuse stressor, PTSD indicators
- "grief" — grief/loss stressor dominant
- "gambling" — gambling harm stressor
- "neurodiversity" — neurodiversity stressor, ADHD indicators
- "wellbeing" — score >= 78, generally coping well
- "mild_challenges" — score 62-77, some stress but managing
- "moderate_support" — score 42-61, needs support
- "default" — unclear pattern

RULES:
1. If safetyA = "now" → ALWAYS return "crisis"
2. If safetyA = "past" AND safetyB = "yes" AND score < 50 → "trauma" or "depression"
3. If stressor "trauma" selected AND score < 55 → "trauma"
4. If stressor "grief" AND m2 >= 2 → "grief"
5. Dominant mood pattern: if m1+m3 > m2+m5, lean toward "anxiety"; if m2+m5 > m1+m3, lean toward "depression"
6. Consider age: teen with high m4 (irritable) → still "anxiety" not "bipolar"

Respond with ONLY a JSON object in this exact format, no other text:
{"theme": "THEME_NAME", "confidence": 0.0-1.0, "reasoning": "brief 1-sentence explanation"}`;

  try {
    const response = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          topK: 1,
          topP: 0.1,
          maxOutputTokens: 200,
        },
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        ],
      }),
    });

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON in response");

    const parsed = JSON.parse(jsonMatch[0]);
    const theme = VALID_THEMES.includes(parsed.theme) ? parsed.theme : "default";

    return NextResponse.json({
      theme,
      confidence: parsed.confidence,
      reasoning: parsed.reasoning,
      source: "gemini",
    });
  } catch (err) {
    console.error("[analyze-theme] Gemini error:", err);
    const theme = analyzeThemeLocally(triageData, wellbeingScore);
    return NextResponse.json({ theme, source: "local_fallback" });
  }
}
