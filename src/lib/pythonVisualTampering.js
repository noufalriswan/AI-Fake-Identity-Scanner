import { spawn } from "child_process";
import path from "path";

export function runVisualTampering(imagePath) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(
      process.cwd(),
      "ocr-service",
      "visual_tampering.py"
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
      [pythonScript, imagePath],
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
              `Python visual tampering process exited with code ${code}`
          )
        );

        return;
      }

      try {
        const result = JSON.parse(stdout.trim());

        resolve(result);
      } catch (error) {
        reject(
          new Error(
            `Invalid visual tampering response: ${stdout}`
          )
        );
      }
    });
  });
}