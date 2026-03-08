import type { TestFlow, FeatureUnderstanding, FlowType } from "../types";

interface Props {
  understanding: FeatureUnderstanding | null;
  flows: TestFlow[];
  isGenerating: boolean;
  onRunTests: () => void;
  onReset: () => void;
}

const TYPE_BADGE: Record<FlowType, { bg: string; text: string }> = {
  happy: { bg: "bg-green-900/50", text: "text-green-400" },
  boundary: { bg: "bg-amber-900/50", text: "text-amber-400" },
  negative: { bg: "bg-red-900/50", text: "text-red-400" },
  invalid: { bg: "bg-purple-900/50", text: "text-purple-400" },
};

export default function TestCaseList({
  understanding,
  flows,
  isGenerating,
  onRunTests,
  onReset,
}: Props) {
  return (
    <div className="space-y-6">
      {understanding && (
        <div className="rounded-lg border border-gray-700 bg-gray-800/50 p-5">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide mb-3">
            Feature Understanding
          </h3>
          <p className="text-gray-100 font-medium mb-2">{understanding.goal}</p>
          <div className="text-sm text-gray-400 space-y-1">
            <p className="font-medium text-gray-300">Expected actions:</p>
            <ul className="list-disc list-inside space-y-0.5">
              {understanding.actions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
            <p className="mt-2">
              <span className="font-medium text-gray-300">Success criteria: </span>
              {understanding.expectedResult}
            </p>
          </div>
        </div>
      )}

      {flows.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">
            Test Flows ({flows.length})
          </h3>
          {flows.map((flow) => {
            const badge = TYPE_BADGE[flow.type];
            return (
              <div
                key={flow.id}
                className="rounded-lg border border-gray-700 bg-gray-800/50 p-4"
              >
                <div className="flex items-center gap-3 mb-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.bg} ${badge.text}`}
                  >
                    {flow.type}
                  </span>
                  <span className="text-gray-100 font-medium">{flow.name}</span>
                </div>
                <p className="text-sm text-gray-400">{flow.description}</p>
              </div>
            );
          })}
        </div>
      )}

      {isGenerating && (
        <div className="flex items-center gap-3 text-gray-400 text-sm">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-600 border-t-blue-500" />
          Generating test flows...
        </div>
      )}

      {!isGenerating && flows.length > 0 && (
        <div className="flex gap-3">
          <button
            onClick={onRunTests}
            className="flex-1 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 transition"
          >
            Run All Tests
          </button>
          <button
            onClick={onReset}
            className="rounded-lg border border-gray-600 px-6 py-3 text-sm font-medium text-gray-300 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900 transition"
          >
            Start Over
          </button>
        </div>
      )}
    </div>
  );
}
