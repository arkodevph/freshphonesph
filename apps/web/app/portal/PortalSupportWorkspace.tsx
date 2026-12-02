"use client";

import { useEffect, useRef, useState } from "react";
import type { SupportCase, SupportCaseDetail } from "@/lib/api";
import type * as React from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  ArrowLeft,
  PaperPlaneRight,
  ChatCircleDots,
  MagnifyingGlass,
  NotePencil,
  Plus,
  X,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import { createStyleSpring } from "@/lib/style-spring";
import WorkspaceModalMotion from "@/components/WorkspaceModalMotion";
import PortalMessageConversation from "./PortalMessageConversation";
import styles from "./portal-messages.module.css";

type Props = {
  submitConcern: (event: React.FormEvent) => Promise<void>;
  concern: { category: string; description: string };
  setConcern: Dispatch<
    SetStateAction<{ category: string; description: string }>
  >;
  submitting: boolean;
  requestError: string | null;
  clearRequestError: () => void;
  supportStatus: "loading" | "ready" | "error";
  cases: SupportCase[];
  loadSupport: () => void;
  visibleCases: SupportCase[];
  activeCaseId: string | null;
  openCase: (id: string) => Promise<void>;
  caseLoading: boolean;
  caseDetail: SupportCaseDetail | null;
  submitReply: (event: React.FormEvent) => Promise<void>;
  replyText: string;
  setReplyText: Dispatch<SetStateAction<string>>;
  replying: boolean;
  supportPageCount: number;
  currentSupportPage: number;
  changeSupportPage: (page: number) => void;
};

export default function PortalSupportWorkspace({
  submitConcern,
  concern,
  setConcern,
  submitting,
  requestError,
  clearRequestError,
  supportStatus,
  cases,
  loadSupport,
  visibleCases,
  activeCaseId,
  openCase,
  caseLoading,
  caseDetail,
  submitReply,
  replyText,
  setReplyText,
  replying,
  supportPageCount,
  currentSupportPage,
  changeSupportPage,
}: Props) {
  const [composing, setComposing] = useState(false);

  function openCompose() {
    clearRequestError();

    setComposing(true);
  }

  const dialog = useRef<HTMLDialogElement>(null);

  const composer = useRef<HTMLTextAreaElement>(null);

  const currentCase = useRef(activeCaseId);

  currentCase.current = activeCaseId;

  async function sendReply(event: React.FormEvent) {
    const field = composer.current;

    const selected = currentCase.current;

    const focused = document.activeElement;

    await submitReply(event);

    requestAnimationFrame(() => {
      if (
        composer.current === field &&
        selected === currentCase.current &&
        (document.activeElement === document.body ||
          document.activeElement === focused)
      ) {
        field?.focus({ preventScroll: true });
      }
    });
  }

  const pane = useRef<HTMLElement>(null);

  const [query, setQuery] = useState("");

  const previousSubmitting = useRef(false);

  function followSupportHash(target = window.location.hash) {
    if (target === "#new-request") {
      openCompose();
    } else if (target === "#request-history") {
      setQuery("");

      if (activeCaseId) {
        void openCase(activeCaseId);
      }
    } else {
      return;
    }

    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
  }

  useEffect(() => {
    followSupportHash();

    const followHash = () => {
      followSupportHash();
    };

    const followLink = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest<HTMLAnchorElement>("a[href]");

      if (
        !link ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      ) {
        return;
      }

      const url = new URL(link.href);

      if (
        url.origin === window.location.origin &&
        url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        ["#new-request", "#request-history"].includes(url.hash)
      ) {
        event.preventDefault();

        followSupportHash(url.hash);
      }
    };

    window.addEventListener("hashchange", followHash);

    document.addEventListener("click", followLink, true);

    return () => {
      window.removeEventListener("hashchange", followHash);

      document.removeEventListener("click", followLink, true);
    };
  });

  useEffect(() => {
    if (composing && !dialog.current?.open) {
      dialog.current?.showModal();
    } else if (!composing && dialog.current?.open) {
      dialog.current?.close();
    }
  }, [composing]);

  useEffect(() => {
    if (!pane.current) {
      return;
    }

    const spring = createStyleSpring(pane.current, {
      "--conversation-progress": 0,
    });

    spring.to({ "--conversation-progress": 1 });

    return () => {
      return spring.dispose();
    };
  }, [activeCaseId]);

  useEffect(() => {
    const finished = previousSubmitting.current && !submitting;

    previousSubmitting.current = submitting;

    if (finished && !concern.description) {
      setComposing(false);
    }
  }, [submitting, concern.category, concern.description, composing]);

  const active = cases.find((item) => {
    return String(item.id) === activeCaseId;
  });

  const detail =
    caseDetail && String(caseDetail.id) === activeCaseId ? caseDetail : null;

  const closed =
    detail && ["resolved", "closed"].includes(detail.status.toLowerCase());

  return (
    <div className={styles.workspace} data-portal-messages>
      <WorkspaceModalMotion />
      <section
        id="request-history"
        tabIndex={-1}
        onFocus={(event) => {
          if (event.target === event.currentTarget) {
            followSupportHash();
          }
        }}
        className={styles.rail}
        aria-label="Support inbox"
        data-mobile-hidden={!!activeCaseId}
      >
        <header className={styles.railHeader}>
          <div>
            <h2>Support</h2>
          </div>
          <button
            id="new-request"
            type="button"
            className={`${styles.iconButton} ${styles.newMessage}`}
            aria-label="New support request"
            onFocus={() => {
              followSupportHash();
            }}
            onClick={() => {
              return openCompose();
            }}
          >
            <Plus size={21} />
          </button>
        </header>
        <label className={styles.search}>
          <MagnifyingGlass size={17} aria-hidden="true" />
          <input
            aria-label="Search your requests"
            placeholder="Search requests"
            value={query}
            onChange={(event) => {
              return setQuery(event.target.value);
            }}
          />
        </label>
        <div className={styles.listHeading}>
          <span id="support-requests-title">Your requests</span>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Refresh support messages"
            onClick={loadSupport}
          >
            <ArrowsClockwise size={17} />
          </button>
        </div>
        {supportStatus === "loading" && (
          <p role="status" className={styles.loading}>
            <i />
            Loading requests…
          </p>
        )}
        {supportStatus === "error" && (
          <div role="alert" className={styles.feedback}>
            Could not load your requests.{" "}
            <button type="button" onClick={loadSupport}>
              Retry
            </button>
          </div>
        )}
        <div className={styles.conversations}>
          {visibleCases
            .filter((item) => {
              return `${item.category} ${item.description}`
                .toLowerCase()
                .includes(query.toLowerCase());
            })
            .map((item) => {
              return (
                <button
                  type="button"
                  key={item.id}
                  id={`case-${item.id}`}
                  className={styles.row}
                  aria-current={
                    activeCaseId === String(item.id) ? "true" : undefined
                  }
                  onClick={() => {
                    return void openCase(String(item.id));
                  }}
                >
                  <span className={styles.avatar}>
                    <ChatCircleDots size={22} />
                  </span>
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>
                      <strong>{item.category}</strong>
                    </span>
                    <span className={styles.preview}>{item.description}</span>
                    <span className={styles.rowMeta}>
                      {item.status.replaceAll("_", " ")}
                      {item.status.toLowerCase() === "waiting_for_client" && (
                        <span>Reply needed</span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          {supportStatus === "ready" && !cases.length && (
            <div className={styles.emptyList}>
              <ChatCircleDots size={30} />
              <strong>No requests yet</strong>
              <button
                type="button"
                onClick={() => {
                  return openCompose();
                }}
              >
                Send your first request
              </button>
            </div>
          )}
          {query &&
            cases.length > 0 &&
            !visibleCases.some((item) => {
              return `${item.category} ${item.description}`
                .toLowerCase()
                .includes(query.toLowerCase());
            }) && <p className={styles.feedback}>No matches on this page.</p>}
        </div>
        {supportPageCount > 1 && (
          <nav className={styles.pagination} aria-label="Support request pages">
            <button
              disabled={currentSupportPage <= 1}
              onClick={() => {
                return changeSupportPage(currentSupportPage - 1);
              }}
            >
              Previous
            </button>
            <span>
              {currentSupportPage} / {supportPageCount}
            </span>
            <button
              disabled={currentSupportPage >= supportPageCount}
              onClick={() => {
                return changeSupportPage(currentSupportPage + 1);
              }}
            >
              Next
            </button>
          </nav>
        )}
        <footer className={styles.railFooter}>
          Your conversations with Customer Service
        </footer>
      </section>
      <section
        className={styles.pane}
        ref={pane}
        data-open={!!activeCaseId}
        aria-label="Support conversation"
      >
        {activeCaseId ? (
          <>
            <header className={styles.threadHeader}>
              <button
                type="button"
                aria-label="Back to requests"
                className={`${styles.iconButton} ${styles.back}`}
                onClick={() => {
                  return void openCase(activeCaseId);
                }}
              >
                <ArrowLeft size={20} />
              </button>
              <span className={styles.avatar}>
                <ChatCircleDots size={22} />
              </span>
              <div className={styles.identity}>
                <h2>{active?.category ?? "Your request"}</h2>
                <span>
                  {active?.assigned_staff_name ?? "Customer Service"} ·{" "}
                  {active?.status.replaceAll("_", " ")}
                </span>
              </div>
            </header>
            <PortalMessageConversation detail={detail} loading={caseLoading} />
            <div className={styles.composer}>
              {closed ? (
                <p className={styles.feedback}>
                  This request is {detail.status}.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      return openCompose();
                    }}
                  >
                    Start a new request
                  </button>
                </p>
              ) : (
                <form onSubmit={sendReply}>
                  <label htmlFor="customer-message" className={styles.srOnly}>
                    Reply to Customer Service
                  </label>
                  <div className={styles.composerBox}>
                    <textarea
                      ref={composer}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();

                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      id="customer-message"
                      rows={1}
                      value={replyText}
                      onChange={(event) => {
                        return setReplyText(event.target.value);
                      }}
                      disabled={replying || caseLoading || !detail}
                      maxLength={5000}
                      required
                      placeholder="Reply to Customer Service…"
                    />
                    <button
                      className={styles.send}
                      type="submit"
                      aria-label="Send support reply"
                      disabled={
                        replying || !replyText.trim() || caseLoading || !detail
                      }
                    >
                      {replying ? (
                        <i className={styles.spinner} />
                      ) : (
                        <PaperPlaneRight weight="fill" size={20} />
                      )}
                    </button>
                  </div>
                  <div className={styles.composerMeta}>
                    <span>Only you and Customer Service</span>
                  </div>
                </form>
              )}
            </div>
          </>
        ) : (
          <div className={styles.welcome}>
            <span className={styles.welcomeIcon}>
              <ChatCircleDots size={38} weight="light" />
            </span>
            <h2>Customer Service</h2>
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                return openCompose();
              }}
            >
              New request <NotePencil size={18} />
            </button>
          </div>
        )}
      </section>
      <dialog
        ref={dialog}
        data-message-compose
        onCancel={(event) => {
          event.preventDefault();

          setComposing(false);
        }}
        className={styles.dialog}
        onClose={() => {
          return setComposing(false);
        }}
        aria-labelledby="support-compose-title"
      >
        <header>
          <h2 id="support-compose-title">New support request</h2>
          <button
            type="button"
            aria-label="Close new request"
            className={styles.iconButton}
            onClick={() => {
              return setComposing(false);
            }}
          >
            <X size={20} />
          </button>
        </header>
        <form onSubmit={submitConcern} className={styles.requestForm}>
          {requestError && (
            <p role="alert" className={styles.feedback}>
              {requestError}
            </p>
          )}
          <label htmlFor="support-category">
            Category
            <select
              id="support-category"
              value={concern.category}
              required
              disabled={submitting}
              onChange={(event) => {
                return setConcern((current) => {
                  return {
                    ...current,
                    category: event.target.value,
                  };
                });
              }}
            >
              <option value="">Choose a category</option>
              {["Payment", "Unit / device", "Account", "Other"].map(
                (category) => {
                  return <option key={category}>{category}</option>;
                },
              )}
            </select>
          </label>
          <label htmlFor="support-description">
            Your message
            <textarea
              id="support-description"
              value={concern.description}
              onChange={(event) => {
                return setConcern((current) => {
                  return {
                    ...current,
                    description: event.target.value,
                  };
                });
              }}
              required
              minLength={10}
              maxLength={5000}
              disabled={submitting}
              placeholder="What would you like help with?"
            />
          </label>
          <button
            type="submit"
            className={styles.primary}
            disabled={
              submitting ||
              !concern.category ||
              concern.description.trim().length < 10
            }
          >
            {submitting ? "Sending…" : "Send request"}
          </button>
        </form>
      </dialog>
    </div>
  );
}
