# Docker ажиллуулах заавар

Үндсэн арга: [Release суулгах заавар](../README.md). Доорх нь гараар image бэлтгэх нэмэлт хувилбар.

## Интернеттэй компьютерт image бэлтгэх

```sh
docker buildx build --platform linux/amd64 --load --tag arch-studio:2.4.1 .
docker save -o arch-studio-v2.4.1-amd64.tar arch-studio:2.4.1
sha256sum arch-studio-v2.4.1-amd64.tar > arch-studio-v2.4.1-amd64.tar.sha256
```

macOS дээр checksum үүсгэхдээ `shasum -a 256 arch-studio-v2.4.1-amd64.tar > arch-studio-v2.4.1-amd64.tar.sha256` ашиглаж болно.

Offline серверт TAR, checksum болон docker-compose.yml файлыг хуулна.

```sh
sha256sum -c arch-studio-v2.4.1-amd64.tar.sha256
docker load -i arch-studio-v2.4.1-amd64.tar
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

Шинэ clone-д dist/ байхгүй. Үндсэн Dockerfile нь npm ci, test, build ажиллуулдаг тул интернеттэй бэлтгэлийн орчинд ашиглана. Compose нь image татахгүй, build хийхгүй.


## Альтернатив: бэлэн dist/ ашиглан offline build

Интернеттэй компьютерт Node.js 24 болон npm ашиглан:

```sh
npm ci
npm test
npm run build
docker pull --platform linux/amd64 nginx:alpine
docker save -o nginx-alpine-amd64.tar nginx:alpine
```

Source tree, dist/, nginx TAR-ийг offline серверт хуулна. dist/ нь Git-д хадгалагдахгүй.

```sh
docker load -i nginx-alpine-amd64.tar
test -s dist/index.html
docker buildx build --platform linux/amd64 --network=none --load -f Dockerfile.runtime --tag arch-studio:2.4.1 .
docker compose up -d --no-build --pull never
```

Default docker driver болон локал base image ашиглана. --network=none нь RUN алхмын сүлжээг хаадаг боловч registry metadata lookup-ийг хориглодоггүй. Бүрэн air-gap орчинд бэлэн application image зөөх үндсэн аргыг сонгоно.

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

- Offline серверийн runtime-д npm package татахгүй.
- Контейнер дотор CDN, web font, remote icon URL ашиглахгүй.
- Docker image pull хийх алхам зөвхөн интернеттэй бэлтгэлийн компьютерт хийгдэнэ.
- Logo болон favicon-ийг [img/](../img/) доторх PNG файлуудаар build-д оруулна.
- Compose-ийн internal network нь контейнерээс гадагш холболт хийхийг хориглоно; host-ийн зарласан порт руу client хандах боломжтой.

