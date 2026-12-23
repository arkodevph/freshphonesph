import WorkspaceProgress from "./WorkspaceProgress";
import styles from "./messages-loading.module.css";

export default function MessagesLoading({
  label = "Loading messages…",
  inline = false,
  page = false,
}: {
  label?: string;
  inline?: boolean;
  page?: boolean;
}) {
  return (
    <div
      className={inline ? styles.inline : page ? styles.page : styles.panel}
      data-messages-loading={inline ? "inline" : page ? "page" : "panel"}
    >
      <WorkspaceProgress label={label} />
    </div>
  );
}
