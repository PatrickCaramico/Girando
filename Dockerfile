# Site estático: basta um servidor web com os arquivos.
FROM nginx:alpine
LABEL org.opencontainers.image.source="https://github.com/PatrickCaramico/Girando" \
      org.opencontainers.image.description="Vem Girar! — roleta de filmes e jogos" \
      org.opencontainers.image.licenses="MIT"
COPY index.html manifest.json sw.js /usr/share/nginx/html/
COPY icones /usr/share/nginx/html/icones
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY versoes /usr/share/nginx/html/versoes
