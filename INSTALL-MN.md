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

## Интернетгүй Docker host-д бэлтгэх

Интернеттэй компьютер дээр дараахыг ажиллуулна:

```sh
npm ci
npm test
npm run build
docker pull --platform linux/amd64 nginx:alpine
docker save -o nginx-alpine-amd64.tar nginx:alpine
```

Энэ репозиторийн файлуудыг `dist/`-ийн хамт, мөн `nginx-alpine-amd64.tar` файлыг offline host руу хуулна. `dist/` нь Git-д хадгалагдахгүй тул зөөх архивт build үр дүнг тусгайлан оруулна.

Offline host дээр:

```sh
docker load -i nginx-alpine-amd64.tar
docker buildx build --platform linux/amd64 --network=none --load --tag arch-studio:offline .
docker compose up -d
```

Сайт `http://127.0.0.1:8080` дээр ажиллана. Хандалтыг LAN-д нээх шаардлагатай бол `ARCH_STUDIO_BIND_ADDRESS=0.0.0.0` тохируулж, host firewall дээр зөвшөөрсөн сүлжээний хандалтыг хязгаарлана.

Container зогсоох:

```sh
docker compose down
```

## Лого ба favicon

`img/logo.png` нь толгой хэсэгт, `img/favicon.png` нь browser tab-д ашиглагдана. Өөрийн PNG-г эдгээр замаар солиод `npm run build`-ийг дахин ажиллуулна.

## Өгөгдөл зөөх

Project эсвэл workspace-ийн экспортын JSON-ийг ашиглан browser хооронд өгөгдлөө зөөнө. Сервер талын database ашигладаггүй; browser storage-ийг цэвэрлэхээс өмнө экспорт хийж хадгална.
