import sys
import json
import os
import tempfile

import fitz

from visual_tampering import analyze_image


def analyze_pdf(pdf_path):
    if not os.path.exists(pdf_path):
        return {
            "success": False,
            "error": "PDF file does not exist"
        }

    try:
        pdf = fitz.open(pdf_path)

        page_results = []

        total_score = 0

        with tempfile.TemporaryDirectory() as temp_dir:

            for page_number in range(len(pdf)):

                page = pdf.load_page(page_number)

                # Render PDF page as image.
                # 2x resolution gives OpenCV more detail.
                matrix = fitz.Matrix(2, 2)

                pixmap = page.get_pixmap(
                    matrix=matrix,
                    alpha=False
                )

                image_path = os.path.join(
                    temp_dir,
                    f"page_{page_number + 1}.png"
                )

                pixmap.save(image_path)

                result = analyze_image(
                    image_path
                )

                if not result.get("success"):
                    continue

                page_score = result.get(
                    "visualTamperingScore",
                    0
                )

                total_score += page_score

                page_results.append({
                    "page": page_number + 1,
                    "visualTamperingScore":
                        page_score,
                    "tamperingLevel":
                        result.get(
                            "tamperingLevel"
                        ),
                    "signals":
                        result.get(
                            "signals",
                            {}
                        ),
                    "suspiciousRegions":
                        result.get(
                            "suspiciousRegions",
                            []
                        ),
                    "image":
                        result.get(
                            "image",
                            {}
                        )
                })

        pdf.close()

        if not page_results:
            return {
                "success": False,
                "error":
                    "No PDF pages could be analyzed"
            }

        average_score = (
            total_score / len(page_results)
        )

        highest_page = max(
            page_results,
            key=lambda page:
                page["visualTamperingScore"]
        )

        if average_score >= 70:
            overall_level = "high"
        elif average_score >= 40:
            overall_level = "medium"
        else:
            overall_level = "low"

        return {
            "success": True,

            "documentType": "pdf",

            "pageCount": len(page_results),

            "visualTamperingScore":
                round(average_score, 2),

            "tamperingLevel":
                overall_level,

            "highestRiskPage": {
                "page":
                    highest_page["page"],
                "score":
                    highest_page[
                        "visualTamperingScore"
                    ]
            },

            "pages": page_results
        }

    except Exception as error:

        return {
            "success": False,
            "error": str(error)
        }


def main():

    if len(sys.argv) < 2:

        print(json.dumps({
            "success": False,
            "error":
                "PDF path is required"
        }))

        sys.exit(1)

    pdf_path = sys.argv[1]

    result = analyze_pdf(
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