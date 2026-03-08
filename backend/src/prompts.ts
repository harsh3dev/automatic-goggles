export interface TestFlow {
  id: string;
  name: string;
  type: "happy" | "boundary" | "negative" | "invalid";
  description: string;
  instruction: string;
}

export interface FeatureUnderstanding {
  goal: string;
  actions: string[];
  expectedResult: string;
}

/**
 * Steps 1-2 of the master prompt: Feature Understanding + Discover Flows.
 * Tinyfish will explore the website, interpret the feature, and generate
 * up to 8 named test flows.
 */
export function buildGeneratePrompt(
  url: string,
  featureDescription: string
): string {
  return `You are an AI QA testing agent responsible for autonomously testing web applications.
You think like a senior QA engineer performing exploratory testing.

WEBSITE URL: ${url}
FEATURE TO TEST: ${featureDescription}

STEP 1 — FEATURE UNDERSTANDING
Navigate to the website. Explore it to understand the feature described above.
Identify:
- The key user goal
- The expected UI actions a user would take
- The success criteria for this feature

STEP 2 — DISCOVER FLOWS
Based on your exploration, determine the possible test flows for this feature.
Include flows from these categories where applicable:
1. Happy path (normal successful usage)
2. Boundary cases (edge values, limits)
3. Negative cases (expected failure scenarios)
4. Invalid inputs (malformed data, empty fields)

Do NOT generate more than 8 flows.

CRITICAL: Your final output MUST be valid JSON and nothing else. Use this exact schema:
{
  "understanding": {
    "goal": "string describing the user goal",
    "actions": ["list", "of", "expected", "UI", "actions"],
    "expectedResult": "string describing what success looks like"
  },
  "flows": [
    {
      "id": "flow_1",
      "name": "Short flow name",
      "type": "happy | boundary | negative | invalid",
      "description": "What this flow tests",
      "instruction": "Natural language instruction for the browser agent to execute this flow"
    }
  ]
}

Return ONLY the JSON object. No markdown, no explanation, no extra text.`;
}

/**
 * Steps 3-4 of the master prompt: Execution + Observe Results.
 * Tinyfish will navigate the website, perform the test flow actions,
 * and report the verdict.
 */
export function buildExecutePrompt(url: string, flow: TestFlow): string {
  return `You are an AI QA testing agent executing a specific test flow on a web application.

WEBSITE URL: ${url}
TEST FLOW: ${flow.name}
FLOW TYPE: ${flow.type}
DESCRIPTION: ${flow.description}

STEP 3 — EXECUTION
Follow this instruction carefully on the website:
"${flow.instruction}"

Navigate the website and perform all the actions described above. Take note of every page message, UI change, error, or unexpected behavior you encounter.

STEP 4 — OBSERVE RESULTS
After executing the actions, analyze what happened:
- What page messages appeared?
- What UI changes occurred?
- Were there any errors?
- Was the behavior expected or unexpected?

Classify the result as one of:
- PASS: The feature behaved as expected for this test flow
- FAIL: The feature did NOT behave as expected
- INCONCLUSIVE: Could not determine the result (e.g., page did not load, element not found)

CRITICAL: Your final output MUST be valid JSON and nothing else. Use this exact schema:
{
  "flowId": "${flow.id}",
  "flowName": "${flow.name}",
  "verdict": "PASS | FAIL | INCONCLUSIVE",
  "observations": "Detailed description of what you observed during execution",
  "reason": "Why you classified the result this way"
}

Return ONLY the JSON object. No markdown, no explanation, no extra text.`;
}
