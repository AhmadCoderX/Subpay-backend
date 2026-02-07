import { sendNotificationToUserSafe } from "./notification";
import prisma from "./prisma";

// Notification service (stubbed for current schema: Section, Demand, etc. not present)
export class NotificationService {
  static async getTopLevelSectionUsers(_sectionId: string) {
    return { section: null, users: [] as { id: string; fullName: string | null; email: string; role: string }[] };
  }

  static async getSectionNotificationUsers(_sectionId: string) {
    return { section: null, users: [] as { id: string; fullName: string | null; email: string; role: string }[] };
  }

  static async getAdminUsers() {
    return prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true, fullName: true, email: true, role: true },
    });
  }

  static async getHeadAccountantUsers() {
    return [];
  }

  static async getAccountantUsers() {
    return [];
  }

  static async sendNotificationsToUsers(
    userIds: string[],
    title: string,
    body: string,
    data: Record<string, string> = {}
  ) {
    await Promise.all(
      userIds.map((userId) =>
        sendNotificationToUserSafe({ userId, title, body, data })
      )
    );
  }

  static async notifyDemandCreated(_demandId: string) {
    // Demand model not in schema
  }

  static async notifyDemandApproval(
    _demandId: string,
    _approverId: string,
    _status: "APPROVED" | "REJECTED"
  ) {
    // Demand model not in schema
  }

  static async notifyPOCreated(_poId: string) {
    // PurchaseOrder model not in schema
  }

  static async notifyStoreTransaction(_transactionId: string) {
    // StoreTransaction model not in schema
  }

  static async notifyUserAssignment(_assignmentData: {
    userId: string;
    sectionId: string;
    role: string;
    assignedBy: string;
  }) {
    // Section model not in schema
  }

  static async notifyAccountantEvent(eventData: {
    type: string;
    description: string;
    data: Record<string, string>;
  }) {
    const adminUsers = await this.getAdminUsers();
    await this.sendNotificationsToUsers(
      adminUsers.map((u) => u.id),
      "Accountant Event",
      eventData.description,
      { ...eventData.data, type: "ACCOUNTANT_EVENT", eventType: eventData.type }
    );
  }

  static async notifyVendorPayment(_paymentId: string) {
    // VendorPayment model not in schema
  }

  static async notifyMaterialCap(_materialCapId: string) {
    // MaterialCap model not in schema
  }
}
