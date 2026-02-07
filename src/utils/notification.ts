import { sendFirebaseNotification } from "./firebase";

export async function sendNotificationToUser({
  userId,
  title,
  body,
  data = {},
}: {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}) {
  // DeviceToken model not in current schema; skip push until device tokens are added
  const tokenList: string[] = [];
  if (tokenList.length === 0) {
    return { success: false, error: "No device tokens for user" };
  }
  return sendFirebaseNotification({ tokens: tokenList, title, body, data });
}

// Utility: Safe notification sending (does not throw)
export async function sendNotificationToUserSafe({
  userId,
  title,
  body,
  data = {},
}: {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}) {
  try {
    return await sendNotificationToUser({ userId, title, body, data });
  } catch (err) {
    console.error("Notification error for user", userId, err);
    return null;
  }
}
