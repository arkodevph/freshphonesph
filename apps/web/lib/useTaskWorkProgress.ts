"use client";

import { useEffect, useState } from "react";
import type { TaskWorkProgress } from "@freshphones/contracts";

export type WorkProgressTask = {
  id: string;
  version: number;
  workProgress?: TaskWorkProgress | null;
};
export type WorkProgressInput = {
  version: number;
  note: string;
  percent: number | null;
  blocker: string;
  workUrl: string;
};

const fields = (task: WorkProgressTask) => ({
  note: task.workProgress?.note ?? "",
  percent: task.workProgress?.percent?.toString() ?? "",
  blocker: task.workProgress?.blocker ?? "",
  workUrl: task.workProgress?.workUrl ?? "",
});

export function useTaskWorkProgress(
  task: WorkProgressTask,
  save: (input: WorkProgressInput) => Promise<boolean>,
) {
  const [draft, setDraft] = useState(() => fields(task));
  const [version, setVersion] = useState(task.version);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dirty) {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();

    window.addEventListener("beforeunload", warn);

    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) {
      setDraft(fields(task));

      setVersion(task.version);
    }
  }, [task.id, task.version, dirty]);

  function change(field: keyof typeof draft, value: string) {
    setDirty(true);

    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function share() {
    if (saving || !dirty || version !== task.version) {
      return;
    }

    setSaving(true);

    try {
      if (
        await save({
          ...draft,
          version,
          percent: draft.percent === "" ? null : Number(draft.percent),
        })
      ) {
        setDirty(false);
      }
    } finally {
      setSaving(false);
    }
  }

  function useLatest() {
    if (
      !dirty ||
      window.confirm(
        "Discard this unsaved progress update and use the latest shared update?",
      )
    ) {
      setDraft(fields(task));

      setVersion(task.version);

      setDirty(false);
    }
  }

  return {
    draft,
    dirty,
    saving,
    stale: version !== task.version,
    change,
    share,
    useLatest,
  };
}
