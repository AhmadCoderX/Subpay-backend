import express from "express";
const router = express.Router();

import authRoutes from "./auth";

// Authentication and user management
router.use("/auth", authRoutes);

export default router;