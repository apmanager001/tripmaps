const User = require("../model/user.js");
const { SAFE_USER_SELECT } = require("../helpers/userFields");
const MapModel = require("../model/tripMaps");
const POI = require("../model/poi");
const Photo = require("../model/photo");
const Flag = require("../model/flag");
const Contact = require("../model/contact");
const Newsletter = require("../model/newsletter");
const { sendAlertEmail } = require("../services/emailService");
const { deleteImage } = require("../services/s3Service");

// Get user statistics for admin dashboard
const getUserStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const verifiedUsers = await User.countDocuments({ emailVerified: true });
    const unverifiedUsers = await User.countDocuments({ emailVerified: false });

    // Get users by role
    const adminUsers = await User.countDocuments({ role: "admin" });
    const moderatorUsers = await User.countDocuments({ role: "moderator" });
    const memberUsers = await User.countDocuments({ role: "member" });

    // Get recent registrations (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentRegistrations = await User.countDocuments({
      createdDate: { $gte: thirtyDaysAgo },
    });

    res.json({
      success: true,
      data: {
        totalUsers,
        verifiedUsers,
        unverifiedUsers,
        adminUsers,
        moderatorUsers,
        memberUsers,
        recentRegistrations,
      },
    });
  } catch (error) {
    console.error("Error getting user stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get user statistics",
    });
  }
};

// Send a broadcast email.
// body: { subject, htmlContent, audience: "users" | "subscribers" | "both" }  (default "users")
const sendEmailToAllUsers = async (req, res) => {
  try {
    const { subject, htmlContent } = req.body;
    const audience = ["users", "subscribers", "both"].includes(req.body.audience) ? req.body.audience : "users";

    if (!subject || !htmlContent) {
      return res.status(400).json({ success: false, message: "Subject and content are required" });
    }

    // Build a de-duplicated recipient list (by lowercase email)
    const recipients = new globalThis.Map();
    if (audience !== "subscribers") {
      const users = await User.find({ emailVerified: true, emailPrivate: { $ne: true } }).select("email username").lean();
      for (const u of users) if (u.email) recipients.set(u.email.toLowerCase(), { email: u.email, name: u.username });
    }
    if (audience !== "users") {
      const subs = await Newsletter.find({}).select("email").lean();
      for (const s of subs) {
        const k = s.email?.toLowerCase();
        if (k && !recipients.has(k)) recipients.set(k, { email: s.email, name: null });
      }
    }

    const list = [...recipients.values()];
    if (list.length === 0) {
      return res.status(400).json({ success: false, message: "No recipients for this audience" });
    }

    // Send in small batches so we don't overwhelm the mail provider
    const BATCH = 5;
    let successful = 0;
    for (let i = 0; i < list.length; i += BATCH) {
      const results = await Promise.allSettled(
        list.slice(i, i + BATCH).map((r) =>
          sendAlertEmail(r.email, "admin_broadcast", `<p>Hello${r.name ? ` ${r.name}` : ""},</p>${htmlContent}`, null)
        )
      );
      successful += results.filter((x) => x.status === "fulfilled" && x.value?.success).length;
    }
    const failed = list.length - successful;
    console.log(`Admin broadcast (${audience}) sent to ${successful}/${list.length}. Failed: ${failed}`);

    res.json({
      success: true,
      message: `Email sent to ${successful} recipients`,
      data: { audience, totalRecipients: list.length, totalUsers: list.length, successful, failed, subject },
    });
  } catch (error) {
    console.error("Error sending broadcast email:", error);
    res.status(500).json({ success: false, message: "Failed to send email" });
  }
};

// How many people each broadcast audience would reach (for the composer)
const getAudienceCounts = async (req, res) => {
  try {
    const [users, subs] = await Promise.all([
      User.find({ emailVerified: true, emailPrivate: { $ne: true } }).select("email").lean(),
      Newsletter.find({}).select("email").lean(),
    ]);
    const u = new Set(users.map((x) => x.email?.toLowerCase()).filter(Boolean));
    const s = new Set(subs.map((x) => x.email?.toLowerCase()).filter(Boolean));
    const both = new Set([...u, ...s]);
    res.json({ success: true, data: { users: u.size, subscribers: s.size, both: both.size } });
  } catch (error) {
    console.error("Error counting audiences:", error);
    res.status(500).json({ success: false, message: "Failed to count recipients" });
  }
};

// One call with the headline numbers for the admin overview
const getAdminOverview = async (req, res) => {
  try {
    const since = new Date(Date.now() - 30 * 86400000);
    const [
      totalUsers, newUsers, verifiedUsers, admins,
      maps, publicMaps, places, photos, newPhotos,
      pendingReports, newMessages, subscribers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdDate: { $gte: since } }), // users have createdDate, not createdAt
      User.countDocuments({ emailVerified: true }),
      User.countDocuments({ role: "admin" }),
      MapModel.countDocuments(),
      MapModel.countDocuments({ isPrivate: false }),
      POI.countDocuments(),
      Photo.countDocuments(),
      Photo.countDocuments({ created_at: { $gte: since } }),
      Flag.countDocuments({ status: "pending" }),
      Contact.countDocuments({ status: "new" }),
      Newsletter.countDocuments(),
    ]);
    res.json({
      success: true,
      data: {
        users: { total: totalUsers, new30d: newUsers, verified: verifiedUsers, admins },
        content: { maps, publicMaps, places, photos, newPhotos30d: newPhotos },
        queue: { pendingReports, newMessages },
        subscribers,
      },
    });
  } catch (error) {
    console.error("Error building admin overview:", error);
    res.status(500).json({ success: false, message: "Failed to load overview" });
  }
};

// Remove a reported photo (storage + database) and resolve every report about it.
// DELETE /admin/photos/:photoId   body: { notes? }
const removeReportedPhoto = async (req, res) => {
  try {
    const { photoId } = req.params;
    const photo = await Photo.findById(photoId);
    if (!photo) {
      // Already gone: still close any open reports pointing at it
      await Flag.updateMany(
        { photoId, status: { $in: ["pending", "reviewed"] } },
        { status: "resolved", adminNotes: "Photo no longer exists", reviewedBy: req.user._id, reviewedAt: new Date() }
      );
      return res.status(404).json({ success: false, message: "Photo not found (reports closed)" });
    }

    await Promise.all(
      [photo.s3Key, photo.thumbnailKey, photo.mediumKey]
        .filter(Boolean)
        .map((k) => deleteImage(k).catch((e) => console.error("Failed to delete object", k, e.message)))
    );

    const wasPrimary = photo.isPrimary;
    const poiId = photo.poi_id;
    await Photo.deleteOne({ _id: photo._id });

    // Keep the place's cover photo valid
    if (wasPrimary) {
      const next = await Photo.findOne({ poi_id: poiId }).sort({ created_at: 1 });
      if (next) {
        next.isPrimary = true;
        await next.save();
      }
    }

    const notes = typeof req.body?.notes === "string" && req.body.notes.trim() ? req.body.notes.trim().slice(0, 500) : "Photo removed by admin";
    const { modifiedCount } = await Flag.updateMany(
      { photoId },
      { status: "resolved", adminNotes: notes, reviewedBy: req.user._id, reviewedAt: new Date() }
    );

    res.json({ success: true, message: "Photo removed", data: { reportsResolved: modifiedCount } });
  } catch (error) {
    console.error("Error removing reported photo:", error);
    res.status(500).json({ success: false, message: "Failed to remove photo" });
  }
};

// Get all users (paginated) for admin management
const getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const search = req.query.search || "";
    const role = req.query.role || "";
    const verified = req.query.verified;

    const skip = (page - 1) * limit;

    // Build query
    let query = {};

    if (search) {
      query.$or = [
        { username: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    if (role) {
      query.role = role;
    }

    if (verified !== undefined) {
      query.emailVerified = verified === "true";
    }

    // Get users with pagination
    const users = await User.find(query)
      .select(SAFE_USER_SELECT)
      .sort({ createdDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count
    const totalUsers = await User.countDocuments(query);
    const totalPages = Math.ceil(totalUsers / limit);

    res.json({
      success: true,
      data: users,
      pagination: {
        currentPage: page,
        totalPages,
        totalUsers,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Error getting all users:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get users",
    });
  }
};

// Update user role
const updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!["member", "moderator", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role. Must be member, moderator, or admin",
      });
    }

    // Safety: admins can't change their own role, and the last admin can't be demoted
    if (req.user._id.toString() === userId && role !== "admin") {
      return res.status(400).json({ success: false, message: "You can't remove your own admin role" });
    }
    if (role !== "admin") {
      const target = await User.findById(userId).select("role");
      if (target?.role === "admin" && (await User.countDocuments({ role: "admin" })) <= 1) {
        return res.status(400).json({ success: false, message: "There must be at least one admin" });
      }
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { role },
      { new: true, runValidators: true }
    ).select(SAFE_USER_SELECT);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: `User role updated to ${role}`,
      data: user,
    });
  } catch (error) {
    console.error("Error updating user role:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update user role",
    });
  }
};

module.exports = {
  getUserStats,
  sendEmailToAllUsers,
  getAudienceCounts,
  getAdminOverview,
  removeReportedPhoto,
  getAllUsers,
  updateUserRole,
};
