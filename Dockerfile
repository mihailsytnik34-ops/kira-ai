FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm install
COPY client/package.json ./client/
RUN cd client && npm install
COPY client ./client
RUN cd client && npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV STORAGE_DIR=/data/storage

COPY package.json ./
RUN npm install --omit=dev
COPY server ./server
COPY --from=builder /app/client/dist ./client/dist

VOLUME ["/data/storage"]
EXPOSE 3000

CMD ["node", "server/index.js"]
