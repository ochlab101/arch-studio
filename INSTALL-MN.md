# Architect Studio — хөгжүүлэлт ба offline суулгалт

## Хөгжүүлэлтийн орчин

Node.js 24 ба npm шаардлагатай.

```sh
npm ci
npm run dev
```

Release гаргахын өмнө:

```sh
npm test
npm run format:check
npm audit --audit-level=low
npm run build
```

Build нь Simple Icons сангийн офлайн каталогийг `public/data/technology-icons.json` файлд үүсгэнэ. Вэб апп icon сонгогчийг нээхэд энэ файлыг өөрийн nginx-ээс уншина; Интернет шаардахгүй.

## Интернеттэй компьютерт image бэлтгэх

```sh
docker buildx build --platform linux/amd64 --load --tag arch-studio:offline .
docker save -o arch-studio-amd64.tar arch-studio:offline
sha256sum arch-studio-amd64.tar > arch-studio-amd64.tar.sha256
```

macOS дээр checksum үүсгэхдээ `shasum -a 256 arch-studio-amd64.tar > arch-studio-amd64.tar.sha256` ашиглаж болно.

Offline серверт TAR, checksum болон docker-compose.yml файлыг хуулна.

```sh
sha256sum -c arch-studio-amd64.tar.sha256
docker load -i arch-studio-amd64.tar
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

Шинэ clone-д dist/ байхгүй. Үндсэн Dockerfile нь npm ci, test, build ажиллуулдаг тул интернеттэй бэлтгэлийн орчинд ашиглана. Compose нь image татахгүй, build хийхгүй.

Сайт `http://127.0.0.1:8080` дээр ажиллана. LAN-д нээх бол `ARCH_STUDIO_BIND_ADDRESS` тохируулж firewall-аар хязгаарлана.

## Лого ба favicon

`img/logo.png` нь толгой хэсэгт, `img/favicon.png` нь browser tab-д ашиглагдана. Өөрийн PNG-г эдгээр замаар солиод `npm run build`-ийг дахин ажиллуулна.

## Өгөгдөл зөөх

Project эсвэл workspace-ийн экспортын JSON-ийг ашиглан browser хооронд өгөгдлөө зөөнө. Сервер талын database ашигладаггүй; browser storage-ийг цэвэрлэхээс өмнө экспорт хийж хадгална.
