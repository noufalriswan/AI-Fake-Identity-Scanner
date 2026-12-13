import sys
import json
import os

import pytesseract
from PIL import Image


# ============================================================
# TESSERACT CONFIGURATION
# ============================================================

TESSERACT_PATH = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

if os.path.exists(TESSERACT_PATH):
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_PATH


# ============================================================
# IMAGE OCR
# ============================================================

def run_ocr(image_path):

    try:

        print(
            "Opening image:",
            image_path,
            file=sys.stderr
        )

        image = Image.open(image_path)

        image = image.convert("RGB")


        # ----------------------------------------------------
        # OCR
        # ----------------------------------------------------

        text = pytesseract.image_to_string(
            image,
            lang="eng",
            config="--psm 6"
        )


        # ----------------------------------------------------
        # OCR CONFIDENCE
        # ----------------------------------------------------

        data = pytesseract.image_to_data(
            image,
            lang="eng",
            config="--psm 6",
            output_type=pytesseract.Output.DICT
        )


        confidence_values = []


        for confidence in data["conf"]:

            try:

                value = float(confidence)

                if value >= 0:
                    confidence_values.append(value)

            except (
                ValueError,
                TypeError
            ):

                pass


        if confidence_values:

            average_confidence = (
                sum(confidence_values)
                / len(confidence_values)
            )

        else:

            average_confidence = 0


        cleaned_text = (
            text
            .replace("\x0c", "")
            .strip()
        )


        return {
            "success": True,
            "text": cleaned_text,
            "confidence": round(
                average_confidence,
                2
            )
        }


    except Exception as error:

        return {
            "success": False,
            "text": "",
            "confidence": 0,
            "error": str(error)
        }


# ============================================================
# MAIN
# ============================================================

def main():

    if len(sys.argv) < 2:

        print(
            json.dumps({
                "success": False,
                "error": "Image path is required"
            })
        )

        sys.exit(1)


    image_path = sys.argv[1]

    result = run_ocr(image_path)


    print(
        json.dumps(
            result,
            ensure_ascii=False
        )
    )


if __name__ == "__main__":
    main()