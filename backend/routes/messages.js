/**
 * Message Management Routes
 * Routes protected by requireAuth
 * Validates: Requirements 10.5, 10.6, 10.8
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  sendMessage,
  replyMessage,
  getThread,
} from "../controllers/messages.js";

const router = express.Router();

// Send a new message - All authenticated users can send messages
router.post("/messages", requireAuth, sendMessage);

// Reply to a message - All authenticated users can reply
router.post("/messages/:messageId/reply", requireAuth, replyMessage);

// Get a message thread - All authenticated users can view their threads
router.get("/messages/:messageId/thread", requireAuth, getThread);

export default router;
