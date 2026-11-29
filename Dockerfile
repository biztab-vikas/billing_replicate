FROM node:22-alpine AS build
WORKDIR /web
COPY package*.json ./
RUN npm ci
COPY src src
COPY public public
COPY *.json index.html vite.config.ts ./
RUN npm run build

FROM nginx:stable-alpine
COPY deploy/dev/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
