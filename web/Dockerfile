FROM nginxinc/nginx-unprivileged:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html app.js appointments.js config.js directory.js styles.css /usr/share/nginx/html/

EXPOSE 8080
