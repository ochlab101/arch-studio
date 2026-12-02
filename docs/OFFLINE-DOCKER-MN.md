# Архитектурын студи — бүрэн offline Docker байршуулалт

Энэ багц нь репод орсон production snapshot-ийг Node.js-ээр локал build хийж, Nginx-ээр статик сайтаар үйлчилнэ. Build нь npm package татахгүй. Сайт runtime үед backend, database эсвэл гадаад service шаарддаггүй. Image-ийг урьдчилан багцалж, Docker image pull хийхгүйгээр offline хостод ажиллуулна.

## Шаардлагатай зүйлс

- Build хийх компьютерт Docker Engine эсвэл Docker Desktop, Docker Buildx.
- Offline хостод Docker Engine болон Docker Compose plugin v2.
- Build компьютерт base image-үүдийг татах боломж; image болон compose файлыг USB эсвэл зөвшөөрөгдсөн дамжуулалтын хэрэгслээр зөөх боломж.
- Build ба ажиллуулах CPU архитектур ижил байх. Ubuntu x86_64 серверт `linux/amd64` хэрэглэнэ.

Offline серверт Git, Node.js, npm, интернет хэрэггүй.

## 1. Холболттой компьютер дээр image бэлдэх

Энэ репогийн root хавтаснаас ажиллуулна. Доорх жишээ x86_64 серверт зориулсан:

```sh
docker pull --platform linux/amd64 node:22-alpine
docker pull --platform linux/amd64 nginx:alpine

docker buildx build \
  --platform linux/amd64 \
  --network=none \
  --load \
  --tag arch-studio:offline \
  .

docker save --output arch-studio-offline.tar arch-studio:offline
sha256sum arch-studio-offline.tar > arch-studio-offline.tar.sha256
```

Build алхамд `--network=none` өгсөн тул Node build процесс сүлжээ ашиглахгүй. Хоёр base image-ийг зөвхөн урьдчилан татаж бэлдэнэ. Өөр архитектурын хостод ажиллуулах бол гурван команд дахь `linux/amd64`-ийг зорилтот платформоор солино.

Offline хост руу дараах файлуудыг хуулна:

- `arch-studio-offline.tar`
- `arch-studio-offline.tar.sha256`
- `docker-compose.yml`

## 2. Интернэтгүй хост дээр ажиллуулах

Файлуудыг нэг хавтаст байрлуулаад:

```sh
sha256sum --check arch-studio-offline.tar.sha256
docker load --input arch-studio-offline.tar
docker compose up -d
docker compose ps
```

Алдаа байхгүй үед тухайн компьютер дээр `http://127.0.0.1:8080` нээнэ. Compose нь `pull_policy: never` ашигладаг тул application image татахгүй. `internal: true` network ашиглахгүй: зарим Docker Engine-ийн хувилбарт internal-only network дээр port publish-ийн хүсэлт хадгалагддаг ч хостын порт бодитоор нээгддэггүй. Статик сайт интернет шаарддаггүй. Хост интернетэд холбогдсон хэвээр байх нөхцөлд контейнерийн egress-ийг тусад нь хязгаарлах бол хостын outbound firewall бодлого хэрэглэнэ; эсвэл хостыг air-gapped байлгана.

Өөр компьютеруудаас LAN-аар нэвтрүүлэх шаардлагатай бол ажиллуулах хавтсанд `.env` үүсгээд хостын firewall-аар хязгаарласны дараа:

```dotenv
ARCH_STUDIO_BIND_ADDRESS=0.0.0.0
ARCH_STUDIO_PORT=8080
```

Дараа нь `docker compose up -d` дахин ажиллуулж, LAN хаягаар нэвтэрнэ. Анхдагч тохиргоо зөвхөн localhost дээр порт нээдэг.

## Удирдах

```sh
docker compose logs -f arch-studio
docker compose restart
docker compose down
```

Шинэ хувилбар суулгахдаа шинэ image tar болон checksum-ийг offline хостод хуулж, checksum шалгаад `docker load`, `docker compose up -d` ажиллуулна. Хост дээр өмнөх Compose файлыг ижил хувилбараар ашиглаж болно.

## Тайлбар

Энэ нь одоогийн репод хадгалсан production bundle-ийг build хийж ажиллуулна; эх React/Vite source tree үүсгэхгүй. Docker image нь сайтыг л хадгална. Docker хостын log болон хэрэглэгчийн browser талын хадгалалтыг тусад нь нөөцлөх бодлогоор удирдана.
