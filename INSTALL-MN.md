# Architect Studio — суулгах заавар

[README.md](README.md)-ийн Release ашиглах хэсэгт бэлэн image, source build, checksum, шинэчлэлт болон rollback-ийн дэлгэрэнгүй заавар бий.

## Түргэн суулгалт (2.4.1)

[GitHub Releases](https://github.com/ochlab101/arch-studio/releases)-ээс ижил хувилбарын Docker archive, docker-compose.yml, SHA256SUMS.txt татна.

```sh
sha256sum --check --ignore-missing SHA256SUMS.txt
docker load -i arch-studio-v2.4.1-docker-amd64.tar.gz
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

Browser: http://127.0.0.1:8080

Source build болон нэмэлт тохиргоо: [Docker гарын авлага](docs/DOCKER-MN.md).

## Лого ба favicon

`img/logo.png` нь толгой хэсэгт, `img/favicon.png` нь browser tab-д ашиглагдана. Өөрийн PNG-г эдгээр замаар солиод `npm run build`-ийг дахин ажиллуулна.

## Өгөгдөл зөөх

Project эсвэл workspace-ийн экспортын JSON-ийг ашиглан browser хооронд өгөгдлөө зөөнө. Сервер талын database ашигладаггүй; browser storage-ийг цэвэрлэхээс өмнө экспорт хийж хадгална.
