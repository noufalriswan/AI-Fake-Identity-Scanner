import sys
import json
import pytesseract
from PIL import Image


def run_ocr(image_path):
    try:
        image = Image.open(image_path)

        # Convert to RGB for consistent OCR processing
        image = image.convert("RGB")

        text = pytesseract.image_to_string(
            image,
            config="--psm 6"
        )

        # OCR confidence
        data = pytesseract.image_to_data(
            image,
            config="--psm 6",
            output_type=pytesseract.Output.DICT
        )

        confidence_values = []

        for confidence in data["conf"]:
            try:
                value = float(confidence)

                if value >= 0:
                    confidence_values.append(value)

            except (ValueError, TypeError):
                pass

        if confidence_values:
            average_confidence = (
                sum(confidence_values)
                / len(confidence_values)
            )
        else:
            average_confidence = 0

        return {
            "success": True,
            "text": text.strip(),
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


def main():
    if len(sys.argv) < 2:
        print(json.dumps({
            "success": False,
            "error": "Image path is required"
        }))
        sys.exit(1)

    image_path = sys.argv[1]

    result = run_ocr(image_path)

    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()