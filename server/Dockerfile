FROM node:22-alpine AS builder
WORKDIR /app

COPY shared ./shared
COPY server/package.json ./server/
WORKDIR /app/server
RUN npm install

COPY server ./
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app/server
ENV NODE_ENV=production

COPY server/package.json ./
RUN npm install --omit=dev

COPY --from=builder /app/server/dist ./dist
COPY --from=builder /app/server/docs ./docs

EXPOSE 3000
CMD ["node", "dist/index.js"]
