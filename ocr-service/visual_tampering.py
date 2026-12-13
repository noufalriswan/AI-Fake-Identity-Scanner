import sys
import json
import cv2
import numpy as np


def analyze_image(image_path):
    try:
        image = cv2.imread(image_path)

        if image is None:
            return {
                "success": False,
                "error": "Unable to read image"
            }

        height, width = image.shape[:2]

        if height == 0 or width == 0:
            return {
                "success": False,
                "error": "Invalid image dimensions"
            }

        # -----------------------------------------
        # 1. Convert image to grayscale
        # -----------------------------------------

        gray = cv2.cvtColor(
            image,
            cv2.COLOR_BGR2GRAY
        )

        # -----------------------------------------
        # 2. Detect edges
        # -----------------------------------------

        edges = cv2.Canny(
            gray,
            100,
            200
        )

        edge_density = (
            np.count_nonzero(edges)
            / edges.size
        )

        # -----------------------------------------
        # 3. Detect local noise variation
        # -----------------------------------------

        blurred = cv2.GaussianBlur(
            gray,
            (5, 5),
            0
        )

        noise = cv2.absdiff(
            gray,
            blurred
        )

        noise_mean = float(
            np.mean(noise)
        )

        noise_std = float(
            np.std(noise)
        )

        # -----------------------------------------
        # 4. Detect unusually high-frequency areas
        # -----------------------------------------

        laplacian = cv2.Laplacian(
            gray,
            cv2.CV_64F
        )

        laplacian_variance = float(
            laplacian.var()
        )

        # -----------------------------------------
        # 5. Divide image into regions
        # -----------------------------------------

        rows = 4
        cols = 4

        region_scores = []

        region_height = height // rows
        region_width = width // cols

        for row in range(rows):
            for col in range(cols):

                y1 = row * region_height
                y2 = (
                    (row + 1) * region_height
                    if row < rows - 1
                    else height
                )

                x1 = col * region_width
                x2 = (
                    (col + 1) * region_width
                    if col < cols - 1
                    else width
                )

                region = gray[
                    y1:y2,
                    x1:x2
                ]

                if region.size == 0:
                    continue

                region_blur = cv2.GaussianBlur(
                    region,
                    (5, 5),
                    0
                )

                region_noise = cv2.absdiff(
                    region,
                    region_blur
                )

                region_noise_mean = float(
                    np.mean(region_noise)
                )

                region_edges = cv2.Canny(
                    region,
                    100,
                    200
                )

                region_edge_density = (
                    np.count_nonzero(region_edges)
                    / region_edges.size
                )

                region_scores.append({
                    "row": row,
                    "column": col,
                    "noise": round(
                        region_noise_mean,
                        2
                    ),
                    "edgeDensity": round(
                        region_edge_density,
                        4
                    )
                })

        # -----------------------------------------
        # 6. Calculate anomaly score
        # -----------------------------------------

        score = 0

        # Edge density
        if edge_density > 0.20:
            score += 20
        elif edge_density > 0.15:
            score += 10

        # Noise
        if noise_mean > 15:
            score += 20
        elif noise_mean > 10:
            score += 10

        # Noise variation
        if noise_std > 15:
            score += 20
        elif noise_std > 10:
            score += 10

        # Laplacian variance
        if laplacian_variance > 1500:
            score += 20
        elif laplacian_variance > 800:
            score += 10

        # -----------------------------------------
        # Keep score between 0 and 100
        # -----------------------------------------

        score = min(
            max(score, 0),
            100
        )

        # -----------------------------------------
        # Determine visual status
        # -----------------------------------------

        if score >= 70:
            status = "high-risk"

        elif score >= 40:
            status = "suspicious"

        else:
            status = "normal"

        return {
            "success": True,
            "score": score,
            "status": status,
            "imageWidth": width,
            "imageHeight": height,
            "edgeDensity": round(
                edge_density,
                4
            ),
            "noiseMean": round(
                noise_mean,
                2
            ),
            "noiseStd": round(
                noise_std,
                2
            ),
            "laplacianVariance": round(
                laplacian_variance,
                2
            ),
            "regions": region_scores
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
            "error": "Image path is required"
        }))

        sys.exit(1)

    image_path = sys.argv[1]

    result = analyze_image(
        image_path
    )

    print(
        json.dumps(
            result,
            ensure_ascii=False
        )
    )


if __name__ == "__main__":
    main()