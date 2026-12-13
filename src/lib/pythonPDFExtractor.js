import {
  spawn,
} from "child_process";

import path from "path";


export function runPythonPDFExtractor(
  pdfPath
) {

  return new Promise(
    (resolve, reject) => {

      // ========================================================
      // PYTHON SCRIPT
      // ========================================================

      const pythonScript =
        path.join(
          process.cwd(),
          "ocr-service",
          "pdf",
          "_extractor.py"
        );


      // ========================================================
      // PYTHON EXECUTABLE
      // ========================================================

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


      console.log(
        "Python PDF extractor:"
      );

      console.log(
        pythonCommand
      );


      // ========================================================
      // START PYTHON
      // ========================================================

      const pythonProcess =
        spawn(
          pythonCommand,

          [
            pythonScript,
            pdfPath,
          ],

          {
            windowsHide: true,

            env: {
              ...process.env,

              PYTHONIOENCODING:
                "utf-8",

              PYTHONUTF8:
                "1",
            },
          }
        );


      let stdout = "";

      let stderr = "";


      // ========================================================
      // STDOUT
      // ========================================================

      pythonProcess.stdout.on(
        "data",
        (data) => {

          stdout +=
            data.toString("utf8");
        }
      );


      // ========================================================
      // STDERR
      // ========================================================

      pythonProcess.stderr.on(
        "data",
        (data) => {

          stderr +=
            data.toString("utf8");
        }
      );


      // ========================================================
      // PROCESS ERROR
      // ========================================================

      pythonProcess.on(
        "error",
        (error) => {

          reject(error);
        }
      );


      // ========================================================
      // PROCESS CLOSED
      // ========================================================

      pythonProcess.on(
        "close",
        (code) => {

          console.log(
            "Python PDF extractor exit code:",
            code
          );


          if (code !== 0) {

            reject(
              new Error(
                stderr ||
                `Python PDF extractor exited with code ${code}`
              )
            );

            return;
          }


          // ====================================================
          // EMPTY OUTPUT
          // ====================================================

          if (
            !stdout.trim()
          ) {

            reject(
              new Error(
                "Python PDF extractor returned empty output."
              )
            );

            return;
          }


          // ====================================================
          // PARSE JSON
          // ====================================================

          try {

            const result =
              JSON.parse(
                stdout.trim()
              );


            resolve(
              result
            );

          } catch (error) {

            console.error(
              "Python PDF extractor returned invalid JSON:"
            );

            console.error(
              stdout
            );


            reject(
              new Error(
                `Invalid PDF extractor response: ${error.message}`
              )
            );
          }
        }
      );
    }
  );
}