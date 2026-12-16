"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createStyleSpring } from "@/lib/style-spring";
import type { ExecutiveChartData } from "@freshphones/contracts";
import { dotCollections } from "@/lib/dot-collections";

export function useDotInspection(
  data: ExecutiveChartData | null,
  months: number,
  index: number,
) {
  const viewport = useRef<HTMLDivElement>(null);

  const plot = useRef<HTMLDivElement>(null);

  const [width, setWidth] = useState(Math.max(400, months * 44));

  const motion = useRef<ReturnType<typeof createStyleSpring> | null>(null);

  const chart = data ? dotCollections(data, width) : null;

  const point = chart?.points[index];

  useLayoutEffect(() => {
    const element = viewport.current;

    if (!element) {
      return;
    }

    const measure = () => {
      return setWidth(Math.max(months * 44, element.clientWidth - 32));
    };

    const observer = new ResizeObserver(measure);

    observer.observe(element);

    measure();

    return () => {
      return observer.disconnect();
    };
  }, [months]);

  useEffect(() => {
    if (!plot.current) {
      return;
    }

    const controller = createStyleSpring(plot.current, {
      "--inspect-x": point?.x ?? 0,
      "--verified-y": point?.verified ?? 144,
      "--pending-y": point?.pending ?? 144,
    });

    motion.current = controller;

    return () => {
      controller.dispose();

      motion.current = null;
    };
    // One controller retains its live position and velocity across month changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    motion.current?.to({
      "--inspect-x": point?.x ?? 0,
      "--verified-y": point?.verified ?? 144,
      "--pending-y": point?.pending ?? 144,
    });
  }, [point?.x, point?.verified, point?.pending]);

  return { viewport, plot, width, chart };
}
