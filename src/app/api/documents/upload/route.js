import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

import connectDB from "@/lib/mongodb";
import { getAuthenticatedUser } from "@/lib/auth";
import Document from "@/models/Document";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
];

const EXTENSIONS = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

export async function POST(request) {
  let document = null;
  let savedFilePath = null;

  try {
    // --------------------------------
    // 1. Authenticate user
    // --------------------------------
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json(
        {
          success: false,
          message: "Unauthorized. Please login first.",
        },
        { status: 401 }
      );
    }

    // --------------------------------
    // 2. Connect MongoDB
    // --------------------------------
    await connectDB();

    // --------------------------------
    // 3. Check request type
    // --------------------------------
    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("multipart/form-data")) {
      return Response.json(
        {
          success: false,
          message: "Request must use multipart/form-data",
        },
        { status: 400 }
      );
    }

    // --------------------------------
    // 4. Read form data
    // --------------------------------
    const formData = await request.formData();

    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return Response.json(
        {
          success: false,
          message: "Please upload a file",
        },
        { status: 400 }
      );
    }

    // --------------------------------
    // 5. Validate file size
    // --------------------------------
    if (file.size === 0) {
      return Response.json(
        {
          success: false,
          message: "The uploaded file is empty",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json(
        {
          success: false,
          message: "File size must not exceed 10 MB",
        },
        { status: 400 }
      );
    }

    // --------------------------------
    // 6. Validate file type
    // --------------------------------
    if (!ALLOWED_TYPES.includes(file.type)) {
      return Response.json(
        {
          success: false,
          message:
            "Unsupported file format. Please upload PDF, DOC, DOCX, JPG or PNG.",
        },
        { status: 400 }
      );
    }

    // --------------------------------
    // 7. Check upload limit
    // --------------------------------
    const uploadLimit = user.subscription?.uploadLimit ?? 5;
    const uploadsUsed = user.subscription?.uploadsUsed ?? 0;

    if (uploadsUsed >= uploadLimit) {
      return Response.json(
        {
          success: false,
          message:
            "Upload limit reached. Please upgrade your subscription.",
          uploadLimit,
          uploadsUsed,
        },
        { status: 403 }
      );
    }

    // --------------------------------
    // 8. Create storage directory
    // --------------------------------
    const uploadDirectory = path.join(
      process.cwd(),
      "storage",
      "uploads"
    );

    await fs.mkdir(uploadDirectory, {
      recursive: true,
    });

    // --------------------------------
    // 9. Create safe unique filename
    // --------------------------------
    const extension = EXTENSIONS[file.type] || "";

    const uniqueFileName =
      `${crypto.randomUUID()}${extension}`;

    savedFilePath = path.join(
      uploadDirectory,
      uniqueFileName
    );

    // --------------------------------
    // 10. Convert file to Buffer
    // --------------------------------
    const arrayBuffer = await file.arrayBuffer();

    const buffer = Buffer.from(arrayBuffer);

    // --------------------------------
    // 11. Save actual file
    // --------------------------------
    await fs.writeFile(savedFilePath, buffer);

    console.log(
      "FILE SAVED:",
      savedFilePath
    );

    // --------------------------------
    // 12. Save metadata in MongoDB
    // --------------------------------
    document = await Document.create({
      userId: user._id,

      fileName: file.name,

      fileType: file.type,

      fileSize: file.size,

      fileUrl: `storage/uploads/${uniqueFileName}`,

      status: "uploaded",
    });

    // --------------------------------
    // 13. Increase upload count
    // --------------------------------
    user.subscription.uploadsUsed =
      uploadsUsed + 1;

    await user.save();

    // --------------------------------
    // 14. Return response
    // --------------------------------
    return Response.json(
      {
        success: true,

        message:
          "Document uploaded successfully",

        document: {
          id: document._id.toString(),
          fileName: document.fileName,
          fileType: document.fileType,
          fileSize: document.fileSize,
          status: document.status,
          createdAt: document.createdAt,
        },

        usage: {
          uploadLimit,
          uploadsUsed:
            user.subscription.uploadsUsed,

          remainingUploads:
            uploadLimit -
            user.subscription.uploadsUsed,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Document upload error:",
      error
    );

    // --------------------------------
    // Delete file if MongoDB failed
    // --------------------------------
    if (savedFilePath) {
      try {
        await fs.unlink(savedFilePath);
      } catch (deleteError) {
        console.error(
          "Could not delete uploaded file:",
          deleteError
        );
      }
    }

    // --------------------------------
    // Delete document if necessary
    // --------------------------------
    if (document?._id) {
      try {
        await Document.findByIdAndDelete(
          document._id
        );
      } catch (deleteError) {
        console.error(
          "Could not delete document:",
          deleteError
        );
      }
    }

    return Response.json(
      {
        success: false,
        message:
          "Something went wrong while uploading the document",
      },
      { status: 500 }
    );
  }
}