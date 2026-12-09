# Architect Studio

Browser-based architecture diagram editor. Projects and workspace settings stay in browser storage; there is no application database or runtime dependency on third-party services.

## Versioning

`MAJOR.MINOR.PATCH` (Semantic Versioning): MAJOR — нийцгүй өөрчлөлт, MINOR — шинэ боломж, PATCH — алдаа засвар. Одоогийн хувилбар: **2.4.2**.

`package.json`, `package-lock.json` болон Compose-ийн default version-ийг хамтад нь шинэчилнэ. Git tag/release нь `v2.4.2`, Docker image нь `arch-studio:2.4.2`. Нэг version-д нэг release; өмнөх release-ийг overwrite хийхгүй. Source code-ийн өөрчлөлтийг нийтлэхдээ version нэмнэ.

## Development

Requires Node.js 24 or newer and npm.

```sh
npm ci
npm run dev
```

Before release, run:

```sh
npm test
npm run format:check
npm audit --audit-level=low
npm run build
```

The build generates the complete Simple Icons catalog as a local JSON asset. The app downloads that catalog from its own origin only when the icon picker opens; diagrams and selected icons work without Internet access. Every emitted JavaScript chunk has a 2 MiB build-time size limit.

## GitHub Release ашиглан offline орчинд ажиллуулах

GitHub Actions нь Linux AMD64 (x86_64) зориулалттай npm dependency cache, source ZIP, бэлэн Docker image болон base images үүсгэдэг. Release ашиглах үед тухайн компьютероос npm registry рүү хандах шаардлагагүй.

- [Бүх Releases](https://github.com/ochlab101/arch-studio/releases)

### Шаардлага

- Linux x86_64 host, Docker Engine болон Docker Compose v2.
- macOS/Windows дээр Docker Desktop ашиглаж болно. ARM64 төхөөрөмж дээр AMD64 emulation шаардлагатай; native ARM64 release биш.
- Release файлуудыг GitHub-д хандах боломжтой төхөөрөмжөөс татаж offline host руу зөөнө.
- Бүх файлыг нэг release-ээс авна. Доорх жишээ v2.4.2-д зориулсан.

### Release assets

| Файл | Зориулалт |
| --- | --- |
| `arch-studio-v2.4.2-docker-amd64.tar.gz` | Бэлэн runtime image |
| `docker-compose.yml` | Runtime deployment |
| `arch-studio-v2.4.2-source-linux-amd64.zip` | Source code, offline Dockerfile, npm cache |
| `arch-studio-v2.4.2-base-images-amd64.tar.gz` | Node.js, nginx base images |
| `arch-studio-v2.4.2-npm-cache.tar.gz` | Тусдаа Linux AMD64 Alpine npm cache |
| `SHA256SUMS.txt` | Release файлуудын SHA-256 |
| `sbom.cdx.json` | CycloneDX npm dependency inventory |
| `npm-audit.json` | Release үеийн npm vulnerability audit |
| `INSTALL-MN.md` | Товч суулгах заавар |

### A. Бэлэн Docker image ашиглах (санал болгох хувилбар)

Release-ээс Docker image, Compose файл, SHA256SUMS.txt болон аюулгүй байдлын тайланг татаж нэг хавтаст байрлуулна.

```sh
cd /path/to/release
sha256sum --check --ignore-missing SHA256SUMS.txt
docker load -i arch-studio-v2.4.2-docker-amd64.tar.gz
docker image inspect arch-studio:2.4.2 --format '{{.Os}}/{{.Architecture}}'
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/health
```

Browser: http://127.0.0.1:8080

Health endpoint: `/health` (HTTP 200 when nginx can serve the endpoint). This is a runtime liveness check, not a full browser functionality test.

Checksum шалгалтаар татсан файл бүр OK байх ёстой. Бүх asset татсан бол `sha256sum -c SHA256SUMS.txt` ашиглана. macOS дээр GNU coreutils байхгүй бол `shasum -a 256` ашиглан татсан файлын хэшийг manifest-тэй тулгана. Checksum алдаатай бол image load хийхгүй.

Энэ хувилбарт Node.js, npm install, npm registry, Docker Hub болон source build шаардлагагүй.

### B. Source code-оос бүрэн offline build хийх

Release-ээс source ZIP, base images archive болон SHA256SUMS.txt татна. ZIP дотор npm cache аль хэдийн багтсан тул тусдаа npm cache татах шаардлагагүй.

```sh
cd /path/to/release
sha256sum --check --ignore-missing SHA256SUMS.txt
docker load -i arch-studio-v2.4.2-base-images-amd64.tar.gz
unzip arch-studio-v2.4.2-source-linux-amd64.zip
cd arch-studio
docker build --network none --platform linux/amd64 -t arch-studio:2.4.2 .
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/health
```

Release ZIP-ийн Dockerfile нь `npm ci --offline --cache /opt/npm-cache --no-audit --no-fund` ашигладаг. Build үед unit test болон Vite build ажиллана. GitHub-ийн автоматаар үүсгэсэн Source code (zip) нь source ZIP биш.

Docker-ийн default local builder ашиглана. Base image-үүд builder-д харагдах ёстой. `--network none` нь RUN командын сүлжээг хаадаг боловч base image resolution-ийг дангаараа хориглодоггүй. Бүрэн air-gapped host дээр registry access байхгүй нөхцөлд build хийж баталгаажуулна.

### C. npm cache тусад нь ашиглах

Ижил release-ийн source болон lockfile-тэй, Linux AMD64 Alpine / Node 24 орчинд ашиглана.

```sh
mkdir -p vendor
tar -xzf /path/to/release/arch-studio-v2.4.2-npm-cache.tar.gz -C vendor
npm ci --offline --cache vendor/npm-cache --no-audit --no-fund
npm test
npm run build
```

Энэ cache нь macOS эсвэл өөр CPU/libc-д шаардлагатай native optional packages-ийг заавал агуулахгүй.

### Порт, ажиллагаа, шинэчлэлт

Анхдагч bind address нь `127.0.0.1`, port нь `8080`. Өөр локал port сонгох:

```sh
ARCH_STUDIO_PORT=8081 docker compose up -d --no-build --pull never
curl -fsS http://127.0.0.1:8081/health
```

Алсын хандалт шаардлагатай бол байгууллагын TLS reverse proxy, authentication болон firewall policy-г тохируулсны дараа bind address-ийг өөрчилнө. Анхдагч Compose нь internal network ашигладаг.

```sh
docker compose logs --tail=100 arch-studio
docker compose restart
docker compose down
```

Шинэ release суулгахын өмнө browser доторх workspace/project-оо export хийж нөөцөлнө. Шинэ image татаж checksum шалгасны дараа:

```sh
docker load -i arch-studio-vNEW-docker-amd64.tar.gz
ARCH_STUDIO_VERSION=NEW docker compose up -d --no-build --pull never --force-recreate
```

`vNEW` болон `NEW`-г татсан бодит хувилбараар солино. Шинэ release-ийн Compose файлыг ашиглах эсвэл ARCH_STUDIO_VERSION утгыг .env файлд хадгална. Rollback:

```sh
ARCH_STUDIO_VERSION=2.4.2 docker compose up -d --no-build --pull never --force-recreate
```

Workspace нь browser storage-д хадгалагддаг. URL, hostname эсвэл port өөрчлөгдвөл browser origin өөрчлөгдөж өмнөх workspace харагдахгүй байж болно.

### Аюулгүй байдал ба troubleshooting

- `npm-audit.json` болон `sbom.cdx.json`-ийг production deployment-ийн өмнө шалгана. Workflow success нь эмзэг байдал огт байхгүй гэсэн баталгаа биш; npm audit нь base OS image-ийн CVE-г бүрэн хамрахгүй.
- `ENOTCACHED`: буруу release/cache эсвэл платформ ашигласан эсэхийг шалгана. Source ZIP-ийг дахин татаж checksum шалгана.
- `exec format error`: AMD64 architecture эсвэл emulation тохиргоог шалгана.
- `image not found`: `docker load` амжилттай болсон эсэх болон `arch-studio:2.4.2` tag-ийг шалгана.
- Healthcheck алдаа: `docker compose ps`, `docker compose logs --tail=100 arch-studio` ашиглана.

### Шинэ release үүсгэх

[Actions → Release](https://github.com/ochlab101/arch-studio/actions/workflows/release.yml) хэсгээс Run workflow сонгон main branch дээр ажиллуулна. Workflow нь npm dependencies татах, audit/SBOM үүсгэх, network disabled install/build/test, Docker healthcheck болон release publish хийх дараалалтай. Амжилттай дууссан release-ийг Releases хэсгээс татна.

## Docker (offline runtime — connected build host alternative)

Build from a fresh Git checkout on an Internet-connected computer with Docker:

```sh
docker buildx build --platform linux/amd64 --load --tag arch-studio:2.4.2 .
docker save -o arch-studio-amd64.tar arch-studio:2.4.2
```

Transfer the TAR and `docker-compose.yml` to the offline host, then:

```sh
docker load -i arch-studio-amd64.tar
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/health
```

Compose never builds or pulls the image. The runtime contains only nginx and compiled assets. To build from already prepared `dist/` and a locally loaded nginx image, use `Dockerfile.runtime` explicitly. A fresh Git checkout does not include `dist/`; the source build requires npm registry access or a complete dependency cache. See [offline instructions](docs/DOCKER-MN.md).

## Structure

- `src/components/` — reusable interface components
- `src/` — editor entry point and focused data, graph, import, and rendering modules
- `server/` — local development seed data
- `tests/` — Node.js test suite
- `scripts/` — offline asset generation and build helpers
- `img/` — site logo and favicon PNG files
- `docker/` — nginx configuration

## License

Simple Icons license and brand-use notes are in [SIMPLE-ICONS-LICENSE.md](SIMPLE-ICONS-LICENSE.md).
