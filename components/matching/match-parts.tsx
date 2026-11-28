"use client";

import { motion } from "motion/react";
import { CircleCheck, CircleMinus } from "lucide-react";
import type { MatchCandidate } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ScoreRing({ score, size = 52, muted }: { score: number; size?: number; muted?: boolean }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const color = muted ? "#B8BFB9" : score >= 75 ? "#16845B" : score >= 55 ? "#E9A23B" : "#D95C52";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF0EA" strokeWidth="5" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - score / 100) }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className={cn("absolute inset-0 grid place-items-center font-display text-[15px] font-extrabold tabular", muted ? "text-subtle" : "text-ink")}>
        {score}
      </span>
      <span className="sr-only">Match score {score} out of 100</span>
    </div>
  );
}

export function FactorBreakdown({ candidate }: { candidate: MatchCandidate }) {
  return (
    <div className="space-y-3">
      {candidate.factors.map((f, i) => (
        <div key={f.key}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-medium text-ink">
              {f.label} <span className="text-xs font-normal text-subtle">· weight {Math.round(f.weight * 100)}%</span>
            </span>
            <span className="font-semibold tabular text-ink">
              +{Math.round(f.score * f.weight * 100)}
              <span className="font-normal text-subtle"> / {Math.round(f.weight * 100)}</span>
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand">
            <motion.div
              className={cn("h-full rounded-full", f.score >= 0.75 ? "bg-emerald" : f.score >= 0.4 ? "bg-warning" : "bg-danger")}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(2, f.score * 100)}%` }}
              transition={{ duration: 0.7, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <p className="mt-1 text-xs text-muted">{f.detail}</p>
        </div>
      ))}
    </div>
  );
}

export function ExplanationList({ candidate }: { candidate: MatchCandidate }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald">Why it fits</p>
        <ul className="mt-2 space-y-1.5">
          {candidate.explanation.strengths.length ? (
            candidate.explanation.strengths.map((s) => (
              <li key={s} className="flex gap-2 text-[13px] text-ink/85">
                <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-emerald" aria-hidden /> {s}
              </li>
            ))
          ) : (
            <li className="text-[13px] text-muted">No notable strengths.</li>
          )}
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-warning-ink">Things to consider</p>
        <ul className="mt-2 space-y-1.5">
          {candidate.explanation.concerns.length ? (
            candidate.explanation.concerns.map((s) => (
              <li key={s} className="flex gap-2 text-[13px] text-ink/85">
                <CircleMinus className="mt-0.5 size-3.5 shrink-0 text-warning-ink" aria-hidden /> {s}
              </li>
            ))
          ) : (
            <li className="text-[13px] text-muted">No concerns flagged.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
