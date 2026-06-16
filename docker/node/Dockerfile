FROM node:22-alpine

RUN apk add --no-cache chromium

WORKDIR /var/www

EXPOSE 5173
EXPOSE 3000

CMD ["node", "parser/server.js"]
