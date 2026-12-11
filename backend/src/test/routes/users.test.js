import express from "express";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, test } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";
import requireAuth from "../../middlewares/auth.js";
import Contact from "../../models/Contact.js";
import usersRouter from "../../routes/users.js";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const userId = new mongoose.Types.ObjectId();
const otherUserId = new mongoose.Types.ObjectId();
const token = jwt.sign({ userId: userId.toString(), role: "member" }, process.env.JWT_SECRET);
const otherToken = jwt.sign(
  { userId: otherUserId.toString(), role: "member" },
  process.env.JWT_SECRET
);
const app = express();
app.use(express.json());
app.use("/api/users", requireAuth, usersRouter);

let server;
let usersUrl;

describe("users routes", () => {
  beforeAll(async () => {
    await mongoose.connect("mongodb://127.0.0.1:27017/PulseWorksAI");
    await Contact.deleteMany({ userId: { $in: [userId, otherUserId] } });

    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    usersUrl = `http://127.0.0.1:${server.address().port}/api/users`;
  });

  afterAll(async () => {
    await Contact.deleteMany({ userId: { $in: [userId, otherUserId] } });
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await mongoose.disconnect();
  });

  test("requires authentication", async () => {
    const response = await request(usersUrl).get("/");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Login required" });
  });

  test("keeps contact CRUD isolated to the signed-in account", async () => {
    const created = await request(usersUrl)
      .post("/")
      .set("Authorization", `Bearer ${token}`)
      .send({
        username: "Test User",
        email: "test@example.com",
        phonenumber: "5551234567",
      });

    expect(created.status).toBe(201);
    expect(created.body).toHaveLength(1);
    const contactId = created.body[0].id;

    const otherAccountList = await request(usersUrl)
      .get("/")
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherAccountList.body).toEqual([]);

    const otherAccountRead = await request(usersUrl)
      .get(`/${contactId}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherAccountRead.status).toBe(404);

    const otherAccountUpdate = await request(usersUrl)
      .put(`/${contactId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ username: "Changed" });
    expect(otherAccountUpdate.status).toBe(404);

    const otherAccountDelete = await request(usersUrl)
      .delete(`/${contactId}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherAccountDelete.status).toBe(404);

    const ownerList = await request(usersUrl)
      .get("/")
      .set("Authorization", `Bearer ${token}`);
    expect(ownerList.body).toEqual([
      expect.objectContaining({ id: contactId, email: "test@example.com" }),
    ]);

    const ownerUpdate = await request(usersUrl)
      .put(`/${contactId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ username: "Updated Test User" });
    expect(ownerUpdate.status).toBe(200);
    expect(ownerUpdate.body.Updateduser.username).toBe("Updated Test User");

    const ownerDelete = await request(usersUrl)
      .delete(`/${contactId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(ownerDelete.status).toBe(200);
    expect(ownerDelete.body.users).toEqual([]);
  });

  test("validates contact fields", async () => {
    const response = await request(usersUrl)
      .post("/")
      .set("Authorization", `Bearer ${token}`)
      .send({ username: "Missing fields" });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/valid email/i);
  });
});
