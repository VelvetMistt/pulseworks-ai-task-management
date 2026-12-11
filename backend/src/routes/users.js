import { Router } from "express";
import mongoose from "mongoose";
import Contact from "../models/Contact.js";

const router = Router();

const toUserResponse = ({ _id, username, email, phonenumber }) => ({
  id: String(_id),
  username,
  email,
  phonenumber,
});

const getUsersForAccount = (userId) =>
  Contact.find({ userId }).sort({ createdAt: 1 }).lean();

const getContactInput = (body) => {
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phonenumber =
    typeof body?.phonenumber === "string" ? body.phonenumber.trim() : "";

  if (!username || !email || !phonenumber || !email.includes("@")) {
    return null;
  }

  return { username, email, phonenumber };
};

router.get("/", async (req, res) => {
  try {
    const users = await getUsersForAccount(req.user.userId);
    return res.json(users.map(toUserResponse));
  } catch {
    return res.status(500).json({ message: "Unable to load users." });
  }
});

router.get("/:id", async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "User not found" });
  }

  try {
    const user = await Contact.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    }).lean();

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json(toUserResponse(user));
  } catch {
    return res.status(500).json({ message: "Unable to load user." });
  }
});

router.post("/", async (req, res) => {
  const userInput = getContactInput(req.body);
  if (!userInput) {
    return res.status(400).json({
      message: "Username, valid email, and phone number are required",
    });
  }

  try {
    await Contact.create({ ...userInput, userId: req.user.userId });
    const users = await getUsersForAccount(req.user.userId);
    return res.status(201).json(users.map(toUserResponse));
  } catch {
    return res.status(500).json({ message: "Unable to create user." });
  }
});

router.put("/:id", async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "User not found" });
  }

  const updates = {};
  for (const field of ["username", "email", "phonenumber"]) {
    if (req.body?.[field] === undefined) continue;
    if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
      return res.status(400).json({ message: "User fields cannot be empty." });
    }
    updates[field] =
      field === "email" ? req.body[field].trim().toLowerCase() : req.body[field].trim();
  }

  if (Object.keys(updates).length === 0 || (updates.email && !updates.email.includes("@"))) {
    return res.status(400).json({ message: "Provide valid user fields to update." });
  }

  try {
    const user = await Contact.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      message: "User updated successfully",
      Updateduser: toUserResponse(user),
    });
  } catch {
    return res.status(500).json({ message: "Unable to update user." });
  }
});

router.delete("/:id", async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "User not found" });
  }

  try {
    const user = await Contact.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const users = await getUsersForAccount(req.user.userId);
    return res.json({
      message: "User deleted successfully",
      users: users.map(toUserResponse),
    });
  } catch {
    return res.status(500).json({ message: "Unable to delete user." });
  }
});

export default router;
