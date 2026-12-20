FROM node:20-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m pip install --break-system-packages --no-cache-dir yt-dlp

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY web ./web

ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
