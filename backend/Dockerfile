FROM node:22-slim

WORKDIR /app

COPY package*.json ./

ARG INCLUDE_OPTIONAL_DEPENDENCIES=false
RUN if [ "$INCLUDE_OPTIONAL_DEPENDENCIES" = "true" ]; then \
      npm ci --omit=dev; \
    else \
      npm ci --omit=dev --omit=optional; \
    fi

COPY . .

ENV NODE_ENV=production

RUN mkdir -p /app/uploads && chown -R node:node /app

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||5000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]