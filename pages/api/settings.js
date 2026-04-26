import connectDb from "@/middleware/mongoose";
import Settings from "@/model/Setting";

const handler = async (req, res) => {
  await connectDb();

    if (req.method === "GET") {
    try {
      // Fetch the full settings document (singleton)
      const settings = await Settings.findOne();
      if (!settings) {
        return res.status(404).json({
          success: false,
          msg: "No settings found.",
        });
      }

      // If ?fields=productCategories, return only the categories array
      if (req.query.fields === "productCategories") {
        return res.status(200).json({
          success: true,
          categories: settings.productCategories || [],
        });
      }

      // Otherwise, return the full settings object
      return res.status(200).json({
        success: true,
        data: settings,
      });
    } catch (err) {
      console.error("GET /api/settings error:", err);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  // --- CREATE/UPDATE SETTINGS ---
  if (req.method === "POST" || req.method === "PUT") {
    try {
      const {
        businessName,
        businessAddress,
        invoiceMeta,
        printOptions,
        productCategories   // ← Add this line
      } = req.body;

      // Skip validation of productCategories (can be empty)
      if (!businessName || !businessAddress || !invoiceMeta?.title /*etc.*/) {
        return res.status(400).json({ success: false, msg: "Required fields missing." });
      }

      const updated = await Settings.findOneAndUpdate(
        {},
        {
          businessName,
          businessAddress,
          invoiceMeta,
          printOptions,
          productCategories,    // ← Save the new field
        },
        { new: true, upsert: true }
      );

      return res.status(200).json({ success: true, data: updated });
    } catch (err) {
      console.error("POST/PUT /api/settings error:", err);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  // --- NOT ALLOWED ---
  return res.status(405).json({ success: false, msg: "Method not allowed" });
};

export default connectDb(handler);
