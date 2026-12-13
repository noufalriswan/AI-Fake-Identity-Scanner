import sys

# ============================================================
# FORCE UTF-8 OUTPUT
# ============================================================

try:
    sys.stdout.reconfigure(
        encoding="utf-8"
    )

    sys.stderr.reconfigure(
        encoding="utf-8"
    )

except AttributeError:
    pass


# ============================================================
# YOUR EXISTING IMPORTS
# ============================================================

import json
import os
# keep your other existing imports here
import io

import fitz
import pytesseract

from PIL import Image


# ============================================================
# TESSERACT CONFIGURATION
# ============================================================

TESSERACT_PATH = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

if os.path.exists(TESSERACT_PATH):

    pytesseract.pytesseract.tesseract_cmd = (
        TESSERACT_PATH
    )


# ============================================================
# CLEAN TEXT
# ============================================================

def clean_text(text):

    if not text:
        return ""

    lines = []

    for line in text.splitlines():

        line = line.strip()

        if line:
            lines.append(line)

    return "\n".join(lines)


# ============================================================
# NATIVE PDF TEXT EXTRACTION
# ============================================================

def extract_native_text(pdf):

    pages_text = []

    total_characters = 0


    for page_number in range(
        len(pdf)
    ):

        page = pdf[page_number]


        text = page.get_text(
            "text"
        )


        text = clean_text(text)


        pages_text.append(text)


        total_characters += len(text)


        print(
            f"Native extraction page "
            f"{page_number + 1}: "
            f"{len(text)} characters",
            file=sys.stderr
        )


    full_text = "\n\n".join(
        pages_text
    )


    return (
        clean_text(full_text),
        total_characters
    )


# ============================================================
# PDF PAGE -> IMAGE
# ============================================================

def render_page(page):

    # 2x resolution gives Tesseract
    # better OCR quality.

    matrix = fitz.Matrix(
        2.0,
        2.0
    )


    pixmap = page.get_pixmap(
        matrix=matrix,
        alpha=False
    )


    image_bytes = pixmap.tobytes(
        "png"
    )


    image = Image.open(
        io.BytesIO(image_bytes)
    )


    return image.convert(
        "RGB"
    )


# ============================================================
# OCR PDF
# ============================================================

def extract_pdf_with_ocr(pdf):

    pages_text = []

    confidence_values = []


    for page_number in range(
        len(pdf)
    ):

        print(
            f"Rendering PDF page "
            f"{page_number + 1}...",
            file=sys.stderr
        )


        page = pdf[page_number]


        image = render_page(
            page
        )


        print(
            f"Running OCR on page "
            f"{page_number + 1}...",
            file=sys.stderr
        )


        # ----------------------------------------------------
        # OCR TEXT
        # ----------------------------------------------------

        text = pytesseract.image_to_string(
            image,
            lang="eng",
            config="--psm 6"
        )


        text = clean_text(
            text
        )


        pages_text.append(
            text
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


        page_confidences = []


        for confidence in data["conf"]:

            try:

                value = float(
                    confidence
                )

                if value >= 0:

                    page_confidences.append(
                        value
                    )

            except (
                ValueError,
                TypeError
            ):

                pass


        if page_confidences:

            page_average = (
                sum(page_confidences)
                / len(page_confidences)
            )

            confidence_values.append(
                page_average
            )


        print(
            f"OCR page "
            f"{page_number + 1}: "
            f"{len(text)} characters",
            file=sys.stderr
        )


    full_text = "\n\n".join(
        pages_text
    )


    full_text = clean_text(
        full_text
    )


    if confidence_values:

        average_confidence = (
            sum(confidence_values)
            / len(confidence_values)
        )

    else:

        average_confidence = 0


    return (
        full_text,
        round(
            average_confidence,
            2
        )
    )


# ============================================================
# MAIN PDF EXTRACTION
# ============================================================

def extract_pdf(pdf_path):

    try:

        print(
            "Opening PDF:",
            pdf_path,
            file=sys.stderr
        )


        # ----------------------------------------------------
        # CHECK FILE
        # ----------------------------------------------------

        if not os.path.exists(
            pdf_path
        ):

            raise FileNotFoundError(
                f"PDF not found: {pdf_path}"
            )


        # ----------------------------------------------------
        # OPEN PDF
        # ----------------------------------------------------

        pdf = fitz.open(
            pdf_path
        )


        page_count = len(
            pdf
        )


        print(
            f"PDF contains "
            f"{page_count} page(s)",
            file=sys.stderr
        )


        if page_count == 0:

            pdf.close()

            return {
                "success": False,
                "text": "",
                "pageCount": 0,
                "method": "empty-pdf",
                "confidence": 0,
                "error": "PDF contains no pages"
            }


        # ----------------------------------------------------
        # STEP 1
        # NATIVE TEXT
        # ----------------------------------------------------

        native_text, native_length = (
            extract_native_text(
                pdf
            )
        )


        print(
            "Native PDF text length:",
            native_length,
            file=sys.stderr
        )


        # ----------------------------------------------------
        # NATIVE TEXT SUCCESS
        # ----------------------------------------------------

        if native_length >= 20:

            print(
                "Native PDF text extraction "
                "successful.",
                file=sys.stderr
            )


            pdf.close()


            return {
                "success": True,
                "text": native_text,
                "pageCount": page_count,
                "method": "pymupdf",
                "confidence": None,
                "error": None
            }


        # ----------------------------------------------------
        # STEP 2
        # OCR FALLBACK
        # ----------------------------------------------------

        print(
            "Native text is insufficient.",
            file=sys.stderr
        )

        print(
            "Starting PDF OCR...",
            file=sys.stderr
        )


        ocr_text, confidence = (
            extract_pdf_with_ocr(
                pdf
            )
        )


        pdf.close()


        if not ocr_text:

            return {
                "success": False,
                "text": "",
                "pageCount": page_count,
                "method": "pdf-ocr",
                "confidence": confidence,
                "error":
                    "No readable text was extracted from PDF"
            }


        return {
            "success": True,
            "text": ocr_text,
            "pageCount": page_count,
            "method": "pdf-ocr",
            "confidence": confidence,
            "error": None
        }


    except Exception as error:

        return {
            "success": False,
            "text": "",
            "pageCount": None,
            "method": "pdf-failed",
            "confidence": 0,
            "error": str(error)
        }


# ============================================================
# COMMAND LINE
# ============================================================

def main():

    if len(sys.argv) < 2:

        print(
            json.dumps({
                "success": False,
                "error": "PDF path is required"
            })
        )

        sys.exit(1)


    pdf_path = sys.argv[1]


    result = extract_pdf(
        pdf_path
    )


    print(
        json.dumps(
            result,
            ensure_ascii=False
        )
    )


if __name__ == "__main__":

    main()