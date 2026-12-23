export type MessagingPresence = {
  online: boolean | null;
  lastActiveAt: string | null;
};

export function presenceLabel(
  presence: MessagingPresence | null,
  now = Date.now(),
) {
  if (!presence?.lastActiveAt || presence.online === null) {
    return "";
  }

  if (presence.online) {
    return "Online";
  }

  const elapsed = now - Date.parse(presence.lastActiveAt);

  if (!Number.isFinite(elapsed)) {
    return "";
  }

  const minutes = Math.max(1, Math.floor(elapsed / 60000));

  if (minutes < 60) {
    return `Last active ${minutes === 1 ? "a minute" : `${minutes} minutes`} ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `Last active ${hours === 1 ? "an hour" : `${hours} hours`} ago`;
  }

  const days = Math.floor(hours / 24);

  return `Last active ${days === 1 ? "a day" : `${days} days`} ago`;
}
