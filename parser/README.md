# Yandex Maps Org Parser (PoC)

Парсинг карточки организации Яндекс.Карт через headless Chromium (Puppeteer).

## Установка

```bash
cd parser
npm install
```

## Запуск

```bash
node yandex-probe.js "https://yandex.ru/maps/org/<slug>/<id>/"
```

Вывод — JSON в stdout.

## Принцип работы

1. Открывает headless Chromium, заходит на страницу организации (ждёт `domcontentloaded`).
2. Извлекает `<script class="state-view">` — SSR-состояние, встроенное в HTML.
3. Если в `stack[].results.items` есть данные организации — парсит их напрямую.
4. Иначе ждёт 3 секунды и делает fallback на парсинг DOM (классы `.business-card-*` и т.д.).
5. Выводит JSON, закрывает браузер.

## Структура вывода

При успехе (`_source: "ssr"`):

```json
{
  "name": "...",
  "address": "...",
  "coordinates": [lat, lon],
  "phones": [{ "formatted": "...", "value": "..." }],
  "website": "...",
  "socialLinks": [{ "type": "...", "url": "..." }],
  "rating": 4.9,
  "ratingCount": 19077,
  "reviewsCount": 8771,
  "categories": ["...", "..."],
  "workingTimeText": "...",
  "workingTime": [ ... ],
  "currentWorkingStatus": { ... },
  "metro": [{ "name": "...", "distance": "..." }],
  "photosCount": 499,
  "photos": [{ "alt": "...", "url": "..." }],
  "featureGroups": [ ... ],
  "businessProperties": { ... },
  "aspects": [ ... ],
  "sources": [ ... ],
  "_source": "ssr",
  "_orgId": "..."
}
```

При неудаче:

```json
{
  "notFound": true,
  "_source": "dom"
}
```

## Ограничения

- Нужен Chromium (скачивается автоматически при `npm install`, ≈300 МБ).
- Первый запуск холодный — 3–5 секунд на загрузку браузера, 2–4 секунды на загрузку страницы.
- Если URL редиректит на общий `yandex.ru/maps/?orgpage[id]=...`, SSR может не содержать данных, и DOM-фолбэк будет пробовать парсить уже после редиректа.
