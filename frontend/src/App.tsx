import { useState, useCallback } from "react";
import TestForm from "./components/TestForm";
import TestCaseList from "./components/TestCaseList";
import TestResults from "./components/TestResults";
import type {
  AppPhase,
  TestFlow,
  TestResult,
  FeatureUnderstanding,
  GenerateResult,
} from "./types";

/**
 * Parses a ReadableStream of SSE text and calls `onEvent` for each
 * parsed `data:` JSON payload.
 */
async function consumeSSE(
  response: Response,
  onEvent: (event: Record<string, unknown>) => void
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No readable stream in response");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;

      const payload = trimmed.slice(5).trim();
      if (!payload) continue;

      try {
        onEvent(JSON.parse(payload) as Record<string, unknown>);
      } catch {
        // skip lines that aren't valid JSON
      }
    }
  }

  // flush remainder
  if (buffer.trim().startsWith("data:")) {
    const payload = buffer.trim().slice(5).trim();
    if (payload) {
      try {
        onEvent(JSON.parse(payload) as Record<string, unknown>);
      } catch { /* skip */ }
    }
  }
}

export default function App() {
  const [phase, setPhase] = useState<AppPhase>("input");
  const [url, setUrl] = useState("");
  const [understanding, setUnderstanding] = useState<FeatureUnderstanding | null>(null);
  const [flows, setFlows] = useState<TestFlow[]>([]);
  const [results, setResults] = useState<TestResult[]>([]);
  const [activeFlowId, setActiveFlowId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setPhase("input");
    setUrl("");
    setUnderstanding(null);
    setFlows([]);
    setResults([]);
    setActiveFlowId(null);
    setError(null);
  }, []);

  const handleGenerate = useCallback(
    async (inputUrl: string, featureDescription: string) => {
      setUrl(inputUrl);
      setPhase("generating");
      setError(null);
      setFlows([]);
      setUnderstanding(null);

      try {
        const response = await fetch("/api/generate-tests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: inputUrl, featureDescription }),
        });

        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(
            (errBody as { error?: string }).error ?? `Server error ${response.status}`
          );
        }

        let generateResult: GenerateResult | null = null;
        let errorMessage: string | null = null;

        await consumeSSE(response, (event) => {
          if (event.type === "result") {
            const data = event.data as GenerateResult;
            if (data?.flows) {
              generateResult = data;
            }
          }
          if (event.type === "error") {
            errorMessage = (event.message as string) ?? "Unknown error";
          }
        });

        if (errorMessage) {
          throw new Error(errorMessage);
        }

        if (!generateResult || !(generateResult as GenerateResult).flows?.length) {
          throw new Error(
            "Could not parse test flows from the response. The AI may have returned an unexpected format."
          );
        }

        const result = generateResult as GenerateResult;
        setUnderstanding(result.understanding ?? null);
        setFlows(result.flows);
        setPhase("review");
      } catch (err) {
        setError(err instanceof Error ? err.message : "An unexpected error occurred");
        setPhase("input");
      }
    },
    []
  );

  const handleRunTests = useCallback(async () => {
    setPhase("running");
    setResults([]);
    setError(null);

    try {
      const response = await fetch("/api/run-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, flows }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          (errBody as { error?: string }).error ?? `Server error ${response.status}`
        );
      }

      await consumeSSE(response, (event) => {
        if (event.type === "flow_started") {
          setActiveFlowId(event.flowId as string);
        }

        if (event.type === "flow_result") {
          setResults((prev) => [
            ...prev,
            {
              flowId: event.flowId as string,
              flowName: event.flowName as string,
              verdict: (event.verdict as string) as TestResult["verdict"],
              observations: (event.observations as string) ?? "",
              reason: (event.reason as string) ?? "",
            },
          ]);
        }

        if (event.type === "run_complete") {
          setActiveFlowId(null);
        }
      });

      setPhase("results");
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
      setPhase("review");
    }
  }, [url, flows]);

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-gray-100 tracking-tight">
            QA Testing Agent
          </h1>
          <p className="mt-2 text-gray-400">
            Automated exploratory testing powered by Tinyfish
          </p>
        </header>

        {error && (
          <div className="mb-6 rounded-lg border border-red-800 bg-red-950/50 p-4 text-sm text-red-300">
            <p className="font-medium">Error</p>
            <p className="mt-1">{error}</p>
          </div>
        )}

        {(phase === "input" || phase === "generating") && (
          <TestForm onSubmit={handleGenerate} disabled={phase === "generating"} />
        )}

        {(phase === "generating" || phase === "review") && (
          <TestCaseList
            understanding={understanding}
            flows={flows}
            isGenerating={phase === "generating"}
            onRunTests={handleRunTests}
            onReset={reset}
          />
        )}

        {(phase === "running" || phase === "results") && (
          <TestResults
            flows={flows}
            results={results}
            activeFlowId={activeFlowId}
            isRunning={phase === "running"}
            onReset={reset}
          />
        )}
      </div>
    </div>
  );
}
