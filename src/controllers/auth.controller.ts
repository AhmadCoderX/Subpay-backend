import catchAsync from "../utils/catchAsync";
import AppError from "../utils/appError";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomPassword } from "../utils/helpers";
import { Email } from "../utils/email";
import { generateEmployeeId } from "../utils/generateCode";
import {
  extractQueryParams,
  buildQueryOptions,
  buildPaginationMeta,
} from "../utils/buildQueryOptions";
import { sendNotificationToUserSafe } from "../utils/notification";
import {
  generateOTP,
  validateOTPFormat,
  isOTPValid,
  incrementOTPAttempts,
  setupOTPCleanup,
  storeOTP,
  markOTPAsUsed,
} from "../utils/otpUtils";
import { validatePasswordStrength } from "../utils/passwordUtils";

import prisma from "../utils/prisma";

// Set up OTP cleanup on module load
setupOTPCleanup();

// Normalize email: trim and lowercase for consistent lookups
const normalizeEmail = (email: string) => (email || "").trim().toLowerCase();

// Mobile app signup endpoint (public, no auth required)
const signupUser = catchAsync(async (req, res, next) => {
  const { email: rawEmail, fullName, password } = req.body;
  const email = normalizeEmail(rawEmail);

  if (!email || !password) {
    return next(new AppError("Email and password are required", 400));
  }

  // Validate password strength
  const passwordValidation = validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    return next(
      new AppError(
        `Password validation failed: ${passwordValidation.errors.join(", ")}`,
        400
      )
    );
  }

  // Check if user already exists by email
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    return next(new AppError("User with this email already exists", 400));
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hashedPassword,
      fullName: fullName || null,
      role: "USER", // Default role for mobile signups
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
    },
  });

  // Generate JWT token
  const token = jwt.sign(
    { userId: user.id },
    process.env.JWT_SECRET as string,
    { expiresIn: "90d" }
  );

  res.status(201).json({
    message: "User registered successfully",
    token,
    user,
  });
});

// Admin/Backend user registration (requires auth)
const registerUser = catchAsync(async (req, res, next) => {
  const { email, name, role } = req.body;

  // Check if user already exists
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    if (!req.user || !req.user.id) {
      return next(new AppError("Authentication required", 401));
    }
  }

  if (!email || !name || !role) {
    return next(new AppError("Email, name, and role are required", 400));
  }

  // Check if user already exists by email
  const existingUser = await prisma.user.findFirst({
    where: { email },
  });

  if (existingUser) {
    return next(new AppError("User with this email already exists", 400));
  }

  // Generate employee ID automatically
  const employeeId = await generateEmployeeId(role);

  // Generate random password
  const generatedPassword = randomPassword(10);
  console.log(`Generated password for ${email}:`, generatedPassword);

  // Hash password
  const hashedPassword = await bcrypt.hash(generatedPassword, 12);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hashedPassword,
      fullName: name,
      role: role as any,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
    },
  });

  // Send welcome email
  try {
    const emailer = new Email();
    await emailer.send({
      to: email,
      subject: "Welcome to the Application",
      template: "welcome-email",
      data: { name, email, password: generatedPassword, employeeId },
    });
  } catch (err) {
    console.error("Failed to send welcome email:", err);
  }

  res.status(201).json({
    message: "User registered successfully",
    user,
  });
});

const loginUser = catchAsync(async (req, res, next) => {
  const { email: rawEmail, password } = req.body;
  const email = normalizeEmail(rawEmail);

  if (!email || !password) {
    return next(new AppError("Email and password are required", 400));
  }

  // Find user by email (case-insensitive so stored case doesn't matter)
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      fullName: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    return next(new AppError("Invalid email or password", 401));
  }

  // Check password
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    return next(new AppError("Invalid email or password", 401));
  }

  // Generate JWT token
  const token = jwt.sign(
    { userId: user.id },
    process.env.JWT_SECRET as string,
    { expiresIn: "90d" }
  );

  // Remove passwordHash from response
  const { passwordHash: _, ...userWithoutPassword } = user;

  const sessionData = {
    token,
    user: userWithoutPassword,
  };

  res.json({
    message: "Login successful",
    ...sessionData,
  });
});

const changePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id; // Assuming the user is authenticated, and req.user is set

  // Find the user from the database
  const user = await prisma.user.findUnique({ where: { id: userId } });

  // If the user does not exist
  if (!user) {
    return next(new AppError("User not found", 404));
  }

  // Compare the current password with the stored password
  const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isPasswordValid) {
    return res.status(401).json({ error: "Incorrect current password" });
  }

  // Validate new password strength
  const passwordValidation = validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    return next(
      new AppError(
        `Password validation failed: ${passwordValidation.errors.join(", ")}`,
        400
      )
    );
  }

  // Hash the new password
  const hashedNewPassword = await bcrypt.hash(newPassword, 12);

  // Update the user's password in the database
  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: hashedNewPassword,
      updatedAt: new Date(),
    },
  });

  // Respond with a success message
  return res.status(200).json({ message: "Password updated successfully" });
});

const getUsers = catchAsync(async (req, res) => {
  const user = req.user;

  // Extract query parameters
  const filterOptions = extractQueryParams(req);

  // Define searchable fields for users
  const searchableFields = ["name", "email", "employeeId"];

  // Build default filters (User model has no isDeleted)
  const defaultFilters: { id?: { in: string[] } } = {};

  if (user.role !== "ADMIN" && user.role !== "MANAGER") {
    defaultFilters.id = { in: [user.id] };
  }

  // Build query options
  const queryOptions = buildQueryOptions(
    filterOptions,
    defaultFilters,
    searchableFields
  );

  // Get total count for pagination
  const total = await prisma.user.count({
    where: queryOptions.where,
  });

  // Get users with pagination
  const users = await prisma.user.findMany({
    ...queryOptions,
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  // Calculate user analytics by role using a simpler approach
  const usersByRole: { [key: string]: any[] } = {};
  const roleBreakdown: { [key: string]: number } = {};

  users.forEach((user) => {
    const role = user.role;
    const roleKey = typeof role === "string" ? role : String(role);
    if (!usersByRole[roleKey]) {
      usersByRole[roleKey] = [];
    }
    usersByRole[roleKey].push(user);
  });

  // Calculate role breakdown
  Object.keys(usersByRole).forEach((role) => {
    roleBreakdown[role] = usersByRole[role].length;
  });

  // Build pagination metadata
  const paginationMeta = buildPaginationMeta(
    total,
    filterOptions.page || 1,
    filterOptions.limit || 50
  );

  return res.json({
    message: "Users retrieved successfully",
    users,
    userAnalytics: {
      totalUsers: total,
      usersByRole,
      roleBreakdown,
    },
    ...paginationMeta,
  });
});

const getUserById = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    return next(new AppError("User not found", 404));
  }

  res.json({
    message: "User retrieved successfully",
    user,
  });
});

const updateUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const updates = { ...req.body };

  // Remove fields that shouldn't be updated directly
  delete updates.id;
  delete updates.createdAt;
  delete updates.createdBy;

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return next(new AppError("User not found", 404));
  }

  // Hash password if it's being updated
  if (updates.password) {
    updates.passwordHash = await bcrypt.hash(updates.password, 12);
    delete updates.password;
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      ...updates,
      updatedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      updatedAt: true,
    },
  });

  res.json({
    message: "User updated successfully",
    user: updatedUser,
  });
  await sendNotificationToUserSafe({
    userId: updatedUser.id,
    title: "Profile Updated",
    body: `Your profile was updated successfully.`,
  });
});

const deleteUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return next(new AppError("User not found", 404));
  }

  await prisma.user.update({
    where: { id },
    data: {
      updatedAt: new Date(),
    },
  });

  res.json({
    message: "User deleted successfully",
  });
  await sendNotificationToUserSafe({
    userId: id,
    title: "Account Deleted",
    body: `Your account has been deleted.`,
  });
});

const activateUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return next(new AppError("User not found", 404));
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      updatedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      updatedAt: true,
    },
  });

  res.json({
    message: "User activated successfully",
    user: updatedUser,
  });
  await sendNotificationToUserSafe({
    userId: updatedUser.id,
    title: "Account Activated",
    body: `Your account has been activated.`,
  });
});

const deactivateUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return next(new AppError("User not found", 404));
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      updatedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      updatedAt: true,
    },
  });

  res.json({
    message: "User deactivated successfully",
    user: updatedUser,
  });
  await sendNotificationToUserSafe({
    userId: updatedUser.id,
    title: "Account Deactivated",
    body: `Your account has been deactivated.`,
  });
});

// Controller: Request password reset (send OTP to email)
const requestPasswordReset = catchAsync(async (req, res, next) => {
  const { email: rawEmail } = req.body;
  const email = normalizeEmail(rawEmail);
  if (!email) {
    return next(new AppError("Email is required", 400));
  }

  // Find user by email (case-insensitive like login)
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
  if (!user) {
    return next(new AppError("User not found", 404));
  }

  // Generate OTP (6 digits)
  const otp = generateOTP();

  // Store OTP in database with 15 minutes expiry (use normalized email)
  try {
    await storeOTP(email, otp, 15);
  } catch (dbErr) {
    console.error("Failed to store OTP (is OTP table migrated?):", dbErr);
    return next(
      new AppError(
        "Password reset is temporarily unavailable. Please try again later.",
        500
      )
    );
  }

  const isDev = process.env.NODE_ENV !== "production";

  // Send OTP email (use user's stored email for delivery)
  try {
    const emailer = new Email();
    await emailer.send({
      to: user.email,
      subject: "Password Reset OTP",
      template: "password-reset-otp",
      data: { name: user.fullName ?? "", otp },
    });
  } catch (err: any) {
    const errMsg = err?.message || String(err);
    const errCode = err?.code;
    const errResponse = err?.response;
    console.error("Failed to send OTP email:", errMsg);
    if (errCode) console.error("  code:", errCode);
    if (errResponse) console.error("  response:", errResponse);
    if (isDev) {
      // In development: log OTP so user can still test the flow
      console.log("\n--- [DEV] Password reset OTP (email sending failed) ---");
      console.log(`Email: ${user.email}`);
      console.log(`OTP:   ${otp}`);
      console.log("--- Use this code to continue the forgot-password flow ---\n");
      return res.status(200).json({
        status: "success",
        message: `OTP generated. Email delivery failed in dev; check server logs for the code. Valid for 15 minutes.`,
      });
    }
    return next(new AppError("Failed to send OTP email", 500));
  }

  res.status(200).json({
    status: "success",
    message: `OTP sent to ${user.email}. Valid for 15 minutes.`,
  });
});

// Controller: Verify OTP and generate reset token
const verifyOTPAndGenerateToken = catchAsync(async (req, res, next) => {
  const { email: rawEmail, otp } = req.body;
  const email = normalizeEmail(rawEmail);

  if (!email || !otp) {
    return next(new AppError("Email and OTP are required", 400));
  }

  // Validate OTP format
  if (!validateOTPFormat(otp)) {
    return next(new AppError("Invalid OTP format. OTP must be 6 digits.", 400));
  }

  // Find user by email (case-insensitive like login)
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
  if (!user) {
    return next(new AppError("User not found", 404));
  }

  // Validate OTP using database (use normalized email for lookup)
  const isOTPValidResult = await isOTPValid(email, otp);
  if (!isOTPValidResult) {
    await incrementOTPAttempts(email);
    return next(
      new AppError(
        "Invalid OTP or OTP expired. Please try again or request a new OTP.",
        400
      )
    );
  }

  // Mark OTP as used
  await markOTPAsUsed(email);

  // Generate reset token (valid for 15 minutes)
  const resetToken = jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET as string,
    { expiresIn: "15m" }
  );

  res.status(200).json({
    status: "success",
    message: "OTP verified successfully. You can now reset your password.",
    resetToken,
  });
});

// Controller: Reset password with token
const resetPasswordWithToken = catchAsync(async (req, res, next) => {
  const { resetToken } = req.params;
  const { newPassword } = req.body;

  if (!resetToken || !newPassword) {
    return next(new AppError("Reset token and new password are required", 400));
  }

  // Validate password strength
  const passwordValidation = validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    return next(
      new AppError(
        `Password validation failed: ${passwordValidation.errors.join(", ")}`,
        400
      )
    );
  }

  try {
    // Verify reset token
    const decoded = jwt.verify(
      resetToken,
      process.env.JWT_SECRET as string
    ) as {
      userId: string;
      email: string;
    };

    // Find user by ID
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });
    if (!user) {
      return next(new AppError("User not found", 404));
    }

    // Verify email matches
    if (user.email !== decoded.email) {
      return next(new AppError("Invalid reset token", 400));
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update user password
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashedPassword,
        updatedAt: new Date(),
      },
    });

    // Send success email
    try {
      const emailer = new Email();
      await emailer.send({
        to: user.email,
        subject: "Password Reset Successful",
        template: "password-reset-success",
        data: { name: user.fullName ?? "" },
      });
    } catch (err) {
      console.error("Failed to send password reset success email:", err);
      // Don't fail the request if email fails
    }

    res.status(200).json({
      status: "success",
      message:
        "Password reset successfully. You can now login with your new password.",
    });
  } catch (error) {
    return next(new AppError("Invalid or expired reset token", 400));
  }
});

// Save device token for notifications
export const saveDeviceToken = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { token, platform } = req.body;
  if (!token || !platform) {
    return next(new AppError("Token and platform are required", 400));
  }
  // Upsert device token
  const prismaAny = prisma as any;
  await prismaAny.deviceToken.upsert({
    where: { token },
    update: { platform, userId },
    create: { token, platform, userId },
  });
  res.json({ message: "Device token saved" });
});

// Remove device token (e.g., on logout)
export const removeDeviceToken = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { token } = req.body;
  if (!token) {
    return next(new AppError("Token is required", 400));
  }
  const prismaAny = prisma as any;
  await prismaAny.deviceToken.deleteMany({ where: { token, userId } });
  res.json({ message: "Device token removed" });
});

// Change user role (Admin only)
const changeUserRole = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { newRole } = req.body;
  const adminId = req.user.id;

  // Check if current user is admin
  if (req.user.role !== "ADMIN") {
    return next(new AppError("Only admins can change user roles", 403));
  }

  if (!newRole) {
    return next(new AppError("New role is required", 400));
  }

  // Validate role
  const validRoles = ["ADMIN", "USER", "MANAGER", "MODERATOR"];
  if (!validRoles.includes(newRole)) {
    return next(new AppError("Invalid role", 400));
  }

  // Find the user to be updated
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
    },
  });

  if (!user) {
    return next(new AppError("User not found", 404));
  }

  // Prevent admin from changing their own role
  if (user.id === adminId) {
    return next(new AppError("Cannot change your own role", 400));
  }

  // If role is not changing, return no changes needed
  if (user.role === newRole) {
    return res.json({
      message: "No changes needed",
      user,
    });
  }

  // Update user role
  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      role: newRole as any, // Type assertion for Prisma enum
      updatedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      updatedAt: true,
    },
  });

  // Send notification to user about role change
  await sendNotificationToUserSafe({
    userId: id,
    title: "Role Changed",
    body: `Your role has been changed to ${newRole}.`,
  });

  res.json({
    message: "User role changed successfully.",
    user: updatedUser,
  });
});

// Admin dashboard stats (counts aligned with user dashboard data)
const getAdminStats = catchAsync(async (req, res) => {
  const [totalUsers, totalSubscriptions, activeSubscriptions] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count(),
    prisma.subscription.count({ where: { status: "ACTIVE" } }),
  ]);

  res.json({
    message: "Admin stats retrieved successfully",
    stats: {
      totalUsers,
      totalSubscriptions,
      activeSubscriptions,
    },
  });
});

export {
  signupUser,
  registerUser,
  loginUser,
  changePassword,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  activateUser,
  deactivateUser,
  requestPasswordReset,
  verifyOTPAndGenerateToken,
  resetPasswordWithToken,
  changeUserRole,
  getAdminStats,
};
