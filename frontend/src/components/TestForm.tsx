import { useState, type FormEvent } from "react";

interface Props {
  onSubmit: (url: string, featureDescription: string) => void;
  disabled: boolean;
}

export default function TestForm({ onSubmit, disabled }: Props) {
  const [url, setUrl] = useState("");
  const [feature, setFeature] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedUrl = url.trim();
    const trimmedFeature = feature.trim();
    if (!trimmedUrl || !trimmedFeature) return;
    onSubmit(trimmedUrl, trimmedFeature);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="url" className="block text-sm font-medium text-gray-300 mb-2">
          Website URL
        </label>
        <input
          id="url"
          type="url"
          required
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={disabled}
          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-gray-100 placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 transition"
        />
      </div>

      <div>
        <label htmlFor="feature" className="block text-sm font-medium text-gray-300 mb-2">
          Feature Description
        </label>
        <textarea
          id="feature"
          required
          rows={4}
          placeholder='e.g. "User should be able to purchase a stock after searching for it."'
          value={feature}
          onChange={(e) => setFeature(e.target.value)}
          disabled={disabled}
          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-gray-100 placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 resize-y transition"
        />
      </div>

      <button
        type="submit"
        disabled={disabled || !url.trim() || !feature.trim()}
        className="w-full rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition"
      >
        {disabled ? "Generating..." : "Analyse & Generate Tests"}
      </button>
    </form>
  );
}
