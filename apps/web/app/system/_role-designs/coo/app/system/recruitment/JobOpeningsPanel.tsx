"use client";

import { TableSkeletonRows } from "@/app/system/_role-designs/coo/components/WorkspaceProgress";
import WorkspaceNativeSelect from "@/app/system/_role-designs/coo/components/WorkspaceNativeSelect";
import type { Paginated } from "@/lib/api";
import { type Applicant, type JobOpening } from "@/lib/api";
import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  DirectoryPages,
  DirectoryState,
} from "@/app/system/_role-designs/coo/app/system/recruitment/recruitment-view";
import styles from "@/app/system/_role-designs/coo/app/system/recruitment/recruitment.module.css";

type Props = {
  isCoo: boolean;
  disabled: boolean;
  jobs: {
    data: Paginated<JobOpening> | null;
    loading: boolean;
    error: string;
    page: number;
    query: Record<string, string>;
    refresh: () => void;
    search: (query: Record<string, string>) => void;
    goTo: (page: number) => void;
  };
  jobFilter: { q: string; status: string };
  setJobFilter: Dispatch<SetStateAction<{ q: string; status: string }>>;
  toggleJob: (row: JobOpening) => Promise<void>;
  removeJob: (row: JobOpening) => Promise<boolean>;
  busy: string;
  setRoleFilter: Dispatch<SetStateAction<{ id: string; title: string } | null>>;
  setApplicantFilter: Dispatch<SetStateAction<{ q: string; status: string }>>;
  applicants: {
    data: Paginated<Applicant> | null;
    loading: boolean;
    error: string;
    page: number;
    query: Record<string, string>;
    refresh: () => void;
    search: (query: Record<string, string>) => void;
    goTo: (page: number) => void;
  };
};

export default function JobOpeningsPanel({
  isCoo,
  disabled,
  jobs,
  jobFilter,
  setJobFilter,
  toggleJob,
  removeJob,
  busy,
  setRoleFilter,
  setApplicantFilter,
  applicants,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState<JobOpening | null>(null);

  const deleteButtons = useRef<Record<string, HTMLButtonElement | null>>({});

  function cancelRemove() {
    const id = confirmDelete?.id;

    setConfirmDelete(null);

    requestAnimationFrame(() => {
      if (id) {
        deleteButtons.current[String(id)]?.focus();
      }
    });
  }

  async function confirmRemove(row: JobOpening) {
    if (confirmDelete?.id !== row.id) {
      return;
    }

    if (await removeJob(row)) {
      setConfirmDelete(null);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="job-list-heading">
      <div className={styles.panelHeading}>
        <div>
          <h2 id="job-list-heading">Job openings</h2>
        </div>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={disabled}
          onClick={jobs.refresh}
        >
          Refresh jobs
        </button>
      </div>
      <form
        className={styles.directoryFilters}
        onSubmit={(event) => {
          event.preventDefault();

          jobs.search({
            ...(jobFilter.q.trim() ? { q: jobFilter.q.trim() } : {}),
            ...(jobFilter.status ? { status: jobFilter.status } : {}),
          });
        }}
      >
        <label>
          Search jobs
          <input
            type="search"
            maxLength={100}
            value={jobFilter.q}
            onChange={(event) => {
              return setJobFilter({ ...jobFilter, q: event.target.value });
            }}
            placeholder="Title, description, location or type"
          />
        </label>
        <label>
          Job status
          <WorkspaceNativeSelect
            aria-label="Job status"
            value={jobFilter.status}
            onChange={(event) => {
              return setJobFilter({
                ...jobFilter,
                status: event.target.value,
              });
            }}
          >
            <option value="">All openings</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </WorkspaceNativeSelect>
        </label>
        <button type="submit" className={styles.secondaryButton}>
          Search jobs
        </button>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => {
            setJobFilter({ q: "", status: "" });

            jobs.search({});
          }}
        >
          Clear job filters
        </button>
      </form>
      {isCoo && !jobs.loading && !jobs.error && jobs.data?.count === 0 ? (
        <div className={styles.jobsEmpty}>
          <h3>
            {Object.keys(jobs.query).length
              ? "No openings match these filters"
              : "Your next hire starts here"}
          </h3>
          <p>
            {Object.keys(jobs.query).length
              ? "Try another search or clear the job filters to see all openings."
              : "Post a job opening above when you’re ready to receive applications on the public job board."}
          </p>
        </div>
      ) : (
        <DirectoryState directory={jobs} name="jobs" />
      )}
      {((jobs.loading && !jobs.data) ||
        (jobs.data && (!isCoo || jobs.data.results.length > 0))) && (
        <div
          className={styles.tableWrap}
          tabIndex={0}
          role="region"
          aria-label="Job openings table"
        >
          <table style={{ tableLayout: "fixed", overflowWrap: "anywhere" }}>
            <colgroup>
              {[26, 18, 10, 14, 32].map((width, index) => {
                return <col key={index} style={{ width: `${width}%` }} />;
              })}
            </colgroup>
            <caption>
              {jobs.data?.count ?? "…"} matching openings · All pages searched
            </caption>
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Work setup</th>
                <th scope="col">Applicants</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.loading && !jobs.data && (
                <TableSkeletonRows columns={5} label="Loading job openings" />
              )}
              {jobs.data?.results.map((row) => {
                return (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                      <small>{row.description || "No description added"}</small>
                    </td>
                    <td>
                      {row.location || "—"}
                      <small>{row.employment_type || "Type not set"}</small>
                    </td>
                    <td>{row.applicant_count ?? 0}</td>
                    <td>
                      <span
                        className={
                          row.is_open ? styles.openStatus : styles.closedStatus
                        }
                      >
                        {row.is_open ? "Open" : "Closed"}
                      </span>
                    </td>
                    <td className={styles.actionCell}>
                      {confirmDelete?.id === row.id ? (
                        <div
                          className={styles.deleteConfirm}
                          role="group"
                          aria-label={`Confirm deleting ${row.title}`}
                          onKeyDown={(event) => {
                            if (event.key === "Escape" && !disabled) {
                              event.preventDefault();

                              cancelRemove();
                            }
                          }}
                        >
                          <span>Delete opening?</span>
                          <button
                            type="button"
                            autoFocus
                            disabled={disabled}
                            onClick={cancelRemove}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className={styles.confirmDelete}
                            disabled={disabled}
                            onClick={() => {
                              return void confirmRemove(row);
                            }}
                          >
                            {busy === `delete-job-${row.id}`
                              ? "Deleting…"
                              : "Delete"}
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              return void toggleJob(row);
                            }}
                          >
                            {busy === `job-${row.id}`
                              ? "Saving…"
                              : row.is_open
                                ? "Close role"
                                : "Reopen"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const scope = {
                                id: String(row.id),
                                title: row.title,
                              };

                              setRoleFilter(scope);

                              setApplicantFilter({ q: "", status: "" });

                              applicants.search({ jobId: scope.id });
                            }}
                          >
                            View applicants
                          </button>
                          <button
                            type="button"
                            ref={(element) => {
                              deleteButtons.current[String(row.id)] = element;
                            }}
                            className={styles.deleteAction}
                            disabled={
                              disabled || (row.applicant_count ?? 0) > 0
                            }
                            aria-label={
                              (row.applicant_count ?? 0) > 0
                                ? `Delete ${row.title} (unavailable: opening has applicants)`
                                : `Delete ${row.title}`
                            }
                            title={
                              (row.applicant_count ?? 0) > 0
                                ? "Close the role instead — openings with applicants cannot be deleted."
                                : `Delete ${row.title}`
                            }
                            onClick={() => {
                              setConfirmDelete(row);
                            }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <DirectoryPages directory={jobs} name="Job pages" />
    </section>
  );
}
