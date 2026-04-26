import StaffUser from "@/model/StaffUser"; // <-- Make sure this model is defined properly
import connectDb from "@/middleware/mongoose";
import bcrypt from "bcrypt";

const handler = async (req, res) => {
  console.log("id");
  if (req.method === "PUT") {
    try {
      const { id, name, designation, phone, password, features, isActive, isBanned } = req.body;
      console.log(id);
      // Basic presence check
      if (!id || !name || !designation || !phone) {
        return res.status(400).json({ success: false, msg: "Missing required fields" });
      }

      // Basic sanitization
      const unsafeChars = /[$<>;"'`]/;
      const inputs = [name, designation, phone];
      for (const val of inputs) {
        if (typeof val !== "string" || unsafeChars.test(val.trim())) {
          return res.status(400).json({ success: false, msg: "Invalid characters in input" });
        }
      }

      // Build update fields
      const updateFields = {
        name: name.trim(),
        designation: designation.trim(),
        phone: phone.trim(),
        features: Array.isArray(features) ? features : [],
        isActive: !!isActive,
        isBanned: !!isBanned,
      };

      // Hash new password if provided
      if (password && typeof password === "string" && password.length >= 6) {
        const salt = await bcrypt.genSalt(10);
        updateFields.password = await bcrypt.hash(password, salt);
      }

      // Perform update
      const updatedUser = await StaffUser.findByIdAndUpdate(id, updateFields, { new: true, runValidators: true });

      if (!updatedUser) {
        return res.status(404).json({ success: false, msg: "User not found" });
      }

      return res.status(200).json({ success: true, msg: "User updated successfully", user: updatedUser });

    } catch (error) {
      console.error("PUT /api/staffusers error:", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }
  if (req.method === "POST") {
    try {
      const { name, designation, phone, password, features, isActive, isBanned } = req.body;

      // Simple validation
      if (!name || !designation || !phone || !password) {
        return res.status(400).json({ success: false, msg: "Missing required fields" });
      }

      // Check for dangerous input (basic sanitization)
      const unsafeChars = /[$<>;"'`]/;
      if ([name, designation, phone].some(val => unsafeChars.test(val))) {
        return res.status(400).json({ success: false, msg: "Invalid characters in input" });
      }

      // Hash the password securely
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const newUser = new StaffUser({
        name,
        designation,
        phone,
        password: hashedPassword,
        features: Array.isArray(features) ? features : [],
        isActive: !!isActive,
        isBanned: !!isBanned,
      });

      await newUser.save();

      return res.status(201).json({
        success: true,
        msg: "Staff user created successfully",
      });
    } catch (error) {
      console.error("POST /api/staffusers error:", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }
  if (req.method === "GET") {
    try {
      const { search = "", type = "all", page = 1, limit = 10 } = req.query;

      const searchRegex = new RegExp(search, "i");
      const query = {
        $or: [
          { name: searchRegex },
          { designation: searchRegex },
          { phone: searchRegex },
        ],
      };

      // Apply filter
      if (type === "active") query.isActive = true;
      else if (type === "banned") query.isBanned = true;

      const pageNum = parseInt(page);
      const limitNum = parseInt(limit);

      const users = await StaffUser.find(query, "-password")
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .sort({ createdAt: -1 });

      const totalUsers = await StaffUser.countDocuments(query);
      const totalPages = Math.ceil(totalUsers / limitNum);

      return res.status(200).json({
        success: true,
        users,
        pagination: {
          totalUsers,
          totalPages,
          currentPage: pageNum,
          pageSize: limitNum,
        },
      });
    } catch (error) {
      console.error("GET /api/staffusers error:", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "DELETE") {
    try {
      const { id } = req.query;

      const deletedUser = await StaffUser.findByIdAndDelete(id);

      if (!deletedUser) {
        return res.status(404).json({ success: false, msg: "User not found" });
      }

      return res.status(200).json({ success: true, msg: "User deleted successfully" });
    } catch (err) {
      console.error("DELETE /api/users/:id error:", err);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  return res.status(405).json({ success: false, msg: "Method not allowed" });
};

export default connectDb(handler);
