import sys
import pytesseract
from PIL import Image


def main():
    if len(sys.argv) < 2:
        print("Usage: python test_ocr.py <image-path>")
        sys.exit(1)

    image_path = sys.argv[1]

    print("Reading image:")
    print(image_path)

    try:
        image = Image.open(image_path)

        print("Image opened successfully.")
        print("Image size:", image.size)
        print("Image format:", image.format)

        print("\nStarting OCR...")

        text = pytesseract.image_to_string(image)

        print("\n========== OCR RESULT ==========")
        print(text)
        print("========== END OCR RESULT ==========")

    except Exception as error:
        print("\nOCR ERROR:")
        print(error)
        sys.exit(1)


if __name__ == "__main__":
    main()