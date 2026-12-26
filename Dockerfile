# Monta a pasta publicar/ e serve com um servidor web comum: não há nada rodando além dele.
FROM node:24-alpine AS pacote
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run publicar

FROM nginx:alpine
LABEL org.opencontainers.image.source="https://github.com/PatrickCaramico/Girando" \
      org.opencontainers.image.description="Vem Girar! — roleta de filmes e jogos" \
      org.opencontainers.image.licenses="MIT"
COPY --from=pacote /app/publicar /usr/share/nginx/html
# Este arquivo é do Netlify; aqui não serve para nada.
RUN rm /usr/share/nginx/html/_headers
