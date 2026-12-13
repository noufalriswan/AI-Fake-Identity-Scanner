import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

import { getDb, mapDocument } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const EXTENSIONS = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

function fail(message, status, extra = {}) {
  return Response.json({ success: false, message, ...extra }, { status });
}

export async function POST(request) {
  let document = null;
  let savedFilePath = null;
  let sql = null;

  try {
    // 1. Authenticate user
    const user = await getAuthenticatedUser();

    if (!user) {
      return fail("Unauthorized. Please login first.", 401);
    }

    sql = await getDb();

    // 2. Read form data
    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("multipart/form-data")) {
      return fail("Request must use multipart/form-data", 400);
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return fail("Please upload a file", 400);
    }

    // 3. Validate size and type
    if (file.size === 0) {
      return fail("The uploaded file is empty", 400);
    }

    if (file.size > MAX_FILE_SIZE) {
      return fail("File size must not exceed 10 MB", 400);
    }

    if (!EXTENSIONS[file.type]) {
      return fail("Unsupported file format. Please upload PDF, DOC, DOCX, JPG or PNG.", 400);
    }

    // 4. Check upload limit
    const uploadLimit = user.subscription?.uploadLimit ?? 5;
    const uploadsUsed = user.subscription?.uploadsUsed ?? 0;

    if (uploadsUsed >= uploadLimit) {
      return fail("Upload limit reached. Please upgrade your subscription.", 403, {
        uploadLimit,
        uploadsUsed,
      });
    }

    // 5. Save file to storage/uploads
    const uploadDirectory = path.join(process.cwd(), "storage", "uploads");
    await fs.mkdir(uploadDirectory, { recursive: true });

    const uniqueFileName = `${crypto.randomUUID()}${EXTENSIONS[file.type]}`;
    savedFilePath = path.join(uploadDirectory, uniqueFileName);

    await fs.writeFile(savedFilePath, Buffer.from(await file.arrayBuffer()));

    console.log("FILE SAVED:", savedFilePath);

    // 6. Save metadata
    const [row] = await sql`
      INSERT INTO documents (user_id, file_name, file_type, file_size, file_url, status)
      VALUES (${user.id}, ${file.name}, ${file.type}, ${file.size},
              ${`storage/uploads/${uniqueFileName}`}, 'uploaded')
      RETURNING *
    `;

    document = mapDocument(row);

    // 7. Increase upload count
    const [usage] = await sql`
      UPDATE users
      SET uploads_used = uploads_used + 1, updated_at = now()
      WHERE id = ${user.id}
      RETURNING uploads_used
    `;

    const newUploadsUsed = usage.uploads_used;

    return Response.json(
      {
        success: true,
        message: "Document uploaded successfully",
        document: {
          id: document.id,
          fileName: document.fileName,
          fileType: document.fileType,
          fileSize: document.fileSize,
          status: document.status,
          createdAt: document.createdAt,
        },
        usage: {
          uploadLimit,
          uploadsUsed: newUploadsUsed,
          remainingUploads: uploadLimit - newUploadsUsed,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Document upload error:", error);

    // Clean up the saved file and row if something failed
    if (savedFilePath) {
      await fs.unlink(savedFilePath).catch((e) =>
        console.error("Could not delete uploaded file:", e)
      );
    }

    if (document?.id && sql) {
      await sql`DELETE FROM documents WHERE id = ${document.id}`.catch((e) =>
        console.error("Could not delete document:", e)
      );
    }

    return fail("Something went wrong while uploading the document", 500);
  }
}
