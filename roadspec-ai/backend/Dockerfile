FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY eval ./eval
COPY tests ./tests
ENV NODE_ENV=production
CMD ["node", "src/index.js"]
