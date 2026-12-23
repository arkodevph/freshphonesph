"use client";

import { useEffect, useId } from "react";
import WorkspaceDetails from "@/app/system/_role-designs/operations_coordinator/components/WorkspaceDetails";
import {
  useTaskWorkProgress,
  type WorkProgressTask,
  type WorkProgressInput,
} from "@/lib/useTaskWorkProgress";
import styles from "./task-detail-panel.module.css";

export default function TaskProgressPanel({
  task,
  editable,
  disabled,
  save,
  onDirty,
}: {
  task: WorkProgressTask;
  editable: boolean;
  disabled: boolean;
  save: (input: WorkProgressInput) => Promise<boolean>;
  onDirty: (dirty: boolean) => void;
}) {
  const work = useTaskWorkProgress(task, save);
  const id = useId();
  const progress = task.workProgress;

  useEffect(() => {
    onDirty(work.dirty);
  }, [work.dirty, onDirty]);

  return (
    <section className={styles.submissionBlock}>
      <h3>Work in progress</h3>
      {progress ? (
        <>
          <p className={styles.submissionTime}>
            {progress.percent !== null
              ? `${progress.percent}% reported · `
              : ""}
            Updated {new Date(progress.updatedAt).toLocaleString()}
          </p>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {progress.note}
          </p>
          {progress.blocker && (
            <p>
              <strong>Blocked:</strong> {progress.blocker}
            </p>
          )}
          {progress.workUrl && (
            <a
              href={progress.workUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open shared work
            </a>
          )}
        </>
      ) : (
        <p>No progress shared yet.</p>
      )}
      {editable && (
        <WorkspaceDetails open={!progress}>
          <summary>Update progress</summary>
          <form
            className={styles.reportForm}
            aria-label="Share work in progress"
            onSubmit={(event) => {
              event.preventDefault();
              void work.share();
            }}
          >
            <p>
              Shared updates are visible to your supervisor before submission.
            </p>
            <label htmlFor={`${id}-note`}>Progress update or draft work</label>
            <textarea
              id={`${id}-note`}
              disabled={disabled || work.saving}
              rows={4}
              maxLength={5000}
              required
              value={work.draft.note}
              onChange={(event) => work.change("note", event.target.value)}
            />
            <label htmlFor={`${id}-percent`}>Reported progress (%)</label>
            <input
              id={`${id}-percent`}
              disabled={disabled || work.saving}
              type="number"
              min={0}
              max={100}
              step={1}
              value={work.draft.percent}
              onChange={(event) => work.change("percent", event.target.value)}
            />
            <label htmlFor={`${id}-blocker`}>Blocker (optional)</label>
            <textarea
              id={`${id}-blocker`}
              disabled={disabled || work.saving}
              rows={2}
              maxLength={1000}
              value={work.draft.blocker}
              onChange={(event) => work.change("blocker", event.target.value)}
            />
            <label htmlFor={`${id}-url`}>Shared work link (optional)</label>
            <input
              id={`${id}-url`}
              disabled={disabled || work.saving}
              type="url"
              maxLength={2000}
              value={work.draft.workUrl}
              onChange={(event) => work.change("workUrl", event.target.value)}
            />
            {work.stale && (
              <p role="alert">
                This task changed. Your update is retained.{" "}
                <button type="button" onClick={work.useLatest}>
                  Use latest update
                </button>
              </p>
            )}
            <button
              className={styles.primary}
              type="submit"
              disabled={
                disabled ||
                work.saving ||
                work.stale ||
                !work.dirty ||
                !work.draft.note.trim()
              }
            >
              {work.saving ? "Sharing…" : "Share progress"}
            </button>
          </form>
        </WorkspaceDetails>
      )}
    </section>
  );
}
