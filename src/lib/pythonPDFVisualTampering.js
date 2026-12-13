import { spawn } from "child_process";
import path from "path";

export function runPDFVisualTampering(pdfPath) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(
      process.cwd(),
      "ocr-service",
      "pdf_visual_tampering.py"
    );

    const pythonCommand =
      process.platform === "win32"
        ? path.join(
            process.cwd(),
            "ocr-service",
            "venv",
            "Scripts",
            "python.exe"
          )
        : path.join(
            process.cwd(),
            "ocr-service",
            "venv",
            "bin",
            "python"
          );

    const pythonProcess = spawn(
      pythonCommand,
      [pythonScript, pdfPath],
      {
        windowsHide: true,
      }
    );

    let stdout = "";
    let stderr = "";

    pythonProcess.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    pythonProcess.on("error", (error) => {
      reject(error);
    });

    pythonProcess.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            stderr ||
              `PDF visual analysis exited with code ${code}`
          )
        );

        return;
      }

      try {
        const result = JSON.parse(
          stdout.trim()
        );

        resolve(result);
      } catch (error) {
        reject(
          new Error(
            `Invalid PDF visual analysis response: ${stdout}`
          )
        );
      }
    });
  });
}