# Full app image: Next.js + Python OCR (Tesseract, OpenCV, PyMuPDF).
# Runtime env vars: DATABASE_URL, JWT_SECRET (PORT is set by the host).

FROM node:24-trixie-slim

# System deps: Python for the OCR scripts, Tesseract OCR engine,
# and the shared libraries OpenCV needs.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      python3 python3-venv \
      tesseract-ocr tesseract-ocr-eng \
      libglib2.0-0 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Node dependencies
COPY package.json package-lock.json ./
RUN npm ci

# App source + production build
COPY . .
RUN npm run build \
 && mkdir -p storage/uploads storage/ocr-temp

# Python venv at the path the app expects: ocr-service/venv/bin/python.
# Created after the Next build: Turbopack fails on the venv's symlinks.
RUN python3 -m venv ocr-service/venv \
 && ocr-service/venv/bin/pip install --no-cache-dir -r ocr-service/requirements.txt

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["npm", "start"]
