import type { TestResult, TestFlow, Verdict } from "../types";

interface Props {
  flows: TestFlow[];
  results: TestResult[];
  activeFlowId: string | null;
  isRunning: boolean;
  onReset: () => void;
}

const VERDICT_STYLE: Record<Verdict, { border: string; bg: string; badge: string; text: string }> = {
  PASS: {
    border: "border-green-700",
    bg: "bg-green-950/40",
    badge: "bg-green-600 text-white",
    text: "text-green-400",
  },
  FAIL: {
    border: "border-red-700",
    bg: "bg-red-950/40",
    badge: "bg-red-600 text-white",
    text: "text-red-400",
  },
  INCONCLUSIVE: {
    border: "border-amber-700",
    bg: "bg-amber-950/40",
    badge: "bg-amber-600 text-white",
    text: "text-amber-400",
  },
};

export default function TestResults({
  flows,
  results,
  activeFlowId,
  isRunning,
  onReset,
}: Props) {
  const completed = results.length;
  const total = flows.length;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  const passCount = results.filter((r) => r.verdict === "PASS").length;
  const failCount = results.filter((r) => r.verdict === "FAIL").length;
  const inconclusiveCount = results.filter((r) => r.verdict === "INCONCLUSIVE").length;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-gray-700 bg-gray-800/50 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">
            Test Execution Progress
          </h3>
          <span className="text-sm text-gray-400">
            {completed} / {total}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-gray-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-blue-500 transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        {!isRunning && completed > 0 && (
          <div className="flex gap-4 mt-3 text-sm">
            <span className="text-green-400">{passCount} passed</span>
            <span className="text-red-400">{failCount} failed</span>
            {inconclusiveCount > 0 && (
              <span className="text-amber-400">{inconclusiveCount} inconclusive</span>
            )}
          </div>
        )}
      </div>

      {isRunning && activeFlowId && (
        <div className="flex items-center gap-3 text-gray-400 text-sm">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-600 border-t-blue-500" />
          Running: {flows.find((f) => f.id === activeFlowId)?.name ?? activeFlowId}
        </div>
      )}

      <div className="space-y-3">
        {results.map((result) => {
          const style = VERDICT_STYLE[result.verdict];
          return (
            <div
              key={result.flowId}
              className={`rounded-lg border ${style.border} ${style.bg} p-4`}
            >
              <div className="flex items-center gap-3 mb-2">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badge}`}
                >
                  {result.verdict}
                </span>
                <span className={`font-medium ${style.text}`}>{result.flowName}</span>
              </div>
              <div className="text-sm text-gray-300 space-y-1.5">
                <p>
                  <span className="font-medium text-gray-400">Observations: </span>
                  {result.observations}
                </p>
                <p>
                  <span className="font-medium text-gray-400">Reason: </span>
                  {result.reason}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {!isRunning && completed === total && total > 0 && (
        <button
          onClick={onReset}
          className="w-full rounded-lg border border-gray-600 px-6 py-3 text-sm font-medium text-gray-300 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900 transition"
        >
          Run New Test
        </button>
      )}
    </div>
  );
}
