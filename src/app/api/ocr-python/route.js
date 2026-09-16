import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

import { runPythonOCR } from "@/lib/pythonOCR";

export const runtime = "nodejs";

export async function POST(request) {
  let temporaryFile = null;

  try {
    const formData =
      await request.formData();

    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Please upload an image.",
        },
        { status: 400 }
      );
    }

    if (
      file.type !== "image/jpeg" &&
      file.type !== "image/png"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Only JPG and PNG images are supported.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(
      await file.arrayBuffer()
    );

    const tempDirectory = path.join(
      process.cwd(),
      "storage",
      "ocr-temp"
    );

    await fs.mkdir(tempDirectory, {
      recursive: true,
    });

    const extension =
      file.type === "image/png"
        ? ".png"
        : ".jpg";

    const fileName =
      `${crypto.randomUUID()}${extension}`;

    temporaryFile = path.join(
      tempDirectory,
      fileName
    );

    await fs.writeFile(
      temporaryFile,
      buffer
    );

    console.log(
      "Sending image to Python OCR:",
      temporaryFile
    );

    const result =
      await runPythonOCR(
        temporaryFile
      );

    await fs.unlink(
      temporaryFile
    );

    temporaryFile = null;

    return NextResponse.json(
      {
        success: true,
        filename: file.name,
        text: result.text,
        confidence: result.confidence,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Python OCR API error:",
      error
    );

    if (temporaryFile) {
      try {
        await fs.unlink(
          temporaryFile
        );
      } catch {}
    }

    return NextResponse.json(
      {
        success: false,
        message: "Python OCR failed.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}