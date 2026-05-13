import { MentalState } from "./themes";

export interface TriageData {
  nickname: string;
  forSelf: string;
  ageGroup: string;
  gender: string;
  mood: { m1: number; m2: number; m3: number; m4: number; m5: number };
  stressors: string[];
  prevSupport: string;
  isNDIS: string;
  safetyA: string;
  safetyB: string;
}

export function analyzeThemeLocally(data: TriageData, score: number): MentalState {
  if (data.safetyA === "now") return "crisis";

  if (data.stressors.includes("trauma") && data.safetyA === "past") return "trauma";

  if (score < 40) {
    if (data.stressors.includes("trauma")) return "trauma";
    if (data.stressors.includes("grief")) return "grief";
    if (data.mood.m2 >= 2 && data.mood.m5 >= 2) return "depression";
    return "moderate_support";
  }

  if (score >= 40 && score < 60) {
    if (data.mood.m1 >= 2 && data.mood.m3 >= 2) return "anxiety";
    if (data.stressors.includes("gambling")) return "gambling";
    if (data.stressors.includes("grief")) return "grief";
    return "moderate_support";
  }

  if (score >= 60 && score < 80) {
    if (data.mood.m1 >= 2 || data.mood.m3 >= 2) return "anxiety";
    if (data.stressors.includes("neurodiversity")) return "neurodiversity";
    return "mild_challenges";
  }

  return "wellbeing";
}
