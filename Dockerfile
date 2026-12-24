FROM node:20-alpine
WORKDIR /app
COPY . .
ENV HOST=0.0.0.0 PORT=4173 DATA_DIR=/app/data
VOLUME ["/app/data"]
EXPOSE 4173
CMD ["node", "server/server.mjs"]
