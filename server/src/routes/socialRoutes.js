import express from "express";
import {
  acceptFriendRequest,
  getFriends,
  getFriendRequests,
  getLeaderboard,
  searchUsers,
  sendFriendRequest
} from "../controllers/socialController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/search", searchUsers);
router.post("/request", sendFriendRequest);
router.get("/requests", getFriendRequests);
router.get("/friends", getFriends);
router.post("/accept", acceptFriendRequest);
router.get("/leaderboard", getLeaderboard);

export default router;
