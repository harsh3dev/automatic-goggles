export type FlowType = "happy" | "boundary" | "negative" | "invalid";

export interface TestFlow {
  id: string;
  name: string;
  type: FlowType;
  description: string;
  instruction: string;
}

export interface FeatureUnderstanding {
  goal: string;
  actions: string[];
  expectedResult: string;
}

export interface GenerateResult {
  understanding: FeatureUnderstanding;
  flows: TestFlow[];
}

export type Verdict = "PASS" | "FAIL" | "INCONCLUSIVE";

export interface TestResult {
  flowId: string;
  flowName: string;
  verdict: Verdict;
  observations: string;
  reason: string;
}

export type AppPhase = "input" | "generating" | "review" | "running" | "results";
