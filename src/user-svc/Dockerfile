FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit
COPY src ./src
EXPOSE 3001
CMD ["node", "src/index.js"]
