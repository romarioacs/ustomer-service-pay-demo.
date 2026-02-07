"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export type TourStep = {
  id: string;
  title: string;
  description: string;
  selector?: string;
};

export function PresentationTour({
  steps,
  onClose,
  onStepChange,
}: {
  steps: TourStep[];
  onClose: () => void;
  onStepChange?: (index: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const step = steps[index];

  useEffect(() => {
    onStepChange?.(index);
  }, [index, onStepChange]);

  useEffect(() => {
    if (!step?.selector) return;
    const el = document.querySelector(step.selector);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }, [step]);

  const canPrev = index > 0;
  const canNext = index < steps.length - 1;

  if (!step) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/45" />

      <div className="pointer-events-auto absolute bottom-4 left-1/2 w-[min(680px,92vw)] -translate-x-1/2 rounded-xl border border-zinc-200 bg-white p-4 shadow-2xl">
        <div className="mb-2 text-xs text-zinc-500">
          Paso {index + 1} / {steps.length}
        </div>
        <h3 className="text-base font-semibold text-zinc-900">{step.title}</h3>
        <p className="mt-1 text-sm text-zinc-700">{step.description}</p>
        <div className="mt-4 flex items-center justify-between">
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setIndex((v) => Math.max(0, v - 1))} disabled={!canPrev}>
              Anterior
            </Button>
            <Button size="sm" onClick={() => (canNext ? setIndex((v) => v + 1) : onClose())}>
              {canNext ? "Siguiente" : "Finalizar"}
            </Button>
          </div>
          <Button size="sm" variant="outline" onClick={onClose}>
            Salir
          </Button>
        </div>
      </div>
    </div>
  );
}
