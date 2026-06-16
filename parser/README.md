# Yandex Maps Org Parser (PoC)

Парсинг карточки организации и отзывов Яндекс.Карт через headless Chromium (Puppeteer).

## Установка

```bash
cd parser
npm install
```

## Скрипты

### `yandex-probe.js` — метаданные организации

```bash
node yandex-probe.js "https://yandex.ru/maps/org/<slug>/<id>/"
```

Извлекает `name, address, coordinates, phones, website, rating, categories, workingTimeText, metro, photos, featureGroups, aspects…` из SSR-состояния.

### `yandex-reviews-probe.js` — отзывы

```bash
node yandex-reviews-probe.js "https://yandex.ru/maps/org/<slug>/<id>/" [limit=600]
```

Собирает отзывы через API-перехват при скролле страницы.

**Принцип работы:**
1. Открывает `/reviews/` страницу организации.
2. Из SSR `state-view` берёт первые 50 отзывов + метаданные организации.
3. Скроллит контейнер `scroll__container`, чтобы триггерить IntersectionObserver.
4. Перехватывает ответы `fetchReview` API — каждая пачка содержит до 50 отзывов.
5. Продолжает скролл, пока не наберёт лимит или не закончатся страницы.

**Структура вывода:**

```json
{
  "success": true,
  "meta": {
    "name": "Dr. Живаго",
    "address": "Москва, Моховая улица, 15/1с1",
    "coordinates": [55.75673, 37.614156],
    "phones": [{ "formatted": "+7 (499) 922-01-00", "value": "+74999220100" }],
    "website": "http://www.drzhivago.ru/",
    "rating": 4.9,
    "ratingCount": 19077,
    "reviewsCount": 8771,
    "categories": ["Ресторан", "кафе"],
    "workingTimeText": "пн-чт круглосуточно; ...",
    "seoname": "dr_zhivago"
  },
  "reviews": [
    {
      "reviewId": "1OTYrjL0qZT0i1F7ttFlOChgj5_dElx",
      "author": "Сария",
      "authorPublicId": "sariaibatullina",
      "date": "2026-02-27T11:29:46.439Z",
      "text": "Завтрак с видом на Красную площадь...",
      "rating": 5,
      "reactions": { "likes": 6, "dislikes": 2, "userReaction": "NONE" },
      "businessComment": "Добрый день! Спасибо за отличный отзыв!"
    }
  ],
  "fetchedReviews": 100,
  "expectedReviewsCount": 8771,
  "hasMore": true,
  "pagesScrolled": 1,
  "totalPages": 176,
  "method": "scroll+api-intercept"
}
```

При ошибке/капче:

```json
{
  "success": false,
  "error": "Captcha or bot detection triggered"
}
```

## API эндпоинт отзывов

Обнаруженный в процессе исследования:

```
/maps/api/business/fetchReviews?ajax=1
  &businessId=<id>
  &csrfToken=<token>
  &locale=ru_RU
  &page=<N>
  &pageSize=50
  &ranking=by_relevance_org
  &reqId=<reqId>
  &s=<random>
  &sessionId=<sessionId>
```

CSRF-токен привязан к браузерной сессии — вызов извне браузера возвращает 400. Поэтому сбор реализован через перехват ответов внутри сессии Puppeteer.
