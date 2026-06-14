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

Вывод — JSON в stdout с полями: `name`, `category`, `address`, `phones`, `website`, `rating`, `reviewsCount`, `workingHours`, `coordinates`, `notFound`.

## Как работает

1. Открывает headless Chromium, заходит на страницу организации.
2. Ждёт `networkidle2` + дополнительные 3 секунды на клиентский рендер.
3. Парсит DOM-элементы сайдбара (название, адрес, телефон, рейтинг…).
4. Также слушает API-запросы страницы и складывает их URL/статус в `_apiCalls`.
5. Выводит JSON, закрывает браузер.

## Ограничения

- Нужен Chromium (скачивается Puppeteer автоматически при `npm install`, ≈300 МБ).
- Рендер тяжёлый, первый запуск медленный.
- Селекторы завязаны на текущую вёрстку Яндекс.Карт — могут сломаться при редизайне.
