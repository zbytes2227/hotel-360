import connectDb from "@/middleware/mongoose";
import Product from "@/model/Product";
import { isValidObjectId } from "mongoose";

export default async function handler(req, res) {
    await connectDb();

    // === GET: Fetch products with search, type, pagination ===
    if (req.method === "GET") {
        try {
            const {
                search = "",
                type = "all",
                page = 1,
                limit = 8,
                sort = "createdAt-desc", // default sort by creation date descending
            } = req.query;

            const query = {};
            if (type !== "all") query.type = type;
            if (search) {
                query.name = { $regex: search, $options: "i" };
            }

            // Parsing sort parameter: expected format "field-direction" e.g. "price-asc"
            let sortObj = { createdAt: -1 }; // default sort
            if (sort) {
                const [field, direction] = sort.split("-");
                const sortDirection = direction === "asc" ? 1 : -1;

                // Validate allowed fields for sorting, fallback to createdAt if invalid
                const allowedSortFields = ["price", "name", "stock", "createdAt"];
                if (allowedSortFields.includes(field)) {
                    sortObj = { [field]: sortDirection };
                }
            }

            const skip = (Number(page) - 1) * Number(limit);

            const [products, total] = await Promise.all([
                Product.find(query).skip(skip).limit(Number(limit)).sort(sortObj),
                Product.countDocuments(query),
            ]);

            return res.status(200).json({
                success: true,
                products,       // changed "data" to "products" for consistency with your fetchProducts code
                total,
                page: Number(page),
                totalPages: Math.ceil(total / Number(limit)),
            });
        } catch (error) {
            console.error("GET /api/products error:", error);
            return res.status(500).json({ success: false, msg: "Server error" });
        }
    }


    // === POST: Create new product/service ===
    if (req.method === "POST") {
        try {
            const {
                name,
                productId,
                type,
                mrp,
                purchaseValue = 0,       // ← NEW: Added
                discountPercent = 0,
                stock = 0,
                unit = "pcs",
                expiryDate,
                description = "",
                createdBy,
                category,                // ← NEW: Added
            } = req.body;

            // === Validations (added purchaseValue and category) ===
            if (!name || typeof name !== "string" || name.trim().length < 2)
                return res.status(400).json({ success: false, msg: "Product name must be at least 2 characters." });

            if (!productId || typeof productId !== "string")
                return res.status(400).json({ success: false, msg: "Product ID is required." });

            if (!["product", "service"].includes(type))
                return res.status(400).json({ success: false, msg: "Invalid product type." });

            if (typeof mrp !== "number" || mrp <= 0)
                return res.status(400).json({ success: false, msg: "MRP must be a number greater than 0." });

            if (typeof purchaseValue !== "number" || purchaseValue < 0)    // ← NEW validation
                return res.status(400).json({ success: false, msg: "Purchase value must be a non-negative number." });

            // if (!category || typeof category !== "string" || !category.trim())    // ← NEW validation
            //     return res.status(400).json({ success: false, msg: "Category is required and must be a non-empty string." });

            if (typeof discountPercent !== "number" || discountPercent < 0 || discountPercent > 100)
                return res.status(400).json({ success: false, msg: "Discount % must be between 0 and 100." });

            if (type === "product") {
                if (typeof stock !== "number" || stock < 0)
                    return res.status(400).json({ success: false, msg: "Stock must be a non-negative number." });
            }

            if (expiryDate && isNaN(new Date(expiryDate)))
                return res.status(400).json({ success: false, msg: "Invalid expiry date format." });

            // === Create new product (with purchaseValue and category) ===
            const newProduct = new Product({
                name: name.trim(),
                productId: productId.trim().toUpperCase(),
                type,
                mrp,
                purchaseValue,       // ← NEW: Added
                discountPercent,
                stock: type === "product" ? stock : 0,
                unit,
                expiryDate: expiryDate ? new Date(expiryDate) : null,
                description: description.trim(),
                createdBy,
                category: category.trim(),    // ← NEW: Added
            });

            await newProduct.save();

            return res.status(201).json({ success: true, msg: "Product created successfully", data: newProduct });
        } catch (error) {
            console.error("POST /api/products error:", error);
            return res.status(500).json({ success: false, msg: "Server error" });
        }
    }

    // === PUT: Update existing product ===
    if (req.method === "PUT") {
        try {
            const {
                id,
                name,
                productId,
                type,
                mrp,
                purchaseValue = 0,   // ← NEW: Added
                discountPercent = 0,
                stock = 0,
                unit = "pcs",
                expiryDate,
                description = "",
                category,            // ← NEW: Added
            } = req.body;

            if (!isValidObjectId(id))
                return res.status(400).json({ success: false, msg: "Invalid product ID" });

            const product = await Product.findById(id);
            if (!product)
                return res.status(404).json({ success: false, msg: "Product not found" });

            // === Same validations as POST (added purchaseValue and category) ===
            if (!name || typeof name !== "string" || name.trim().length < 2)
                return res.status(400).json({ success: false, msg: "Product name must be at least 2 characters." });

            if (!productId || typeof productId !== "string")
                return res.status(400).json({ success: false, msg: "Product ID is required." });

            if (!["product", "service"].includes(type))
                return res.status(400).json({ success: false, msg: "Invalid product type." });

            if (typeof mrp !== "number" || mrp <= 0)
                return res.status(400).json({ success: false, msg: "MRP must be a number greater than 0." });

            if (typeof purchaseValue !== "number" || purchaseValue < 0)    // ← NEW validation
                return res.status(400).json({ success: false, msg: "Purchase value must be a non-negative number." });

            if (!category || typeof category !== "string" || !category.trim())    // ← NEW validation
                return res.status(400).json({ success: false, msg: "Category is required and must be a non-empty string." });

            if (typeof discountPercent !== "number" || discountPercent < 0 || discountPercent > 100)
                return res.status(400).json({ success: false, msg: "Discount % must be between 0 and 100." });

            if (type === "product") {
                if (typeof stock !== "number" || stock < 0)
                    return res.status(400).json({ success: false, msg: "Stock must be a non-negative number." });
            }

            if (expiryDate && isNaN(new Date(expiryDate)))
                return res.status(400).json({ success: false, msg: "Invalid expiry date format." });

            // === Update fields (added purchaseValue and category) ===
            product.name = name.trim();
            product.productId = productId.trim().toUpperCase();
            product.type = type;
            product.mrp = mrp;
            product.purchaseValue = purchaseValue;      // ← NEW: Added
            product.discountPercent = discountPercent;
            product.stock = type === "product" ? stock : 0;
            product.unit = unit;
            product.expiryDate = expiryDate ? new Date(expiryDate) : null;
            product.description = description.trim();
            product.category = category.trim();         // ← NEW: Added

            await product.save();

            return res.status(200).json({ success: true, msg: "Product updated successfully", data: product });
        } catch (error) {
            console.error("PUT /api/products error:", error);
            return res.status(500).json({ success: false, msg: "Server error" });
        }
    }

    return res.status(405).json({ success: false, msg: "Method not allowed" });
}

