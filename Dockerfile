# Site estático: basta um servidor web com os arquivos.
FROM nginx:alpine
LABEL org.opencontainers.image.source="https://github.com/PatrickCaramico/Girando" \
      org.opencontainers.image.description="Gira Aí! — roleta de filmes e jogos" \
      org.opencontainers.image.licenses="MIT"
COPY index.html /usr/share/nginx/html/
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
