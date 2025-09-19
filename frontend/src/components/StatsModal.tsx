"use client";

import { Vote } from "@/stores/voteStore";

interface StatsModalProps {
  votes: Vote[];
  onClose: () => void;
}

function getSlices(options: Vote["options"]) {
  const total = options.reduce((s, o) => s + o.count, 0);
  if (total === 0) {
    // Equal slices when no votes yet
    const pct = 100 / Math.max(1, options.length);
    return options.map((o, i) => ({
      id: o.id,
      text: o.text,
      pct,
      colorIndex: i,
    }));
  }
  return options.map((o, i) => ({
    id: o.id,
    text: o.text,
    pct: (o.count / total) * 100,
    colorIndex: i,
  }));
}

const COLORS = [
  "#2563eb", // blue-600
  "#16a34a", // green-600
  "#dc2626", // red-600
  "#d97706", // amber-600
  "#9333ea", // purple-600
  "#0891b2", // cyan-600
  "#4f46e5", // indigo-600
  "#059669", // emerald-600
];

function buildConicGradient(slices: { pct: number; colorIndex: number }[]) {
  let acc = 0;
  const parts: string[] = [];
  slices.forEach((s) => {
    const start = acc;
    const end = acc + s.pct;
    const color = COLORS[s.colorIndex % COLORS.length];
    parts.push(`${color} ${start}% ${end}%`);
    acc = end;
  });
  return `conic-gradient(${parts.join(", ")})`;
}

export default function StatsModal({ votes, onClose }: StatsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl mx-4 max-h-[85vh] overflow-auto">
        <div className="flex justify-between items-center border-b px-6 py-4">
          <h2 className="text-xl font-semibold text-gray-900">Stats</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        </div>
        <div className="p-6 space-y-8">
          {votes.length === 0 && (
            <div className="text-center text-gray-500">No votes available</div>
          )}
          {votes.map((vote) => {
            const slices = getSlices(vote.options);
            const gradient = buildConicGradient(slices);
            return (
              <div key={vote.id} className="bg-white border rounded-lg p-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-medium text-gray-900 truncate">
                      {vote.title}
                    </h3>
                    {vote.description && (
                      <p className="text-gray-600 text-sm mt-1 line-clamp-2">
                        {vote.description}
                      </p>
                    )}
                    <div className="mt-3 text-sm text-gray-500">
                      Total votes:{" "}
                      {vote.options.reduce((s, o) => s + o.count, 0)}
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div
                      className="w-40 h-40 rounded-full shadow-inner"
                      style={{ backgroundImage: gradient }}
                      aria-label="Pie chart"
                    />
                    <ul className="space-y-2">
                      {slices.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center gap-2 text-sm text-gray-700"
                        >
                          <span
                            className="inline-block w-3 h-3 rounded"
                            style={{
                              backgroundColor:
                                COLORS[s.colorIndex % COLORS.length],
                            }}
                          />
                          <span className="min-w-[8rem] truncate">
                            {s.text}
                          </span>
                          <span className="text-gray-500">
                            {s.pct.toFixed(1)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
