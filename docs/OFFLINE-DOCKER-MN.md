# Бүрэн offline Docker build ба ажиллуулах заавар

Агаарын завсартай сервер дээр `npm install`, Docker registry, CDN болон гадаад URL ашиглахгүй. Browser талын бүх JavaScript, CSS, icon catalog, лого, favicon нь локал build-д багтана. Compose нь контейнерт egress сүлжээ үүсгэхгүй.

## 1. Интернеттэй компьютерт бэлтгэх

Репозиторийг clone/update хийсний дараа Node.js 24 болон Docker ашиглана:

```sh
npm ci
npm test
npm run format:check
npm audit --audit-level=low
npm run build
```

Зорилтот серверийн архитектуртай ижил `nginx:alpine` image-г татаж архивлана. x86-64 серверт:

```sh
docker pull --platform linux/amd64 nginx:alpine
docker save -o nginx-alpine-amd64.tar nginx:alpine
```

Offline host руу дараахыг хуулна:

- репозиторийн source tree
- `npm run build`-ийн үүсгэсэн `dist/` directory
- `nginx-alpine-amd64.tar`

Анхаарах нь: `.gitignore`-оос шалтгаалан `dist/` энгийн Git checkout-д байхгүй. Хуулах archive-д `dist/` заавал багтсан эсэхийг шалгана.

## 2. Offline серверт image build хийх

```sh
docker load -i nginx-alpine-amd64.tar
docker buildx build --platform linux/amd64 --network=none --load --tag arch-studio:offline .
docker compose up -d
```

`docker-compose.yml` доторх build network `none`, мөн Compose isolated internal network ашигладаг тул build ба ажиллах контейнер Интернэтэд холбогдохгүй. Nginx-ийн локал health check `/healthz`-г шалгана.

Browser-оос `http://127.0.0.1:8080` руу орно. Docker host өөр компьютерээс хандах шаардлагатай бол `.env` үүсгээд зөвшөөрсөн хаягт bind хийнэ:

```dotenv
ARCH_STUDIO_BIND_ADDRESS=0.0.0.0
ARCH_STUDIO_PORT=8080
```

Тэгвэл host firewall-аар хандалтыг шаардлагатай сүлжээ/хаягуудаар хязгаарлана. Default тохиргоо зөвхөн localhost-д нээнэ.

## 3. Шалгах ба зогсоох

```sh
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
docker compose logs --tail=100 arch-studio
docker compose down
```

## Аюулгүй ажиллагааны тэмдэглэл

- Серверийн build/runtime-д npm package татахгүй.
- Контейнер дотор CDN, web font, remote icon URL ашиглахгүй.
- Docker image pull хийх алхам зөвхөн интернеттэй бэлтгэлийн компьютерт хийгдэнэ.
- Logo болон favicon-ийг [img/](../img/) доторх PNG файлуудаар build-д оруулна.
- Compose-ийн internal network нь контейнерээс гадагш холболт хийхийг хориглоно; host-ийн зарласан порт руу client хандах боломжтой.
