const Newsletter = require("../model/newsletter");

// POST /newsletter
exports.subscribe = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return res.status(400).json({ error: "Valid email is required" });
    }
    // Check for duplicate
    const exists = await Newsletter.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(409).json({ error: "Email already subscribed" });
    }
    await Newsletter.create({ email });
    res.status(201).json({ message: "Subscribed successfully" });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
};


// GET /newsletter
exports.getAllNewsletter = async (req, res) => {
  try {
    const newsletters = await Newsletter.find({}).sort({ createdAt: -1 });
    res.status(200).json(newsletters);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
};


// DELETE /newsletter/:id (admin)
exports.deleteSubscriber = async (req, res) => {
  try {
    const removed = await Newsletter.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ success: false, message: "Subscriber not found" });
    res.json({ success: true, message: "Subscriber removed" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};
